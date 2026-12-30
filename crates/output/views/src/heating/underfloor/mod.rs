//! Veřejná projekce topných ploch. Geometrie pochází výhradně z heating.

use architecture::rooms::Phase;
use heating::underfloor::loops::{self, rooms, Direction};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
#[derive(Clone)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}

impl From<loops::PointMm> for Point {
    fn from(value: loops::PointMm) -> Self {
        Self {
            x_mm: value.x_mm,
            y_mm: value.y_mm,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Row {
    pub loop_index: usize,
    pub from: Point,
    pub to: Point,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Turn {
    pub loop_index: usize,
    pub from: Point,
    pub to: Point,
    pub radius_mm: f64,
    pub sweep: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Circuit {
    pub first_row: usize,
    pub rows: usize,
    pub in_area_mm: f64,
    pub total_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Layout {
    pub direction: &'static str,
    pub area_m2: f64,
    pub run_mm: f64,
    pub across_mm: f64,
    pub rows: usize,
    pub step_mm: f64,
    pub radius_mm: f64,
    pub straight_mm: f64,
    pub limit_mm: f64,
    pub leads_mm: f64,
    pub in_area_mm: f64,
    pub total_mm: f64,
    pub circuits: Vec<Circuit>,
    pub row_geometry: Vec<Row>,
    pub turns: Vec<Turn>,
    pub outline: Vec<Point>,
    pub exclusions: Vec<Vec<Point>>,
    pub lead_paths: Vec<Vec<Point>>,
}

impl From<loops::Layout> for Layout {
    fn from(value: loops::Layout) -> Self {
        Self {
            direction: match value.direction {
                Direction::X => "x",
                Direction::Y => "y",
            },
            area_m2: value.area_m2,
            run_mm: value.run_mm,
            across_mm: value.across_mm,
            rows: value.rows,
            step_mm: value.step_mm,
            radius_mm: value.radius_mm,
            straight_mm: value.straight_mm,
            limit_mm: value.limit_mm,
            leads_mm: value.leads_mm,
            in_area_mm: value.loops.iter().map(|loop_| loop_.in_area_mm).sum(),
            total_mm: value.loops.iter().map(|loop_| loop_.total_mm).sum(),
            circuits: value
                .loops
                .into_iter()
                .map(|loop_| Circuit {
                    first_row: loop_.first_row,
                    rows: loop_.rows,
                    in_area_mm: loop_.in_area_mm,
                    total_mm: loop_.total_mm,
                })
                .collect(),
            row_geometry: value
                .row_geometry
                .into_iter()
                .map(|row| Row {
                    loop_index: row.loop_index,
                    from: row.from.into(),
                    to: row.to.into(),
                })
                .collect(),
            outline: Vec::new(),
            exclusions: Vec::new(),
            lead_paths: Vec::new(),
            turns: value
                .turns
                .into_iter()
                .map(|turn| Turn {
                    loop_index: turn.loop_index,
                    from: turn.from.into(),
                    to: turn.to.into(),
                    radius_mm: turn.radius_mm,
                    sweep: turn.sweep,
                })
                .collect(),
        }
    }
}

impl From<rooms::Layout> for Layout {
    fn from(value: rooms::Layout) -> Self {
        let mut rows = Vec::new();
        let mut lead_paths = Vec::new();
        let mut circuits = Vec::new();
        for (index, circuit) in value.circuits.iter().enumerate() {
            for pair in circuit.path.windows(2) {
                rows.push(Row {
                    loop_index: index,
                    from: pair[0].into(),
                    to: pair[1].into(),
                });
            }
            for path in [&circuit.supply, &circuit.return_path] {
                if !path.is_empty() {
                    lead_paths.push(path.iter().copied().map(Into::into).collect());
                }
            }
            circuits.push(Circuit {
                first_row: 0,
                rows: circuit.path.len() / 2,
                in_area_mm: circuit.in_area_mm,
                total_mm: circuit.total_mm,
            });
        }
        let row_count = circuits.iter().map(|c| c.rows).sum();
        let in_area_mm = circuits.iter().map(|c| c.in_area_mm).sum();
        let total_mm = circuits.iter().map(|c| c.total_mm).sum();
        Self {
            direction: "room",
            area_m2: value.area_m2,
            run_mm: value.run_mm,
            across_mm: value.across_mm,
            rows: row_count,
            step_mm: value.step_mm,
            radius_mm: 0.0,
            straight_mm: 0.0,
            limit_mm: value.limit_mm,
            leads_mm: total_mm - in_area_mm,
            in_area_mm,
            total_mm,
            circuits,
            row_geometry: rows,
            turns: Vec::new(),
            outline: value.outline.into_iter().map(Into::into).collect(),
            exclusions: value
                .exclusions
                .into_iter()
                .map(|poly| poly.into_iter().map(Into::into).collect())
                .collect(),
            lead_paths,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Zone {
    pub id: String,
    pub name: String,
    pub phase: String,
    /// Nevyhodnotitelná plocha zůstává viditelná s důvodem chyby.
    pub status: &'static str,
    pub error: Option<String>,
    pub a: Option<Point>,
    pub b: Option<Point>,
    pub layout: Option<Layout>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifold {
    pub id: String,
    pub name: String,
    pub phase: String,
    pub p: Point,
    pub z_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub color: &'static str,
    pub loop_colors: [&'static str; 6],
    pub zones: Vec<Zone>,
    pub manifolds: Vec<Manifold>,
}

pub fn scene(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Scene, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let mut zones = Vec::new();
    let mut manifolds = Vec::new();
    if let Field::Value(items) = &floor.installations {
        for item in items.iter().filter(|item| {
            item.system == "underfloor" && item.kind == "manifold" && phase.includes(&item.phase)
        }) {
            if let Field::Value(p) = &item.p {
                manifolds.push(Manifold {
                    id: item.id.clone(),
                    name: item.name.clone(),
                    phase: match &item.phase {
                        Field::Value(value) => value.clone(),
                        _ => "existing".into(),
                    },
                    p: Point {
                        x_mm: p.x * 1000.0,
                        y_mm: p.y * 1000.0,
                    },
                    z_mm: match item.mount_height {
                        Field::Value(z) => z * 1000.0,
                        _ => 500.0,
                    },
                });
            }
        }
        for item in items.iter().filter(|item| {
            item.system == "underfloor" && item.kind == "zone" && phase.includes(&item.phase)
        }) {
            let derived: Result<Layout, String> = if matches!(item.room_anchor, Field::Value(_)) {
                rooms::derive(project, floor_id, item).map(Into::into)
            } else {
                loops::manual_rectangle(item)
                    .map(Into::into)
                    .map_err(str::to_owned)
            };
            let (status, error, layout) = match derived {
                Ok(layout) => ("ok", None, Some(layout)),
                Err(error) => ("error", Some(error), None),
            };
            let point = |field: &Field<serialization::v1::schema::Point>| match field {
                Field::Value(p) => Some(Point {
                    x_mm: p.x * 1000.0,
                    y_mm: p.y * 1000.0,
                }),
                _ => None,
            };
            zones.push(Zone {
                id: item.id.clone(),
                name: item.name.clone(),
                phase: match &item.phase {
                    Field::Value(p) => p.clone(),
                    _ => "existing".into(),
                },
                status,
                error,
                a: point(&item.a),
                b: point(&item.b),
                layout,
            });
        }
    }
    Ok(Scene {
        floor_id: floor_id.into(),
        phase_view: phase.as_str(),
        color: "#08786c",
        loop_colors: [
            "#08766e", "#4f56a2", "#a64422", "#7b458a", "#386b35", "#28628e",
        ],
        zones,
        manifolds,
    })
}
