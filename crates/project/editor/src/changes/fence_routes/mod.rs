//! Společný v1 kandidát plotu, uchycených zařízení a jejich konců tras.
//! Volající jej předává jedinému `Editor.update_preview`.

use exterior::fences::{propose_reposition_with_routes, Point};
use routes::edit;
use serialization::v1::schema::{self, Field};

const JOIN_TOLERANCE_M: f64 = 1e-7;

fn close(a: Point, b: Point) -> bool {
    (a.x - b.x).hypot(a.y - b.y) < JOIN_TOLERANCE_M
}

fn target_for(
    route: &schema::Installation,
    endpoint: &schema::Point,
    floor: &schema::Floor,
    poses: &[exterior::fences::DevicePose],
) -> Result<Option<schema::Point>, String> {
    let mut target: Option<schema::Point> = None;
    let Field::Value(installations) = &floor.installations else {
        return Ok(None);
    };
    for pose in poses {
        let Some(device) = installations.iter().find(|item| item.id == pose.id) else {
            return Err("Chybí zařízení v plotu.".into());
        };
        if device.system != route.system
            || !matches!(&device.p, Field::Value(p) if close(Point::from(p), Point::from(endpoint)))
        {
            continue;
        }
        if let Some(previous) = &target {
            if !close(Point::from(previous), pose.attached) {
                return Err("Konec trasy patří více rozdílně posouvaným zařízením.".into());
            }
        } else {
            let mut point = endpoint.clone();
            point.x = pose.attached.x;
            point.y = pose.attached.y;
            target = Some(point);
        }
    }
    Ok(target.filter(|point| !close(Point::from(point), Point::from(endpoint))))
}

/// Platí jen pro úpravu existujícího plotu. Samostatný příkaz v `exterior`
/// dál odmítá pohyb zařízení s navázanou trasou.
pub fn reposition(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    input: &schema::Fence,
) -> Result<(), String> {
    let index = source
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let floor = &source.floors[index];
    let old = match &floor.fences {
        Field::Value(items) => items.iter().find(|item| item.id == id),
        _ => None,
    }
    .ok_or("Plot už neexistuje.")?;
    if id != input.id || old.gates != input.gates {
        return Err("ID a brány plotu se při společném posunu nesmí změnit.".into());
    }
    let mut candidate = old.clone();
    candidate.thickness = input.thickness;
    candidate.height = input.height;
    let proposal = propose_reposition_with_routes(
        floor,
        &candidate,
        Point::from(&input.a),
        Point::from(&input.b),
    )
    .map_err(|error| format!("Posun plotu odmítnut: {error:?}"))?;

    let mut routes = Vec::new();
    if let Field::Value(items) = &floor.installations {
        for (route_index, route) in items.iter().enumerate() {
            let Field::Value(points) = &route.points else {
                continue;
            };
            if points.len() < 2 {
                continue;
            }
            let start = target_for(route, &points[0], floor, &proposal.devices)?;
            let end = target_for(
                route,
                points.last().expect("nejméně dva body"),
                floor,
                &proposal.devices,
            )?;
            if start.is_none() && end.is_none() {
                continue;
            }
            let moved = edit::move_attached_endpoints(route, start, end)
                .map_err(|error| format!("Posun připojené trasy odmítnut: {error:?}"))?;
            routes.push((route_index, moved));
        }
    }

    let floor = &mut source.floors[index];
    let Field::Value(fences) = &mut floor.fences else {
        unreachable!()
    };
    let current = fences
        .iter_mut()
        .find(|item| item.id == id)
        .expect("ověřený plot");
    current.a.x = proposal.a.x;
    current.a.y = proposal.a.y;
    current.b.x = proposal.b.x;
    current.b.y = proposal.b.y;
    current.thickness = input.thickness;
    current.height = input.height;
    if let Field::Value(items) = &mut floor.installations {
        for pose in proposal.devices {
            let device = items
                .iter_mut()
                .find(|item| item.id == pose.id)
                .expect("ověřené zařízení");
            let Field::Value(point) = &mut device.p else {
                unreachable!()
            };
            point.x = pose.attached.x;
            point.y = pose.attached.y;
        }
        for (route_index, moved) in routes {
            items[route_index] = moved;
        }
    }
    Ok(())
}
