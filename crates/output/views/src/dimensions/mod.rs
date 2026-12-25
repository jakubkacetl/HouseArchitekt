//! Kótovací a vynášecí čáry pro společnou transformaci plánu.
use architecture::dimensions::{geometry, measures_thickness};
use serde::Serialize;
use serialization::v1::decode::{building::Point, Floor};

#[derive(Serialize)]
pub struct Position {
    x_mm: f64,
    y_mm: f64,
}

fn position(point: Point, [x, y]: [f64; 2]) -> Position {
    Position {
        x_mm: point.x.value() + x,
        y_mm: point.y.value() + y,
    }
}

#[derive(Serialize)]
pub struct Annotation {
    id: String,
    anchors: [Position; 2],
    ends: [Position; 2],
    length_mm: f64,
    negative: bool,
    label_axis: Option<[Position; 2]>,
}

pub fn annotations(floor: &Floor) -> Vec<Annotation> {
    floor
        .dimensions
        .iter()
        .map(|d| {
            let line = geometry(d);
            let label_axis = floor
                .walls
                .iter()
                .find(|wall| measures_thickness(d, wall))
                .map(|w| [w.a, w.b].map(|p| position(p, [0.0; 2])));
            Annotation {
                id: d.id.clone(),
                anchors: [d.a, d.b].map(|p| position(p, [0.0; 2])),
                ends: [d.a, d.b].map(|p| position(p, line.shift_mm)),
                length_mm: line.length_mm,
                negative: d.offset.value() < 0.0,
                label_axis,
            }
        })
        .collect()
}
