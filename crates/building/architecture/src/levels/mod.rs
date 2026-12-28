//! Odvozené výšky v mm. Výpočet nic nezapisuje do projektu ani do historie.

use primitives::Mm;
use serialization::v1::{decode::Floor, schema::Field};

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
        levels[i] = (levels[i - 1] + order[i - 1].height.value()
            + ceiling_thickness(order[i - 1]).value()
            + 0.5)
            .floor();
    }
    for i in (0..start).rev() {
        levels[i] = (levels[i + 1] - order[i].height.value()
            - ceiling_thickness(order[i]).value()
            + 0.5)
            .floor();
    }
    order
        .into_iter()
        .zip(levels)
        .map(|(floor, z)| Some((floor.id.clone(), Mm::new(z)?)))
        .collect()
}
