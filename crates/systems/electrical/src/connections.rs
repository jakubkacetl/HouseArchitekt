//! Připojené konce vedou jedinou doménovou geometrií `routes::edit`.
use crate::circuits;
use routes::edit;
use serialization::v1::schema::{self, Field};

const JOIN_TOLERANCE_M: f64 = 1e-7;

pub fn compatible(route: &schema::Installation, device: &schema::Installation) -> bool {
    if route.system != "electricity" || device.system != "electricity" {
        return false;
    }
    let route_key = match &route.circuit {
        Field::Value(name) => circuits::key(name),
        _ => String::new(),
    };
    let device_key = match &device.circuit {
        Field::Value(name) => circuits::key(name),
        _ => String::new(),
    };
    if device.kind == "panel" && device_key.is_empty() {
        return !route_key.is_empty();
    }
    route_key == device_key
}

/// Zdrojový `moveConnectedRoutes` přesouvá na stejném podlaží geometricky
/// připojené konce stejného systému, nezávisle na štítku okruhu. Explicitní
/// mezi-patrové linky a neznámá pole zůstávají v klonovaném v1 záznamu.
pub fn moved_routes(
    floor: &schema::Floor,
    device: &schema::Installation,
    target: &schema::Point,
) -> Result<Vec<(usize, schema::Installation)>, String> {
    let Field::Value(original) = &device.p else {
        return Err("Zařízení nemá původní polohu.".into());
    };
    let Field::Value(items) = &floor.installations else {
        return Ok(Vec::new());
    };
    let mut changes = Vec::new();
    for (index, route) in items.iter().enumerate() {
        if route.system != device.system {
            continue;
        }
        let Field::Value(points) = &route.points else {
            continue;
        };
        if points.len() < 2 {
            continue;
        }
        let moved_point = |point: &schema::Point| {
            let mut result = point.clone();
            result.x = target.x;
            result.y = target.y;
            result
        };
        let near = |point: &schema::Point| {
            (point.x - original.x).hypot(point.y - original.y) < JOIN_TOLERANCE_M
        };
        let start = near(&points[0]).then(|| moved_point(&points[0]));
        let end = near(points.last().expect("nejméně dva body"))
            .then(|| moved_point(points.last().expect("nejméně dva body")));
        if start.is_none() && end.is_none() {
            continue;
        }
        let moved = edit::move_attached_endpoints(route, start, end)
            .map_err(|error| format!("Připojená trasa odmítla posun: {error:?}"))?;
        changes.push((index, moved));
    }
    Ok(changes)
}
