//! Návrh celého v1 kandidáta; vlastnictví náhledu a historii drží Editor.

use crate::{drain, propose_route_link, supply};
use routes::{edit, links};
use serialization::v1::schema::{self, Field};

#[derive(Default)]
pub struct Change {
    pub kind: Option<String>,
    pub name: Option<String>,
    pub phase: Option<Field<String>>,
    pub position: Option<schema::Point>,
    pub mount_height: Option<Field<f64>>,
    pub size: Option<Field<u32>>,
    pub point_heights: Option<Field<Vec<Option<f64>>>>,
    pub slope: Option<Field<f64>>,
    pub invert: Option<Field<f64>>,
}

pub enum Operation {
    Create(schema::Installation),
    CreateAtDevice {
        item: schema::Installation,
        end: String,
        device_id: String,
    },
    Edit {
        id: String,
        change: Change,
    },
    RouteGeometry {
        id: String,
        operation: edit::Operation,
    },
    Connect {
        id: String,
        end: String,
        target_id: String,
        target_end: String,
    },
    Disconnect {
        id: String,
        end: String,
    },
    FinishAtDevice {
        id: String,
        end: String,
        device_id: String,
    },
    Remove {
        id: String,
    },
}

fn is_route(item: &schema::Installation) -> bool {
    supply::route(item) || drain::route(item)
}

fn is_device(item: &schema::Installation) -> bool {
    supply::device(item) || drain::device(item)
}

fn items(floor: &schema::Floor) -> &[schema::Installation] {
    match &floor.installations {
        Field::Value(items) => items,
        _ => &[],
    }
}

fn items_mut(floor: &mut schema::Floor) -> &mut Vec<schema::Installation> {
    if !matches!(floor.installations, Field::Value(_)) {
        floor.installations = Field::Value(Vec::new());
    }
    let Field::Value(items) = &mut floor.installations else {
        unreachable!()
    };
    items
}

fn device_position(
    floor: &schema::Floor,
    route: &schema::Installation,
    device_id: &str,
) -> Result<schema::Point, String> {
    let device = items(floor)
        .iter()
        .find(|item| item.id == device_id)
        .ok_or("Koncové zařízení neexistuje.")?;
    if !supply::compatible_device(route, device) && !drain::compatible_device(route, device) {
        return Err("Koncové zařízení patří neslučitelné profesi.".into());
    }
    if matches!(&device.phase, Field::Value(phase) if phase == "removed") {
        return Err("Odstraněné zařízení nelze připojit.".into());
    }
    match &device.p {
        Field::Value(point) => Ok(point.clone()),
        _ => Err("Koncové zařízení nemá polohu.".into()),
    }
}

fn endpoint_index(route: &schema::Installation, end: &str) -> Result<usize, String> {
    let Field::Value(points) = &route.points else {
        return Err("Trasa nemá body.".into());
    };
    match end {
        "start" => Ok(0),
        "end" if !points.is_empty() => Ok(points.len() - 1),
        _ => Err("Neplatná koncovka trasy.".into()),
    }
}

fn validate_new_links(project: &schema::Project, floor_id: &str, id: &str) -> Result<(), String> {
    let item = project
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .and_then(|floor| items(floor).iter().find(|item| item.id == id))
        .ok_or("Nová trasa chybí.")?;
    let network = links::resolve(project);
    for (end, reference) in [("start", &item.start_link), ("end", &item.end_link)] {
        if let Field::Value(reference) = reference {
            let valid = network.links.iter().any(|link| {
                link.source_id == id
                    && link.source_floor_id == floor_id
                    && link.source_end == end
                    && link.target_id == reference.id
                    && link.target_end == reference.end
                    && link.status == links::LinkStatus::Connected
            });
            if !valid {
                return Err("Nová trasa má neplatnou explicitní vazbu.".into());
            }
        }
    }
    Ok(())
}

fn move_device_routes(
    floor: &mut schema::Floor,
    old: &schema::Installation,
    target: &schema::Point,
) -> Result<(), String> {
    let Field::Value(previous) = &old.p else {
        return Err("Zařízení nemá polohu.".into());
    };
    for route in items_mut(floor)
        .iter_mut()
        .filter(|route| route.system == old.system && is_route(route))
    {
        let Field::Value(points) = &route.points else {
            continue;
        };
        if points.len() < 2 {
            continue;
        }
        let near =
            |point: &schema::Point| (point.x - previous.x).hypot(point.y - previous.y) < 1e-7;
        let moved = |point: &schema::Point| {
            let mut result = point.clone();
            result.x = target.x;
            result.y = target.y;
            result
        };
        let start = near(&points[0]).then(|| moved(&points[0]));
        let end =
            near(points.last().expect("dva body")).then(|| moved(points.last().expect("dva body")));
        if start.is_some() || end.is_some() {
            *route = edit::move_attached_endpoints(route, start, end)
                .map_err(|error| format!("Připojená trasa odmítla posun: {error:?}"))?;
        }
    }
    Ok(())
}

