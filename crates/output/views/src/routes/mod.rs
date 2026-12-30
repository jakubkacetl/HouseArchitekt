//! Veřejná odvozená geometrie tras nad jediným v1 projektem a `routes::path`.

use architecture::rooms::Phase;
use routes::{path_length, route_path, Point3};
use serde::Serialize;
use serialization::v1::{
    decode::{networks::Geometry, WorkingProject},
    schema::{self, Field},
};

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
    pub name: String,
    pub system: String,
    pub kind: String,
    pub phase: String,
    pub points: Vec<Point>,
    pub segments: Vec<Segment>,
    pub length_mm: f64,
    pub start: End,
    pub end: End,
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
            name: item.name.clone(),
            system: item.system.clone(),
            kind: item.kind.clone(),
            phase: match &item.phase {
                Field::Value(value) => value.clone(),
                _ => "existing".into(),
            },
            points: path.iter().map(Point::from).collect(),
            segments,
            length_mm,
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
