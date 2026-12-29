//! Odvozené stavební úseky nad stejným pracovním projektem v1.
use architecture::rooms::Phase;
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

#[derive(Serialize)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
#[derive(Serialize)]
pub struct Segment {
    pub a: Point,
    pub b: Point,
}
#[derive(Serialize)]
pub struct Beam {
    pub id: String,
    pub segments: Vec<Segment>,
    pub width_mm: f64,
    pub height_mm: f64,
    pub bottom_mm: f64,
    pub top_mm: f64,
    pub reference: &'static str,
    pub room_anchor: Option<Point>,
    pub error: Option<&'static str>,
}
fn point(p: architecture::dimensions::faces::PlanPoint) -> Point {
    Point {
        x_mm: p.0,
        y_mm: p.1,
    }
}

pub fn beams(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Vec<Beam>, String> {
    structure::beams::layouts(project, floor_id, phase).map(|layouts| {
        layouts
            .into_iter()
            .map(|beam| Beam {
                id: beam.id,
                segments: beam
                    .segments
                    .into_iter()
                    .map(|segment| Segment {
                        a: point(segment.a),
                        b: point(segment.b),
                    })
                    .collect(),
                width_mm: beam.width_mm,
                height_mm: beam.height_mm,
                bottom_mm: beam.bottom_mm,
                top_mm: beam.top_mm,
                reference: beam.reference,
                room_anchor: beam.room_anchor.map(point),
                error: beam.error,
            })
            .collect()
    })
}