fn apply_change(floor: &mut schema::Floor, index: usize, change: Change) -> Result<(), String> {
    let old = items(floor)[index].clone();
    let mut next = old.clone();
    if let Some(kind) = change.kind {
        next.kind = kind;
    }
    if let Some(name) = change.name {
        next.name = name;
    }
    if let Some(phase) = change.phase {
        next.phase = phase;
    }
    if let Some(height) = change.mount_height {
        next.mount_height = height;
    }
    if let Some(size) = change.size {
        next.size = size;
    }
    if let Some(heights) = change.point_heights {
        next.point_heights = heights;
    }
    if let Some(slope) = change.slope {
        next.slope = slope;
    }
    if let Some(invert) = change.invert {
        next.invert = invert;
    }
    if is_route(&old) != is_route(&next) || is_device(&old) != is_device(&next) {
        return Err("Změna druhu nesmí převést zařízení na trasu ani opačně.".into());
    }
    if let Some(position) = change.position {
        if !is_device(&next) {
            return Err("Poloha patří jen koncovému zařízení.".into());
        }
        let Field::Value(point) = &mut next.p else {
            return Err("Zařízení nemá polohu.".into());
        };
        point.x = position.x;
        point.y = position.y;
        if let Field::Value(old_point) = &old.p {
            if point.x != old_point.x || point.y != old_point.y {
                move_device_routes(floor, &old, point)?;
            }
        }
    }
    items_mut(floor)[index] = next;
    Ok(())
}

/// Návrh se skládá na klonu a do původního projektu se přepíše jedině po
/// úspěchu. Editor nad výsledkem ještě provede společnou úplnou v1 validaci.
pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    operation: Operation,
) -> Result<(), String> {
    let mut candidate = source.clone();
    let floor_index = candidate
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    match operation {
        Operation::Create(item) => {
            if !is_route(&item) && !is_device(&item) {
                return Err("Neznámý druh vody nebo odpadu.".into());
            }
            if item.id.is_empty()
                || candidate
                    .floors
                    .iter()
                    .flat_map(items)
                    .any(|other| other.id == item.id)
            {
                return Err("Instalační ID chybí nebo už existuje.".into());
            }
            if items(&candidate.floors[floor_index]).len() >= 500 {
                return Err("Podlaží už má 500 instalačních prvků.".into());
            }
            if is_route(&item) {
                let id = item.id.clone();
                edit::apply(&mut candidate, floor_id, &id, edit::Operation::Create(item))?;
                validate_new_links(&candidate, floor_id, &id)?;
            } else {
                items_mut(&mut candidate.floors[floor_index]).push(item);
            }
        }
        Operation::CreateAtDevice {
            mut item,
            end,
            device_id,
        } => {
            if !is_route(&item) {
                return Err("Očekává se vodovodní nebo odpadní trasa.".into());
            }
            let point = device_position(&candidate.floors[floor_index], &item, &device_id)?;
            let index = endpoint_index(&item, &end)?;
            let Field::Value(points) = &item.points else {
                unreachable!()
            };
            let mut next_points = points.clone();
            next_points[index].x = point.x;
            next_points[index].y = point.y;
            item.points = Field::Value(next_points);
            return apply(source, floor_id, Operation::Create(item));
        }
        Operation::Edit { id, change } => {
            let index = items(&candidate.floors[floor_index])
                .iter()
                .position(|item| item.id == id && (is_route(item) || is_device(item)))
                .ok_or("Vodovodní nebo odpadní prvek neexistuje.")?;
            apply_change(&mut candidate.floors[floor_index], index, change)?;
        }
        Operation::RouteGeometry { id, operation } => {
            let route = items(&candidate.floors[floor_index])
                .iter()
                .find(|item| item.id == id)
                .ok_or("Trasa neexistuje.")?;
            if !is_route(route) || matches!(operation, edit::Operation::Create(_)) {
                return Err("Očekává se změna existující vodovodní nebo odpadní trasy.".into());
            }
            edit::apply(&mut candidate, floor_id, &id, operation)?;
        }
        Operation::Connect {
            id,
            end,
            target_id,
            target_end,
        } => {
            candidate =
                propose_route_link(&candidate, floor_id, &id, &end, &target_id, &target_end)
                    .map_err(str::to_owned)?;
        }
        Operation::Disconnect { id, end } => {
            let item = items_mut(&mut candidate.floors[floor_index])
                .iter_mut()
                .find(|item| item.id == id && is_route(item))
                .ok_or("Trasa neexistuje.")?;
            match end.as_str() {
                "start" => item.start_link = Field::Null,
                "end" => item.end_link = Field::Null,
                _ => return Err("Neplatná koncovka trasy.".into()),
            }
        }
        Operation::FinishAtDevice { id, end, device_id } => {
            let route = items(&candidate.floors[floor_index])
                .iter()
                .find(|item| item.id == id)
                .ok_or("Trasa neexistuje.")?;
            if !is_route(route) {
                return Err("Očekává se vodovodní nebo odpadní trasa.".into());
            }
            let point = device_position(&candidate.floors[floor_index], route, &device_id)?;
            let index = endpoint_index(route, &end)?;
            edit::apply(
                &mut candidate,
                floor_id,
                &id,
                edit::Operation::MoveEndpoint {
                    index,
                    target: point,
                },
            )?;
        }
        Operation::Remove { id } => {
            let items = items_mut(&mut candidate.floors[floor_index]);
            let index = items
                .iter()
                .position(|item| item.id == id && (is_route(item) || is_device(item)))
                .ok_or("Vodovodní nebo odpadní prvek neexistuje.")?;
            items.remove(index);
            for floor in &mut candidate.floors {
                let Field::Value(items) = &mut floor.installations else {
                    continue;
                };
                for item in items {
                    if matches!(&item.start_link, Field::Value(link) if link.id == id) {
                        item.start_link = Field::Null;
                    }
                    if matches!(&item.end_link, Field::Value(link) if link.id == id) {
                        item.end_link = Field::Null;
                    }
                }
            }
        }
    }
    *source = candidate;
    Ok(())
}
