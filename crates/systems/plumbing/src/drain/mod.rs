//! Původní druhy odpadu a spád v procentech uložený ve v1 poli `slope`.

use serialization::v1::schema::{Field, Installation};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Kind {
    Sewer,
    Fixture,
    Drain,
    Riser,
    Cleanout,
}

pub fn kind(item: &Installation) -> Option<Kind> {
    if item.system != "drain" {
        return None;
    }
    Some(match item.kind.as_str() {
        "sewer" => Kind::Sewer,
        "fixture" => Kind::Fixture,
        "drain" => Kind::Drain,
        "riser" => Kind::Riser,
        "cleanout" => Kind::Cleanout,
        _ => return None,
    })
}

pub fn route(item: &Installation) -> bool {
    kind(item) == Some(Kind::Sewer)
}

pub fn device(item: &Installation) -> bool {
    matches!(
        kind(item),
        Some(Kind::Fixture | Kind::Drain | Kind::Riser | Kind::Cleanout)
    )
}

pub fn compatible_device(route: &Installation, endpoint: &Installation) -> bool {
    self::route(route) && device(endpoint)
}

pub fn slope_percent(item: &Installation) -> Option<f64> {
    if !route(item) {
        return None;
    }
    match item.slope {
        Field::Value(value) if value.is_finite() && (0.0..=100.0).contains(&value) => Some(value),
        _ => None,
    }
}
