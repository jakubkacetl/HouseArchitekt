//! Veřejná odvozená geometrie tras nad jediným v1 projektem a `routes::path`.

use architecture::rooms::Phase;
use routes::{links, path_length, route_path, Point3};
use serde::Serialize;
use serialization::v1::{
    decode::{networks::Geometry, WorkingProject},
    schema::{self, Field},
};
use std::collections::BTreeMap;

const JOIN_TOLERANCE_M: f64 = 1e-7;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
}
impl From<&Point3> for Point {
    fn from(value: &Point3) -> Self {
        Self {
            x_mm: value.x.value(),
            y_mm: value.y.value(),
            z_mm: value.z.value(),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub start_index: usize,
    pub end_index: usize,
    pub length_mm: f64,
}

#[derive(Serialize)]
pub struct Link {
    pub id: String,
    pub end: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct End {
    pub locked: bool,
    pub outgoing: Option<Link>,
    pub incoming_route_ids: Vec<String>,
    pub device_id: Option<String>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Route {
    pub id: String,
    pub code: String,
    pub name: String,
    pub system: String,
    pub kind: String,
    pub phase: String,
    pub circuit: Option<String>,
    pub color: Option<String>,
    /// Čtecí poloha značky v mm; body geometrie zůstávají nezměněny.
    pub label_position: Option<Point>,
    pub points: Vec<Point>,
    pub segments: Vec<Segment>,
    pub length_mm: f64,
    pub connected_length_mm: Option<f64>,
    pub links: Vec<Connection>,
    pub start: End,
    pub end: End,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Connection {
    pub end: String,
    pub target_id: String,
    pub target_floor_id: Option<String>,
    pub target_end: String,
    pub status: String,
    pub length_mm: Option<f64>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub routes: Vec<Route>,
    pub targets: Vec<Target>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Target {
    pub id: String,
    pub system: String,
    pub kind: String,
    pub x_mm: f64,
    pub y_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Legend {
    pub floors: Vec<LegendFloor>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LegendFloor {
    pub id: String,
    pub name: String,
    pub active: bool,
    pub routes: Vec<LegendRoute>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LegendRoute {
    pub id: String,
    pub code: String,
    pub name: String,
    pub system: String,
    pub kind: String,
    pub local_length_mm: f64,
    pub connected_length_mm: Option<f64>,
    pub links: Vec<Connection>,
}

pub fn code_prefix(system: &str) -> &str {
    match system {
        "electricity" => "E",
        "water" => "V",
        "drain" => "K",
        "gas" => "P",
        "radiator" | "underfloor" => "T",
        _ => "?",
    }
}

/// Jediný odvozený zdroj síťové legendy pro všechna podlaží. Fáze filtruje
/// viditelné trasy, jejich kódy se však číslují i přes skryté položky.
pub fn legend(project: &WorkingProject, phase: Phase) -> Result<Legend, String> {
    let network = links::resolve(project.source());
    let mut floors = Vec::new();
    for floor in &project.source().floors {
        let value = scene_with_network(project, &floor.id, phase, &network)?;
        let codes = route_codes(floor);
        floors.push(LegendFloor {
            id: floor.id.clone(),
            name: floor.name.clone(),
            active: matches!(&project.source().active, Field::Value(id) if id == &floor.id),
            routes: value
                .routes
                .into_iter()
                .map(|route| LegendRoute {
                    code: codes
                        .get(route.id.as_str())
                        .cloned()
                        .unwrap_or_else(|| route.id.clone()),
                    id: route.id,
                    name: route.name,
                    system: route.system,
                    kind: route.kind,
                    local_length_mm: route.length_mm,
                    connected_length_mm: route.connected_length_mm,
                    links: route.links,
                })
                .collect(),
        });
    }
    floors.sort_by(|a, b| {
        let z = |id: &str| {
            project
                .source()
                .floors
                .iter()
                .find(|floor| floor.id == id)
                .map_or(0.0, |floor| floor.z)
        };
        z(&a.id).total_cmp(&z(&b.id))
    });
    Ok(Legend { floors })
}

/// Stabilní číslování tras i přes položky skryté aktuální fází.
pub fn route_codes(floor: &schema::Floor) -> BTreeMap<&str, String> {
    let mut counts: BTreeMap<&str, usize> = BTreeMap::new();
    let mut codes = BTreeMap::new();
    if let Field::Value(items) = &floor.installations {
        for item in items
            .iter()
            .filter(|item| matches!(item.points, Field::Value(_)))
        {
            let prefix = code_prefix(&item.system);
            let count = counts.entry(prefix).or_default();
            *count += 1;
            codes.insert(item.id.as_str(), format!("{prefix}{count}"));
        }
    }
    codes
}

fn linked(link: &Field<schema::RouteLink>) -> Option<Link> {
    match link {
        Field::Value(value) => Some(Link {
            id: value.id.clone(),
            end: value.end.clone(),
        }),
        _ => None,
    }
}
fn close(a: &schema::Point, b: &schema::Point) -> bool {
    (a.x - b.x).hypot(a.y - b.y) < JOIN_TOLERANCE_M
}
fn endpoint(
    project: &WorkingProject,
    floor: &schema::Floor,
    route: &schema::Installation,
    point: &schema::Point,
    end: &str,
    own_link: &Field<schema::RouteLink>,
) -> End {
    let incoming_route_ids = project
        .source()
        .floors
        .iter()
        .flat_map(|floor| match &floor.installations {
            Field::Value(items) => items.as_slice(),
            _ => &[],
        })
        .filter(|item| {
            [&item.start_link, &item.end_link].iter().any(
                |link| matches!(link, Field::Value(link) if link.id == route.id && link.end == end),
            )
        })
        .map(|item| item.id.clone())
        .collect::<Vec<_>>();
    let device_id = match &floor.installations {
        Field::Value(items) => items
            .iter()
            .find(|item| {
                item.id != route.id
                    && item.system == route.system
                    && matches!(&item.p, Field::Value(p) if close(p, point))
            })
            .map(|item| item.id.clone()),
        _ => None,
    };
    let outgoing = linked(own_link);
    End {
        locked: outgoing.is_some() || !incoming_route_ids.is_empty() || device_id.is_some(),
        outgoing,
        incoming_route_ids,
        device_id,
    }
}

pub fn scene(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Scene, String> {
    let network = links::resolve(project.source());
    scene_with_network(project, floor_id, phase, &network)
}

fn scene_with_network(
    project: &WorkingProject,
    floor_id: &str,
    phase: Phase,
    network: &links::Network,
) -> Result<Scene, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let network_floor = project
        .networks()
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí dekódované sítě podlaží.")?;
    let (Field::Value(items), Field::Value(decoded)) =
        (&floor.installations, &network_floor.installations)
    else {
        return Ok(Scene {
            floor_id: floor_id.into(),
            routes: Vec::new(),
            targets: Vec::new(),
        });
    };
    let mut result = Vec::new();
    let codes = route_codes(floor);
    let mut targets = Vec::new();
    for (item, model) in items.iter().zip(decoded) {
        if matches!(model.geometry, Geometry::Device(_))
            && phase.includes(&item.phase)
            && !matches!(&item.phase, Field::Value(value) if value == "removed")
        {
            if let Field::Value(point) = &item.p {
                targets.push(Target {
                    id: item.id.clone(),
                    system: item.system.clone(),
                    kind: item.kind.clone(),
                    x_mm: point.x * 1000.0,
                    y_mm: point.y * 1000.0,
                });
            }
        }
        if !matches!(model.geometry, Geometry::Route(_)) || !phase.includes(&item.phase) {
            continue;
        }
        let path = route_path(item, floor.z).ok_or("Neplatná prostorová osa trasy.")?;
        let length_mm = path_length(&path).ok_or("Neplatná délka trasy.")?.value();
        let segments = path
            .windows(2)
            .enumerate()
            .map(|(index, pair)| Segment {
                start_index: index,
                end_index: index + 1,
                length_mm: path_length(pair).expect("platná délka dvou bodů").value(),
            })
            .collect();
        let Field::Value(source_points) = &item.points else {
            continue;
        };
        let start = endpoint(
            project,
            floor,
            item,
            &source_points[0],
            "start",
            &item.start_link,
        );
        let end = endpoint(
            project,
            floor,
            item,
            source_points.last().expect("ověřená trasa"),
            "end",
            &item.end_link,
        );
        result.push(Route {
            id: item.id.clone(),
            code: codes
                .get(item.id.as_str())
                .cloned()
                .unwrap_or_else(|| item.id.clone()),
            name: item.name.clone(),
            system: item.system.clone(),
            kind: item.kind.clone(),
            phase: match &item.phase {
                Field::Value(value) => value.clone(),
                _ => "existing".into(),
            },
            circuit: match &item.circuit {
                Field::Value(value) if !value.trim().is_empty() => Some(value.trim().into()),
                _ => None,
            },
            color: if matches!(&item.phase, Field::Value(value) if value == "removed") {
                Some("#9e3b3b".into())
            } else {
                match &item.circuit {
                    Field::Value(name) => {
                        electrical::circuits::color(project.source(), name).map(str::to_owned)
                    }
                    _ => None,
                }
            },
            label_position: match &item.label_position {
                Field::Value(p) => Some(Point {
                    x_mm: p.x * 1000.0,
                    y_mm: p.y * 1000.0,
                    z_mm: floor.z * 1000.0,
                }),
                _ => None,
            },
            points: path.iter().map(Point::from).collect(),
            segments,
            length_mm,
            connected_length_mm: network
                .routes
                .iter()
                .find(|route| route.floor_id == floor_id && route.id == item.id)
                .and_then(|route| route.connected_length_mm),
            links: network
                .links
                .iter()
                .filter(|link| link.source_floor_id == floor_id && link.source_id == item.id)
                .map(|link| Connection {
                    end: link.source_end.clone(),
                    target_id: link.target_id.clone(),
                    target_floor_id: link.target_floor_id.clone(),
                    target_end: link.target_end.clone(),
                    status: link.status.as_str().into(),
                    length_mm: link.length_mm,
                })
                .collect(),
            start,
            end,
        });
    }
    Ok(Scene {
        floor_id: floor_id.into(),
        routes: result,
        targets,
    })
}
