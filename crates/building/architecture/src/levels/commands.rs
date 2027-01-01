//! Přidání a odebrání podlaží nad úplným zdrojem v1.

use super::assembly_top;
use primitives::Mm;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};
use std::{collections::HashSet, fmt};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Error {
    FloorNotFound,
    LastFloor,
    FloorLimit,
    InvalidId,
    InvalidName,
    InvalidLevel,
    InvalidHeight,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FloorNotFound => f.write_str("Vybrané podlaží už neexistuje."),
            Self::LastFloor => f.write_str("Poslední podlaží nelze smazat."),
            Self::FloorLimit => f.write_str("Projekt už má 50 podlaží."),
            Self::InvalidId => f.write_str("Nové podlaží musí mít jedinečné ID do 80 znaků."),
            Self::InvalidName => f.write_str("Zadejte název podlaží do 80 znaků."),
            Self::InvalidLevel => f.write_str("Úroveň musí být v rozsahu −500 000 až +500 000 mm."),
            Self::InvalidHeight => f.write_str("Světlá výška musí být 200 až 30 000 mm."),
        }
    }
}

impl std::error::Error for Error {}

/// Původní formulář začíná nad nejvyšším uloženým podlažím a výškou 2700 mm.
/// Nové podlaží má prázdný strop; 160 + 40 mm není univerzální výchozí skladba.
pub fn default_new_floor(project: &WorkingProject) -> Option<(Mm, Mm)> {
    let floors = &project.building().floors;
    let mut top = match &project.source().active {
        Field::Value(id) => floors
            .iter()
            .find(|floor| floor.id == *id)
            .or_else(|| floors.first())?,
        _ => floors.first()?,
    };
    for floor in floors {
        if floor.z.value() > top.z.value() {
            top = floor;
        }
    }
    Some((
        Mm::new(assembly_top(top).value().clamp(-500_000.0, 500_000.0))?,
        Mm::new(2700.0)?,
    ))
}

pub struct NewFloor {
    pub id: String,
    pub name: String,
    pub z: Mm,
    pub height: Mm,
}

pub fn new_floor(
    project: &WorkingProject,
    id: &str,
    name: &str,
    z_mm: f64,
    height_mm: f64,
) -> Result<NewFloor, Error> {
    if project.source().floors.len() >= 50 {
        return Err(Error::FloorLimit);
    }
    if id.is_empty()
        || id.encode_utf16().count() > 80
        || project.source().floors.iter().any(|floor| floor.id == id)
    {
        return Err(Error::InvalidId);
    }
    let name = name.trim();
    if name.is_empty() || name.encode_utf16().count() > 80 {
        return Err(Error::InvalidName);
    }
    if !z_mm.is_finite() || !(-500_000.0..=500_000.0).contains(&z_mm) {
        return Err(Error::InvalidLevel);
    }
    if !height_mm.is_finite() || !(200.0..=30_000.0).contains(&height_mm) {
        return Err(Error::InvalidHeight);
    }
    Ok(NewFloor {
        id: id.into(),
        name: name.into(),
        z: Mm::new(z_mm).ok_or(Error::InvalidLevel)?,
        height: Mm::new(height_mm).ok_or(Error::InvalidHeight)?,
    })
}

/// Volající Editor znovu validuje globální unikátnost ID v1 před commitem.
pub fn apply_new_floor(source: &mut schema::Project, floor: &NewFloor) {
    source.floors.push(schema::Floor {
        id: floor.id.clone(),
        name: floor.name.clone(),
        z: floor.z.value() / 1000.0,
        height: floor.height.value() / 1000.0,
        walls: vec![],
        dimensions: vec![],
        ceiling: Field::Value(vec![]),
        floor_base: Field::Missing,
        stairs: Field::Value(vec![]),
        room_labels: Field::Missing,
        underlay: Field::Missing,
        beams: Field::Missing,
        ceiling_grids: Field::Missing,
        chimneys: Field::Missing,
        fences: Field::Missing,
        outdoor: Field::Missing,
        installations: Field::Missing,
        extra: Default::default(),
    });
    source.active = Field::Value(floor.id.clone());
}

/// Zachová přeživší trasy; pouze odkazy na odstraněné instalace nastaví na null.
/// Editorův jediný snapshot pro Undo vrací patro i všechny příchozí vazby.
pub fn remove_floor(source: &mut schema::Project, floor_id: &str) -> Result<(), Error> {
    if source.floors.len() <= 1 {
        return Err(Error::LastFloor);
    }
    let index = source
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or(Error::FloorNotFound)?;
    let removed = source.floors.remove(index);
    let removed_installations: HashSet<_> = match &removed.installations {
        Field::Value(items) => items.iter().map(|item| item.id.as_str()).collect(),
        _ => HashSet::new(),
    };
    for floor in &mut source.floors {
        if let Field::Value(stairs) = &mut floor.stairs {
            stairs.retain(|stair| stair.to_floor_id != floor_id);
        }
        if let Field::Value(items) = &mut floor.installations {
            for item in items {
                if matches!(&item.manifold_id, Field::Value(id) if removed_installations.contains(id.as_str()))
                {
                    item.manifold_id = Field::Null;
                }
                for link in [&mut item.start_link, &mut item.end_link] {
                    if matches!(link, Field::Value(target) if removed_installations.contains(target.id.as_str()))
                    {
                        *link = Field::Null;
                    }
                }
            }
        }
    }
    if matches!(&source.active, Field::Value(id) if id == floor_id) {
        source.active = Field::Value(source.floors[0].id.clone());
    }
    Ok(())
}
