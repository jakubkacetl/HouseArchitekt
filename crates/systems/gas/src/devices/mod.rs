//! Druhy původního v1 plynu. Rozměry jsou v metrech podle installation-model.js.

use serialization::v1::schema::Installation;

pub const COLOR: &str = "#b58b00";
pub const ROUTE_DASHES: [u32; 4] = [12, 4, 3, 4];

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Kind {
    Pipe,
    MainValve,
    Meter,
    Valve,
    Appliance,
    Riser,
}

pub fn kind(item: &Installation) -> Option<Kind> {
    if item.system != "gas" {
        return None;
    }
    Some(match item.kind.as_str() {
        "gasPipe" => Kind::Pipe,
        "mainValve" => Kind::MainValve,
        "meter" => Kind::Meter,
        "valve" => Kind::Valve,
        "appliance" => Kind::Appliance,
        "riser" => Kind::Riser,
        _ => return None,
    })
}

pub fn route(item: &Installation) -> bool {
    kind(item) == Some(Kind::Pipe)
}

pub fn device(item: &Installation) -> bool {
    matches!(
        kind(item),
        Some(Kind::MainValve | Kind::Meter | Kind::Valve | Kind::Appliance | Kind::Riser)
    )
}

pub fn fence_mountable(item: &Installation) -> bool {
    matches!(
        kind(item),
        Some(Kind::MainValve | Kind::Meter | Kind::Valve)
    )
}

pub fn dimensions_m(item: &Installation) -> Option<(f64, f64, f64)> {
    Some(match kind(item)? {
        Kind::MainValve => (0.12, 0.08, 0.08),
        Kind::Meter => (0.22, 0.14, 0.22),
        Kind::Valve => (0.08, 0.06, 0.06),
        Kind::Appliance => (0.06, 0.06, 0.06),
        Kind::Riser => (0.05, 0.05, 0.22),
        Kind::Pipe => return None,
    })
}
