//! Přenos odvozených místností do plánů, konstrukcí a topení.
use architecture::rooms::{self, Phase};
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

#[derive(Serialize)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}

#[derive(Serialize)]
pub struct Room {
    pub outline: Vec<Point>,
    pub area_m2: f64,
    pub labels: Vec<String>,
    pub anchor: Point,
}

#[derive(Serialize)]
pub struct Layout {
    pub floor_id: String,
    pub z_mm: f64,
    pub phase: &'static str,
    pub rooms: Vec<Room>,
}

pub fn layout(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Layout, String> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let rooms = rooms::derive(project, floor, phase)
        .into_iter()
        .map(|room| Room {
            outline: room
                .outline
                .into_iter()
                .map(|point| Point {
                    x_mm: point.0,
                    y_mm: point.1,
                })
                .collect(),
            area_m2: room.area_m2,
            labels: room.labels,
            anchor: Point {
                x_mm: room.anchor.0,
                y_mm: room.anchor.1,
            },
        })
        .collect();
    Ok(Layout {
        floor_id: floor_id.into(),
        z_mm: floor.z.value(),
        phase: match phase {
            Phase::Before => "before",
            Phase::After => "after",
        },
        rooms,
    })
}
