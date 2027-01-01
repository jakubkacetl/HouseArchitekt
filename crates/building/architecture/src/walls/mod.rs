//! Číselné zadání osy zdi a kontakty jejích konců na stejném podlaží.
mod commands;
pub mod split;
pub use commands::{propose, propose_length, Change};

use primitives::Mm;
use serialization::v1::{
    decode::{
        building::{Point, Wall},
        WorkingProject,
    },
    schema::{Field, Id},
};

// wallJoinTolerance v původní kresbě je 1e-7 m.
const JOIN_MM: f64 = 1e-4;

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Selection {
    pub floor_id: Id,
    pub wall_id: Id,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Contact {
    A,
    B,
    Interior,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Neighbor {
    pub wall_id: Id,
    pub contact: Contact,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Snapshot {
    pub selection: Selection,
    pub a: Point,
    pub b: Point,
    pub length: Mm,
    pub thickness: Mm,
    pub material: Field<String>,
    pub at_a: Vec<Neighbor>,
    pub at_b: Vec<Neighbor>,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Error {
    FloorNotFound,
    WallNotFound,
    InvalidLength,
    InvalidThickness,
    InvalidMaterial,
    LintelTooWide(Id),
    OutsidePlan,
    InteriorContact,
    AmbiguousCorner,
    WallTooShort(Id),
    OpeningOutside(Id),
    LintelOutside(Id),
}

pub fn snapshot(project: &WorkingProject, selection: &Selection) -> Result<Snapshot, Error> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == selection.floor_id)
        .ok_or(Error::FloorNotFound)?;
    let wall = floor
        .walls
        .iter()
        .find(|w| w.id == selection.wall_id)
        .ok_or(Error::WallNotFound)?;
    let source = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor.id)
        .and_then(|f| f.walls.iter().find(|w| w.id == wall.id))
        .ok_or(Error::WallNotFound)?;
    let neighbors = |node| {
        floor
            .walls
            .iter()
            .filter(|other| other.id != wall.id)
            .filter_map(|other| {
                let contact = contact(node, other)?;
                Some(Neighbor {
                    wall_id: other.id.clone(),
                    contact,
                })
            })
            .collect()
    };

    Ok(Snapshot {
        selection: selection.clone(),
        a: wall.a,
        b: wall.b,
        length: Mm::new(distance(wall.a, wall.b)).ok_or(Error::InvalidLength)?,
        thickness: wall.thickness,
        material: source.material.clone(),
        at_a: neighbors(wall.a),
        at_b: neighbors(wall.b),
    })
}

fn distance(a: Point, b: Point) -> f64 {
    (b.x.value() - a.x.value()).hypot(b.y.value() - a.y.value())
}

// Kontakt osy s uzlem ještě neurčuje tvar vykresleného rohu.
fn contact(node: Point, other: &Wall) -> Option<Contact> {
    if distance(node, other.a) < JOIN_MM {
        return Some(Contact::A);
    }
    if distance(node, other.b) < JOIN_MM {
        return Some(Contact::B);
    }
    let length = distance(other.a, other.b);
    if length == 0.0 {
        return None;
    }
    let ux = (other.b.x.value() - other.a.x.value()) / length;
    let uy = (other.b.y.value() - other.a.y.value()) / length;
    let dx = node.x.value() - other.a.x.value();
    let dy = node.y.value() - other.a.y.value();
    let along = dx * ux + dy * uy;
    (along > 0.0 && along < length && (ux * dy - uy * dx).abs() < JOIN_MM)
        .then_some(Contact::Interior)
}

/// Pouze návrh konce B pro pole Délka. Neověřuje otvory ani nemění sousedy.
pub fn end_for_length(a: Point, b: Point, length: Mm) -> Result<Point, Error> {
    if !(50.0..=2_829_000.0).contains(&length.value()) {
        return Err(Error::InvalidLength);
    }
    let old = distance(a, b);
    let (ux, uy) = if old == 0.0 {
        (1.0, 0.0)
    } else {
        (
            (b.x.value() - a.x.value()) / old,
            (b.y.value() - a.y.value()) / old,
        )
    };
    // Stejných šest desetinných míst v mm jako toMillimeters ve formuláři.
    let coordinate = |origin: Mm, direction: f64| {
        let value = ((origin.value() + direction * length.value()) * 1e6).round() / 1e6;
        Mm::new(value)
            .filter(|v| v.value().abs() <= 1_000_000.0)
            .ok_or(Error::OutsidePlan)
    };
    Ok(Point {
        x: coordinate(a.x, ux)?,
        y: coordinate(a.y, uy)?,
    })
}
