//! Odvozená půdorysná data exteriéru. Uložená v1 data zůstávají v Editoru.
use exterior::{fences, surfaces};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
fn point(value: &serialization::v1::schema::Point) -> Point {
    Point {
        x_mm: value.x * 1000.0,
        y_mm: value.y * 1000.0,
    }
}

#[derive(Serialize)]
pub struct Device {
    pub id: String,
    pub attached: Point,
    pub rendered: Point,
    pub angle_rad: f64,
}
#[derive(Serialize)]
pub struct Gate {
    pub id: String,
    pub kind: String,
    pub start_mm: f64,
    pub end_mm: f64,
    pub height_mm: f64,
    pub outward: bool,
}
#[derive(Serialize)]
pub struct Fence {
    pub id: String,
    pub a: Point,
    pub b: Point,
    pub thickness_mm: f64,
    pub height_mm: f64,
    pub gates: Vec<Gate>,
    pub devices: Vec<Device>,
}
#[derive(Serialize)]
pub struct Surface {
    pub id: String,
    pub kind: String,
    pub points: Vec<Point>,
    pub width_mm: Option<f64>,
    pub label: &'static str,
    pub fill: &'static str,
    pub edge: &'static str,
    pub z_mm: f64,
    pub pattern: &'static str,
    pub tile_mm: Option<f64>,
}
#[derive(Serialize)]
pub struct Scene {
    pub floor_id: String,
    pub fences: Vec<Fence>,
    pub surfaces: Vec<Surface>,
}

pub fn scene(project: &WorkingProject, floor_id: &str) -> Result<Scene, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let mut fence_views = Vec::new();
    if let Field::Value(items) = &floor.fences {
        for item in items {
            let pose = fences::propose_reposition(
                floor,
                item,
                fences::Point::from(&item.a),
                fences::Point::from(&item.b),
            )
            .map_err(|error| format!("Plot {}: {error:?}", item.id))?;
            fence_views.push(Fence {
                id: item.id.clone(),
                a: point(&item.a),
                b: point(&item.b),
                thickness_mm: item.thickness * 1000.0,
                height_mm: item.height * 1000.0,
                gates: item
                    .gates
                    .iter()
                    .map(|gate| Gate {
                        id: gate.id.clone(),
                        kind: gate.kind.clone(),
                        start_mm: (gate.offset - gate.width / 2.0) * 1000.0,
                        end_mm: (gate.offset + gate.width / 2.0) * 1000.0,
                        height_mm: gate.height * 1000.0,
                        outward: gate.outward,
                    })
                    .collect(),
                devices: pose
                    .devices
                    .into_iter()
                    .map(|device| Device {
                        id: device.id,
                        attached: Point {
                            x_mm: device.attached.x * 1000.0,
                            y_mm: device.attached.y * 1000.0,
                        },
                        rendered: Point {
                            x_mm: device.rendered.x * 1000.0,
                            y_mm: device.rendered.y * 1000.0,
                        },
                        angle_rad: device.angle_rad,
                    })
                    .collect(),
            });
        }
    }
    let surfaces = match &floor.outdoor {
        Field::Value(items) => items
            .iter()
            .filter_map(surfaces::describe)
            .map(|view| {
                let pattern = match view.style.pattern {
                    surfaces::Pattern::Solid => "solid",
                    surfaces::Pattern::DrivewayGrain => "driveway-grain",
                    surfaces::Pattern::SidewalkSlabs => "sidewalk-slabs",
                };
                Surface {
                    id: view.source.id.clone(),
                    kind: view.source.kind.clone(),
                    points: view.source.points.iter().map(point).collect(),
                    width_mm: match &view.source.width {
                        Field::Value(width) => Some(width * 1000.0),
                        _ => None,
                    },
                    label: view.style.label,
                    fill: view.style.fill,
                    edge: view.style.edge,
                    z_mm: (floor.z + view.style.rise_m) * 1000.0,
                    pattern,
                    tile_mm: view.style.tile_m.map(|size| size * 1000.0),
                }
            })
            .collect(),
        _ => Vec::new(),
    };
    Ok(Scene {
        floor_id: floor_id.into(),
        fences: fence_views,
        surfaces,
    })
}
