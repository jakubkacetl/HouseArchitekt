//! Odvozené výšky v mm. Výpočet nic nezapisuje do projektu ani do historie.

use primitives::Mm;
use serialization::v1::{
    decode::Floor,
    schema::{self, Field},
};
use std::fmt;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum LayerError {
    FloorNotFound,
    LayerNotFound,
    InvalidThickness,
}

impl fmt::Display for LayerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FloorNotFound => f.write_str("Vybrané podlaží už neexistuje."),
            Self::LayerNotFound => f.write_str("Vybraná vrstva už neexistuje."),
            Self::InvalidThickness => {
                f.write_str("Tloušťka vrstvy musí být celé číslo od 1 do 2000 mm.")
            }
        }
    }
}

impl std::error::Error for LayerError {}

/// Změní jedinou tloušťku ve zdroji v1. Název a neznámá pole vrstvy zůstávají.
/// Úrovně sousedních podlaží se mění až samostatným potvrzením přepočtu.
pub fn apply_layer_thickness(
    project: &mut schema::Project,
    floor_id: &str,
    base_floor: bool,
    index: usize,
    thickness_mm: f64,
) -> Result<(), LayerError> {
    if !thickness_mm.is_finite()
        || thickness_mm.fract() != 0.0
        || !(1.0..=2000.0).contains(&thickness_mm)
    {
        return Err(LayerError::InvalidThickness);
    }
    let floor = project
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or(LayerError::FloorNotFound)?;
    let layers = if base_floor {
        &mut floor.floor_base
    } else {
        &mut floor.ceiling
    };
    let Field::Value(layers) = layers else {
        return Err(LayerError::LayerNotFound);
    };
    let layer = layers.get_mut(index).ok_or(LayerError::LayerNotFound)?;
    layer.mm = thickness_mm as u32;
    Ok(())
}

pub fn ceiling_thickness(floor: &Floor) -> Mm {
    let Field::Value(layers) = &floor.ceiling else {
        return Mm::default();
    };
    Mm::new(layers.iter().map(|layer| layer.thickness.value()).sum()).unwrap_or_default()
}

pub fn ceiling_level(floor: &Floor) -> Mm {
    Mm::new(floor.z.value() + floor.height.value()).expect("decoded floor heights are finite")
}

pub fn assembly_top(floor: &Floor) -> Mm {
    Mm::new(ceiling_level(floor).value() + ceiling_thickness(floor).value())
        .expect("decoded ceiling layers are finite")
}

/// Prázdná výška zdi dědí světlou výšku podlaží.
pub fn wall_height(floor: &Floor, wall_height: &Field<Mm>) -> Mm {
    match wall_height {
        Field::Value(height) => *height,
        Field::Missing | Field::Null => floor.height,
    }
}

/// Návrh výšek od kotvy. Vstupní pořadí ani uložené `z` se nemění.
/// Vrací ID a úroveň v mm, řazeno od nejnižšího podlaží.
pub fn calculated_levels(floors: &[Floor], anchor_id: &str) -> Option<Vec<(String, Mm)>> {
    let mut order: Vec<_> = floors.iter().collect();
    order.sort_by(|a, b| a.z.value().total_cmp(&b.z.value()));
    let start = order.iter().position(|floor| floor.id == anchor_id)?;
    let mut levels = vec![0.0; order.len()];
    levels[start] = order[start].z.value();
    for i in start + 1..order.len() {
        levels[i] = (levels[i - 1]
            + order[i - 1].height.value()
            + ceiling_thickness(order[i - 1]).value()
            + 0.5)
            .floor();
    }
    for i in (0..start).rev() {
        levels[i] = (levels[i + 1] - order[i].height.value() - ceiling_thickness(order[i]).value()
            + 0.5)
            .floor();
    }
    order
        .into_iter()
        .zip(levels)
        .map(|(floor, z)| Some((floor.id.clone(), Mm::new(z)?)))
        .collect()
}
