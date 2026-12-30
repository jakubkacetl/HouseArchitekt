//! Radiátory sdílí skutečné body a koncové operace s routes; podlahovka zůstává jiným v1 systémem.

use crate::radiators;
use routes::edit;
use serialization::v1::schema::{self, Field};

pub fn compatible(route: &schema::Installation, device: &schema::Installation) -> bool {
    radiators::route(route) && radiators::device(device)
}

/// Zdrojový moveConnectedRoutes: společné XY na témž podlaží a stejný systém.
/// Ostatní body, pointHeights, explicitní odkazy a neznámá v1 pole zůstanou.
pub fn moved_routes(
    floor: &schema::Floor,
    device: &schema::Installation,
    target: &schema::Point,
) -> Result<Vec<(usize, schema::Installation)>, String> {
    let Field::Value(origin) = &device.p else {
        return Err("Zařízení nemá polohu.".into());
    };
    let Field::Value(items) = &floor.installations else {
        return Ok(Vec::new());
    };
    let mut changes = Vec::new();
    for (index, route) in items.iter().enumerate() {
        if !radiators::route(route) {
            continue;
        }
        let Field::Value(points) = &route.points else {
            continue;
        };
        if points.len() < 2 {
            continue;
        }
        let moved = |point: &schema::Point| {
            let mut next = point.clone();
            next.x = target.x;
            next.y = target.y;
            next
        };
        let near = |point: &schema::Point| (point.x - origin.x).hypot(point.y - origin.y) < 1e-7;
        let start = near(&points[0]).then(|| moved(&points[0]));
        let end =
            near(points.last().expect("dva body")).then(|| moved(points.last().expect("dva body")));
        if start.is_some() || end.is_some() {
            let next = edit::move_attached_endpoints(route, start, end)
                .map_err(|error| format!("Připojená topná trasa odmítla posun: {error:?}"))?;
            changes.push((index, next));
        }
    }
    Ok(changes)
}
