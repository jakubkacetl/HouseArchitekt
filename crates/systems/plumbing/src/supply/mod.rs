//! Původní typy pitné vody; geometrie a odkazy zůstávají ve společném `routes`.

use serialization::v1::schema::Installation;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Kind {
    Cold,
    Hot,
    Circulation,
    Outlet,
    Valve,
    Riser,
}

pub fn kind(item: &Installation) -> Option<Kind> {
    if item.system != "water" {
        return None;
    }
    Some(match item.kind.as_str() {
        "cold" => Kind::Cold,
        "hot" => Kind::Hot,
        "circulation" => Kind::Circulation,
        "outlet" => Kind::Outlet,
        "valve" => Kind::Valve,
        "riser" => Kind::Riser,
        _ => return None,
    })
}

pub fn route(item: &Installation) -> bool {
    matches!(kind(item), Some(Kind::Cold | Kind::Hot | Kind::Circulation))
}

pub fn device(item: &Installation) -> bool {
    matches!(kind(item), Some(Kind::Outlet | Kind::Valve | Kind::Riser))
}

/// Původní `routeDropDevice` váže bodové zařízení stejné profese,
/// bez dodatečného omezení na druh studené/teplé vody.
pub fn compatible_device(route: &Installation, endpoint: &Installation) -> bool {
    self::route(route) && device(endpoint)
}
