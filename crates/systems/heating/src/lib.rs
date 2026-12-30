//! Radiátory sdílí v1 instalace a geometrii tras; podlahové topení zůstává oddělený systém.

pub mod commands;
pub mod connections;
pub mod radiators;
pub mod underfloor;

use routes::{links, path_length, route_path, Point3};
use serialization::v1::schema::{self, Field};

#[derive(Clone, Debug)]
pub struct RouteGeometry {
    pub points: Vec<Point3>,
    pub length_mm: f64,
}

pub fn geometry(item: &schema::Installation, floor_z_m: f64) -> Option<RouteGeometry> {
    if !radiators::route(item) {
        return None;
    }
    let points = route_path(item, floor_z_m)?;
    if points.len() < 2 {
        return None;
    }
    Some(RouteGeometry {
        length_mm: path_length(&points)?.value(),
        points,
    })
}

pub fn compatible_target(item: &schema::Installation, system: &str) -> bool {
    system == "radiator"
        && radiators::device(item)
        && !matches!(&item.phase, Field::Value(phase) if phase == "removed")
}

fn installations(floor: &schema::Floor) -> &[schema::Installation] {
    match &floor.installations {
        Field::Value(items) => items,
        _ => &[],
    }
}

pub fn endpoint_device<'a>(
    route: &schema::Installation,
    floor: &'a schema::Floor,
    end: &str,
) -> Option<&'a schema::Installation> {
    let Field::Value(points) = &route.points else {
        return None;
    };
    let at = match end {
        "start" => points.first()?,
        "end" => points.last()?,
        _ => return None,
    };
    installations(floor).iter().find(|device| {
        connections::compatible(route, device)
            && !matches!(&device.phase, Field::Value(phase) if phase == "removed")
            && matches!(&device.p, Field::Value(position)
            if (position.x - at.x).hypot(position.y - at.y) < 1e-7)
    })
}

/// Explicitní mezi-patrový odkaz musí vyhodnotit společný resolver jako Connected.
pub fn propose_route_link(
    project: &schema::Project,
    floor_id: &str,
    source_id: &str,
    source_end: &str,
    target_id: &str,
    target_end: &str,
) -> Result<schema::Project, &'static str> {
    if !matches!(source_end, "start" | "end") || !matches!(target_end, "start" | "end") {
        return Err("Neplatná koncovka trasy.");
    }
    let source_floor = project
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží trasy.")?;
    let source = installations(&project.floors[source_floor])
        .iter()
        .find(|item| item.id == source_id)
        .ok_or("Chybí výchozí trasa.")?;
    if !radiators::route(source) {
        return Err("Výchozí prvek není radiátorová trasa.");
    }
    let targets: Vec<_> = project
        .floors
        .iter()
        .flat_map(|floor| {
            installations(floor)
                .iter()
                .filter(move |item| item.id == target_id)
                .map(move |item| (floor, item))
        })
        .collect();
    let [(target_floor, target)] = targets.as_slice() else {
        return Err("Cílová trasa chybí nebo má duplicitní ID.");
    };
    if !radiators::route(target) {
        return Err("Neslučitelné konce různých profesí.");
    }
    if target_floor.z <= project.floors[source_floor].z {
        return Err("Cíl musí být ve vyšším podlaží.");
    }
    let mut next = project.clone();
    let Field::Value(items) = &mut next.floors[source_floor].installations else {
        return Err("Chybí instalace podlaží.");
    };
    let item = items
        .iter_mut()
        .find(|item| item.id == source_id)
        .ok_or("Chybí výchozí trasa.")?;
    let field = if source_end == "start" {
        &mut item.start_link
    } else {
        &mut item.end_link
    };
    let extra = match field {
        Field::Value(link) => link.extra.clone(),
        _ => Default::default(),
    };
    *field = Field::Value(schema::RouteLink {
        id: target_id.into(),
        end: target_end.into(),
        extra,
    });
    if !links::resolve(&next).links.into_iter().any(|link| {
        link.source_id == source_id
            && link.source_floor_id == floor_id
            && link.source_end == source_end
            && link.target_id == target_id
            && link.target_end == target_end
            && link.status == links::LinkStatus::Connected
    }) {
        return Err("Propojení tras je neplatné nebo cyklické.");
    }
    Ok(next)
}
