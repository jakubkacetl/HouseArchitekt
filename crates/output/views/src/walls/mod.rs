//! Vybraná osa a sousedé obou konců ze stejné revize projektu.
use crate::dimensions;
use architecture::walls::{self, Error, Selection, Snapshot};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};
use std::collections::HashSet;

#[derive(Serialize)]
pub struct Point {
    x_mm: f64,
    y_mm: f64,
}

#[derive(Serialize)]
pub struct Axis {
    wall_id: String,
    a: Point,
    b: Point,
    length_mm: f64,
    thickness_mm: f64,
    material: Option<String>,
}

impl From<Snapshot> for Axis {
    fn from(wall: Snapshot) -> Self {
        Self {
            wall_id: wall.selection.wall_id,
            a: Point {
                x_mm: wall.a.x.value(),
                y_mm: wall.a.y.value(),
            },
            b: Point {
                x_mm: wall.b.x.value(),
                y_mm: wall.b.y.value(),
            },
            length_mm: wall.length.value(),
            thickness_mm: wall.thickness.value(),
            material: match wall.material {
                Field::Value(name) => Some(name),
                Field::Missing | Field::Null => None,
            },
        }
    }
}

#[derive(Serialize)]
pub struct Plan {
    dimensions: Vec<dimensions::Annotation>,
    floor_id: String,
    #[serde(flatten)]
    selected: Axis,
    neighbors_at_a: Vec<String>,
    neighbors_at_b: Vec<String>,
    neighbors: Vec<Axis>,
}

pub fn plan(project: &WorkingProject, selection: &Selection) -> Result<Plan, Error> {
    let selected = walls::snapshot(project, selection)?;
    let mut seen = HashSet::new();
    let mut neighbors = Vec::new();
    for neighbor in selected.at_a.iter().chain(&selected.at_b) {
        if seen.insert(&neighbor.wall_id) {
            let id = Selection {
                floor_id: selection.floor_id.clone(),
                wall_id: neighbor.wall_id.clone(),
            };
            neighbors.push(walls::snapshot(project, &id)?.into());
        }
    }
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == selection.floor_id)
        .ok_or(Error::FloorNotFound)?;
    Ok(Plan {
        dimensions: dimensions::annotations(floor),
        floor_id: selection.floor_id.clone(),
        neighbors_at_a: selected.at_a.iter().map(|n| n.wall_id.clone()).collect(),
        neighbors_at_b: selected.at_b.iter().map(|n| n.wall_id.clone()).collect(),
        selected: selected.into(),
        neighbors,
    })
}
