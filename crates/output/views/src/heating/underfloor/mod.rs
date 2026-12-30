//! Veřejná projekce ruční plochy. Řady a oblouky pocházejí výhradně z heating.

use architecture::rooms::Phase;
use heating::underfloor::loops::{self, Direction};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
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
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub color: &'static str,
    pub loop_colors: [&'static str; 6],
    pub zones: Vec<Zone>,
}

pub fn scene(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Scene, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let mut zones = Vec::new();
    if let Field::Value(items) = &floor.installations {
        for item in items.iter().filter(|item| {
            item.system == "underfloor" && item.kind == "zone" && phase.includes(&item.phase)
        }) {
            let unsupported = matches!(item.room_anchor, Field::Value(_))
                || matches!(item.manifold_id, Field::Value(_))
                || matches!(item.exclusions, Field::Value(_));
            let derived = loops::manual_rectangle(item);
            let (status, error, layout) = match derived {
                Ok(layout) => ("ok", None, Some(layout.into())),
                Err(error) if unsupported => ("unsupported", Some(error.into()), None),
                Err(error) => ("error", Some(error.into()), None),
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
    })
}
