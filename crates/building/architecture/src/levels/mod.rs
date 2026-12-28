//! Odvozené výšky v mm. Výpočet nic nezapisuje do projektu ani do historie.

use primitives::Mm;
use serialization::v1::{
    decode::{networks::Geometry, Floor, WorkingProject},
    schema::{self, Field},
};
use std::collections::HashMap;
use std::fmt;

pub mod commands;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum LayerError {
    FloorNotFound,
    LayerNotFound,
    InvalidThickness,
    InvalidName,
    LayerLimit,
}

impl fmt::Display for LayerError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FloorNotFound => f.write_str("Vybrané podlaží už neexistuje."),
            Self::LayerNotFound => f.write_str("Vybraná vrstva už neexistuje."),
            Self::InvalidThickness => {
                f.write_str("Tloušťka vrstvy musí být celé číslo od 1 do 2000 mm.")
            }
            Self::InvalidName => f.write_str("Zadejte název vrstvy do 80 znaků."),
            Self::LayerLimit => f.write_str("Skladba už má 16 vrstev."),
        }
    }
}

impl std::error::Error for LayerError {}

pub enum LayerChange<'a> {
    Add { name: &'a str, thickness_mm: f64 },
    Rename { index: usize, name: &'a str },
    Remove { index: usize },
}

fn layer_name(name: &str) -> Result<&str, LayerError> {
    let name = name.trim();
    if name.is_empty() || name.encode_utf16().count() > 80 {
        Err(LayerError::InvalidName)
    } else {
        Ok(name)
    }
}

fn layer_mm(value: f64) -> Result<u32, LayerError> {
    if !value.is_finite() || value.fract() != 0.0 || !(1.0..=2000.0).contains(&value) {
        Err(LayerError::InvalidThickness)
    } else {
        Ok(value as u32)
    }
}

pub fn apply_layer_change(
    project: &mut schema::Project,
    floor_id: &str,
    base_floor: bool,
    change: LayerChange<'_>,
) -> Result<(), LayerError> {
    let floor = project
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or(LayerError::FloorNotFound)?;
    let field = if base_floor {
        &mut floor.floor_base
    } else {
        &mut floor.ceiling
    };
    if matches!(change, LayerChange::Add { .. }) && !matches!(field, Field::Value(_)) {
        *field = Field::Value(Vec::new());
    }
    let Field::Value(layers) = field else {
        return Err(LayerError::LayerNotFound);
    };
    match change {
        LayerChange::Add { name, thickness_mm } => {
            if layers.len() >= 16 {
                return Err(LayerError::LayerLimit);
            }
            layers.push(schema::Layer {
                name: layer_name(name)?.into(),
                mm: layer_mm(thickness_mm)?,
                extra: Default::default(),
            });
        }
        LayerChange::Rename { index, name } => {
            layers.get_mut(index).ok_or(LayerError::LayerNotFound)?.name = layer_name(name)?.into();
        }
        LayerChange::Remove { index } => {
            if index >= layers.len() {
                return Err(LayerError::LayerNotFound);
            }
            layers.remove(index);
        }
    }
    Ok(())
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum LevelError {
    AnchorNotFound,
    FloorNotFound,
    InvalidName,
    InvalidHeight,
    OutOfRange,
    OpeningHeight,
    LintelHeight,
    StairOrder,
    RouteOrder,
}

impl fmt::Display for LevelError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AnchorNotFound => f.write_str("Výchozí podlaží už neexistuje."),
            Self::FloorNotFound => f.write_str("Vybrané podlaží už neexistuje."),
            Self::InvalidName => f.write_str("Zadejte název podlaží do 80 znaků."),
            Self::InvalidHeight => f.write_str("Světlá výška musí být 200 až 30 000 mm."),
            Self::OutOfRange => f.write_str("Úroveň musí být v rozsahu −500 000 až +500 000 mm."),
            Self::OpeningHeight => f.write_str("Některý otvor přesahuje výšku zdi."),
            Self::LintelHeight => f.write_str("Některý překlad přesahuje výšku zdi."),
            Self::StairOrder => f.write_str("Cílové podlaží schodiště musí zůstat výše."),
            Self::RouteOrder => f.write_str("Pořadí podlaží propojených trasou se nesmí obrátit."),
        }
    }
}

impl std::error::Error for LevelError {}

pub struct FloorEdit {
    pub floor_id: String,
    pub name: String,
    pub z: Mm,
    pub height: Mm,
}

