//! Místnosti odvozené z půdorysných líců stejného snímku projektu v1.
//! Jednotkou geometrie jsou mm, plocha se předává v m².

use crate::dimensions::faces::{self, PlanPoint};
use serialization::v1::{
    decode::{Floor, WorkingProject},
    schema::{self, Field},
};

const JOIN_MM: f64 = 0.01;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    All,
    Before,
    After,
    Existing,
    Removed,
    New,
}

impl Phase {
    /// `detectedRooms` v původním JS má dva podklady nezávislé na šesti
    /// přesných filtrech viditelných prvků.
    pub fn room_basis(self) -> Self {
        match self {
            Self::Before | Self::Existing | Self::Removed => Self::Before,
            Self::All | Self::After | Self::New => Self::After,
        }
    }

    pub fn includes(self, phase: &Field<String>) -> bool {
        let value = match phase {
            Field::Value(value) => value.as_str(),
            _ => "existing",
        };
        match self {
            Self::All => true,
            Self::Before => value != "new",
            Self::After => value != "removed",
            Self::Existing => value == "existing",
            Self::Removed => value == "removed",
            Self::New => value == "new",
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Before => "before",
            Self::After => "after",
            Self::Existing => "existing",
            Self::Removed => "removed",
            Self::New => "new",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Room {
    /// Obrys mezi líci, proti směru hodinových ručiček.
    pub outline: Vec<PlanPoint>,
    pub area_m2: f64,
    pub labels: Vec<String>,
    /// Kotevní bod uvnitř místnosti pro budoucí prvky a popisek.
    pub anchor: PlanPoint,
}

fn near(a: PlanPoint, b: PlanPoint) -> bool {
    a.to(b).len() <= JOIN_MM
}

fn signed_area(polygon: &[PlanPoint]) -> f64 {
    polygon
        .iter()
        .zip(polygon.iter().cycle().skip(1))
        .map(|(a, b)| a.0 * b.1 - b.0 * a.1)
        .sum::<f64>()
        / 2.0
}

pub fn inside(point: PlanPoint, polygon: &[PlanPoint]) -> bool {
    let mut found = false;
    for (a, b) in polygon.iter().zip(polygon.iter().cycle().skip(1)) {
        let u = a.to(*b);
        let v = a.to(point);
        let len = u.len();
        if len > 0.0 && u.cross(v).abs() / len < JOIN_MM && v.dot(u) >= 0.0 && v.dot(u) <= len * len
        {
            return true;
        }
        if (a.1 > point.1) != (b.1 > point.1)
            && point.0 < (b.0 - a.0) * (point.1 - a.1) / (b.1 - a.1) + a.0
        {
            found = !found;
        }
    }
    found
}

/// Změna popisku uchovává ostatní místnosti i všechna v1 extra pole.
pub fn set_label(
    source: &mut schema::Project,
    floor_id: &str,
    existing_id: Option<&str>,
    new_id: &str,
    name: &str,
    anchor: PlanPoint,
) -> Result<(), String> {
    let name = name.trim();
    if name.is_empty() || name.chars().count() > 80 {
        return Err("Název místnosti musí mít 1 až 80 znaků.".into());
    }
    if existing_id.is_none()
        && (new_id.is_empty()
            || source.floors.iter().any(|floor| match &floor.room_labels {
                Field::Value(labels) => labels.iter().any(|label| label.id == new_id),
                _ => false,
            }))
    {
        return Err("ID popisku není jedinečné.".into());
    }
    let floor = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    if let Some(existing_id) = existing_id {
        let Field::Value(labels) = &mut floor.room_labels else {
            return Err("Popisek už není dostupný.".into());
        };
        let label = labels
            .iter_mut()
            .find(|label| label.id == existing_id)
            .ok_or("Popisek už není dostupný.")?;
        label.name = name.into();
    } else {
        let labels = match &mut floor.room_labels {
            Field::Value(labels) => labels,
            field => {
                *field = Field::Value(Vec::new());
                let Field::Value(labels) = field else {
                    unreachable!()
                };
                labels
            }
        };
        labels.push(schema::RoomLabel {
            id: new_id.into(),
            name: name.into(),
            p: schema::Point {
                x: anchor.0 / 1000.0,
                y: anchor.1 / 1000.0,
                extra: Default::default(),
            },
            extra: Default::default(),
        });
    }
    Ok(())
}

fn interior_anchor(outline: &[PlanPoint]) -> Option<PlanPoint> {
    // První konvexní ucho dává bod uvnitř i nekonvexní místnosti.
    for i in 0..outline.len() {
        let a = outline[(i + outline.len() - 1) % outline.len()];
        let b = outline[i];
        let c = outline[(i + 1) % outline.len()];
        if a.to(b).cross(b.to(c)) <= JOIN_MM {
            continue;
        }
        let sample = PlanPoint((a.0 + b.0 + c.0) / 3.0, (a.1 + b.1 + c.1) / 3.0);
        if inside(sample, outline) {
            return Some(sample);
        }
    }
    None
}

/// Odkryté hrany sjednocení zdí tvoří vnitřní, záporně orientované cykly.
/// Otvory zdí se pro půdorysnou plochu neodečítají, stejně jako v původním JS.
pub fn derive(project: &WorkingProject, floor: &Floor, phase: Phase) -> Vec<Room> {
    let Some(source_floor) = project.source().floors.iter().find(|f| f.id == floor.id) else {
        return Vec::new();
    };
    let basis = phase.room_basis();
    let walls: Vec<_> = floor
        .walls
        .iter()
        .zip(&source_floor.walls)
        .filter(|(_, source)| basis.includes(&source.phase))
        .map(|(wall, _)| {
            let mut wall = wall.clone();
            wall.openings.clear();
            wall
        })
        .collect();
    let edges = faces::exposed(&walls);
    let mut used = vec![false; edges.len()];
    let mut rooms = Vec::new();
    for start in 0..edges.len() {
        if used[start] {
            continue;
        }
        let mut path = Vec::new();
        let mut current = start;
        let mut closed = false;
        for _ in 0..edges.len() {
            if used[current] {
                break;
            }
            used[current] = true;
            let edge = &edges[current];
            path.push(edge.a);
            if near(edge.b, path[0]) {
                closed = true;
                break;
            }
            let Some(next) = edges
                .iter()
                .enumerate()
                .find_map(|(i, candidate)| (!used[i] && near(edge.b, candidate.a)).then_some(i))
            else {
                break;
            };
            current = next;
        }
        if !closed || path.len() < 3 {
            continue;
        }
        let area = signed_area(&path);
        if area >= -10_000.0 {
            continue;
        }
        path.reverse();
        let Some(anchor) = interior_anchor(&path) else {
            continue;
        };
        let labels = match &source_floor.room_labels {
            Field::Value(labels) => labels
                .iter()
                .filter(|label| inside(PlanPoint(label.p.x * 1000.0, label.p.y * 1000.0), &path))
                .map(|label| label.name.clone())
                .collect(),
            _ => Vec::new(),
        };
        rooms.push(Room {
            outline: path,
            area_m2: -area / 1_000_000.0,
            labels,
            anchor,
        });
    }
    rooms.sort_by(|a, b| a.area_m2.total_cmp(&b.area_m2));
    rooms
}
