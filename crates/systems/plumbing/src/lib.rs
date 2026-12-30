//! Vodovod a kanalizace nad jediným v1 modelem. Editaci bodů vlastní `routes::edit`.

pub mod commands;
pub mod drain;
pub mod supply;

use routes::{links, path_length, route_path, Point3};
use serialization::v1::schema::{self, Field};

#[derive(Clone, Debug)]
pub struct RouteGeometry {
    pub points: Vec<Point3>,
    pub length_mm: f64,
    /// V1 výška každého bodu zůstává v `pointHeights`; zde je absolutní Z v mm.
    pub slope_percent: Option<f64>,
}

pub fn geometry(item: &schema::Installation, floor_z_m: f64) -> Option<RouteGeometry> {
    if !supply::route(item) && !drain::route(item) {
        return None;
    }
    if drain::route(item) && drain::slope_percent(item).is_none() {
        return None;
    }
    let points = route_path(item, floor_z_m)?;
    if points.len() < 2 {
        return None;
    }
    let length_mm = path_length(&points)?.value();
    Some(RouteGeometry {
        points,
        length_mm,
        slope_percent: drain::slope_percent(item),
    })
}

/// Původní `defaultInstallationElevation` pro bodové prvky vody a odpadu.
/// Uložený `mountHeight` má přednost; návratová hodnota je absolutní Z v mm.
pub fn device_z_mm(item: &schema::Installation, floor_z_m: f64) -> Option<f64> {
    if !supply::device(item) && !drain::device(item) {
        return None;
    }
    let height = match item.mount_height {
        Field::Value(value) => value,
        _ if item.kind == "drain" => 0.0,
        _ if matches!(item.kind.as_str(), "outlet" | "valve") => 0.5,
        _ => 0.3,
    };
    let z = (floor_z_m + height) * 1000.0;
    z.is_finite().then_some(z)
}

/// Stejná kompatibilita před kliknutím na cíl i při návrhu dokončení.
pub fn compatible_target(item: &schema::Installation, system: &str) -> bool {
    ((system == "water" && supply::device(item)) || (system == "drain" && drain::device(item)))
        && !matches!(&item.phase, Field::Value(phase) if phase == "removed")
}

fn installations(floor: &schema::Floor) -> &[schema::Installation] {
    match &floor.installations {
        Field::Value(items) => items,
        _ => &[],
    }
}

/// Bodové zakončení na témž podlaží podle původního `routeDropDevice`:
/// pouze shodná profese a společné XY (tolerance 0,0001 mm). Výškový
/// přechod k zařízení odvozuje společná geometrie tras až ve vykreslení.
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
        (supply::compatible_device(route, device) || drain::compatible_device(route, device))
            && !matches!(&device.phase, Field::Value(phase) if phase == "removed")
            && matches!(&device.p, Field::Value(position) if (position.x - at.x).hypot(position.y - at.y) < 1e-7)
    })
}

/// Vytvoří celý v1 návrh. Neplatná koncovka, jiná profese, cyklus či směr
/// nevrátí žádnou změnu; potvrzení a historii později vlastní jediný Editor.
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
    if !supply::route(source) && !drain::route(source) {
        return Err("Výchozí prvek není vodovodní ani odpadní trasa.");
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
    if (!supply::route(target) && !drain::route(target)) || target.system != source.system {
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
    let connected = links::resolve(&next).links.into_iter().any(|link| {
        link.source_id == source_id
            && link.source_floor_id == floor_id
            && link.source_end == source_end
            && link.target_id == target_id
            && link.target_end == target_end
            && link.status == links::LinkStatus::Connected
    });
    if !connected {
        return Err("Propojení tras je neplatné nebo cyklické.");
    }
    Ok(next)
}