/// Připraví úpravu jednoho podlaží nad potvrzenou variantou.
pub fn floor_edit(
    project: &WorkingProject,
    floor_id: &str,
    name: &str,
    z_mm: f64,
    height_mm: f64,
) -> Result<FloorEdit, LevelError> {
    let name = name.trim();
    if name.is_empty() || name.encode_utf16().count() > 80 {
        return Err(LevelError::InvalidName);
    }
    if !z_mm.is_finite() || !(-500_000.0..=500_000.0).contains(&z_mm) {
        return Err(LevelError::OutOfRange);
    }
    if !height_mm.is_finite() || !(200.0..=30_000.0).contains(&height_mm) {
        return Err(LevelError::InvalidHeight);
    }
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or(LevelError::FloorNotFound)?;
    let height_m = height_mm / 1000.0;
    for wall in &floor.walls {
        let wall_height = match wall.height {
            Field::Value(height) => height,
            _ => height_m,
        };
        for opening in &wall.openings {
            let top = opening.sill + opening.height;
            if top > wall_height + 0.00001 {
                return Err(LevelError::OpeningHeight);
            }
            if let Field::Value(lintels) = &opening.lintels {
                for lintel in lintels {
                    let bottom = if let Field::Value(position) = &lintel.position {
                        position.bottom
                    } else {
                        top + match lintel.bottom_offset {
                            Field::Value(offset) => offset,
                            _ => 0.0,
                        }
                    };
                    if bottom + lintel.height > wall_height + 0.00001 {
                        return Err(LevelError::LintelHeight);
                    }
                }
            }
        }
    }
    let proposed: HashMap<_, _> = project
        .building()
        .floors
        .iter()
        .map(|floor| {
            (
                floor.id.as_str(),
                if floor.id == floor_id {
                    z_mm
                } else {
                    floor.z.value()
                },
            )
        })
        .collect();
    validate_order(project, &proposed)?;
    Ok(FloorEdit {
        floor_id: floor_id.into(),
        name: name.into(),
        z: Mm::new(z_mm).ok_or(LevelError::OutOfRange)?,
        height: Mm::new(height_mm).ok_or(LevelError::InvalidHeight)?,
    })
}

pub fn apply_floor_edit(source: &mut schema::Project, edit: &FloorEdit) -> Result<(), LevelError> {
    let floor = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == edit.floor_id)
        .ok_or(LevelError::FloorNotFound)?;
    floor.name.clone_from(&edit.name);
    floor.z = edit.z.value() / 1000.0;
    floor.height = edit.height.value() / 1000.0;
    Ok(())
}

/// Návrh pro výslovné potvrzení přepočtu. Již neplatné odkazy tras nepřidává
/// mezi platné vazby; zachovává pořadí těch, které byly před návrhem vyřešené.
pub fn recalculation(
    project: &WorkingProject,
    anchor_id: &str,
) -> Result<Vec<(String, Mm)>, LevelError> {
    let result = calculated_levels(&project.building().floors, anchor_id)
        .ok_or(LevelError::AnchorNotFound)?;
    let proposed: HashMap<_, _> = result
        .iter()
        .map(|(id, z)| (id.as_str(), z.value()))
        .collect();
    if proposed
        .values()
        .any(|z| !(-500_000.0..=500_000.0).contains(z))
    {
        return Err(LevelError::OutOfRange);
    }
    validate_order(project, &proposed)?;
    Ok(result)
}

fn validate_order(
    project: &WorkingProject,
    proposed: &HashMap<&str, f64>,
) -> Result<(), LevelError> {
    for floor in &project.building().floors {
        if let Field::Value(stairs) = &floor.stairs {
            if stairs.iter().any(|stair| {
                proposed.get(stair.to_floor_id.as_str()) <= proposed.get(floor.id.as_str())
            }) {
                return Err(LevelError::StairOrder);
            }
        }
    }
    let mut routes = HashMap::new();
    for (floor, network) in project.source().floors.iter().zip(project.networks()) {
        if let (Field::Value(source_items), Field::Value(items)) =
            (&floor.installations, &network.installations)
        {
            for (source, item) in source_items.iter().zip(items) {
                if matches!(item.geometry, Geometry::Route(_)) {
                    routes.insert(
                        source.id.as_str(),
                        (floor.id.as_str(), floor.z, source.system.as_str()),
                    );
                }
            }
        }
    }
    for (floor, network) in project.source().floors.iter().zip(project.networks()) {
        if let (Field::Value(source_items), Field::Value(items)) =
            (&floor.installations, &network.installations)
        {
            for (source, item) in source_items.iter().zip(items) {
                let Geometry::Route(route) = &item.geometry else {
                    continue;
                };
                for link in [&route.start_link, &route.end_link] {
                    let Field::Value(link) = link else { continue };
                    let Some(&(target_floor, target_z, target_system)) =
                        routes.get(link.id.as_str())
                    else {
                        continue;
                    };
                    if target_system == source.system
                        && target_z > floor.z
                        && proposed.get(target_floor) <= proposed.get(floor.id.as_str())
                    {
                        return Err(LevelError::RouteOrder);
                    }
                }
            }
        }
    }
    Ok(())
}

pub fn apply_recalculation(source: &mut schema::Project, proposal: &[(String, Mm)]) {
    let levels: HashMap<_, _> = proposal
        .iter()
        .map(|(id, z)| (id.as_str(), z.value() / 1000.0))
        .collect();
    for floor in &mut source.floors {
        if let Some(z) = levels.get(floor.id.as_str()) {
            floor.z = *z;
        }
    }
}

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
