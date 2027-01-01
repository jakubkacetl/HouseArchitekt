//! Atomické dělení zdi nad zdrojovým formátem v1.
//! Volající vytváří jediné ID nové zdi a jediný krok historie až po úspěchu.

use super::Selection;
use lintels::lintel_span;
use primitives::Mm;
use serialization::v1::{
    decode::WorkingProject,
    from_meters,
    mapping::{self, EditError},
    schema::{Field, Opening},
    to_meters,
};
use std::fmt;

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Error {
    FloorNotFound,
    WallNotFound,
    WallLimit,
    DuplicateId,
    InvalidOffset,
    OpeningSpan(String),
    SplitThroughOpening(String),
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::FloorNotFound => f.write_str("Vybrané podlaží už neexistuje."),
            Self::WallNotFound => f.write_str("Vybraná zeď už neexistuje."),
            Self::WallLimit => f.write_str("Podlaží už má 600 zdí."),
            Self::DuplicateId => f.write_str("Nová zeď musí mít jedinečné ID."),
            Self::InvalidOffset => f.write_str("Každý úsek musí mít délku alespoň 50 mm."),
            Self::OpeningSpan(id) => write!(f, "Nelze určit rozsah otvoru {id}."),
            Self::SplitThroughOpening(id) => {
                write!(f, "Dělení zasahuje otvor nebo uložení překladu {id}.")
            }
        }
    }
}

impl std::error::Error for Error {}

/// Vrátí úplný návrh rozdělení, nebo chybu. Původní projekt se nemění.
/// Souřadnice, druhy a směry otvorů, ID a vazby překladů přecházejí beze změny.
pub fn propose(
    project: &WorkingProject,
    selection: &Selection,
    offset_from_a: Mm,
    new_wall_id: &str,
) -> Result<WorkingProject, EditError<Error>> {
    let offset = to_meters(offset_from_a);
    let candidate = mapping::edit(project, |source| {
        let floor = source
            .floors
            .iter_mut()
            .find(|f| f.id == selection.floor_id)
            .ok_or(Error::FloorNotFound)?;
        if floor.walls.len() >= 600 {
            return Err(Error::WallLimit);
        }
        if new_wall_id.is_empty() || floor.walls.iter().any(|w| w.id == new_wall_id) {
            return Err(Error::DuplicateId);
        }
        let index = floor
            .walls
            .iter()
            .position(|w| w.id == selection.wall_id)
            .ok_or(Error::WallNotFound)?;
        let wall = &floor.walls[index];
        let length = (wall.b.x - wall.a.x).hypot(wall.b.y - wall.a.y);
        if !offset.is_finite() || offset < 0.05 - 1e-9 || offset > length - 0.05 + 1e-9 {
            return Err(Error::InvalidOffset);
        }
        for opening in &wall.openings {
            let (start, end) = span(opening)?;
            if offset > start + 1e-8 && offset < end - 1e-8 {
                return Err(Error::SplitThroughOpening(opening.id.clone()));
            }
        }
        let mut junction = wall.a.clone();
        junction.x += (wall.b.x - wall.a.x) * offset / length;
        junction.y += (wall.b.y - wall.a.y) * offset / length;
        let mut second = wall.clone();
        second.id = new_wall_id.into();
        second.a = junction.clone();
        second.openings = wall
            .openings
            .iter()
            .filter(|o| o.offset >= offset)
            .cloned()
            .map(|mut o| {
                o.offset -= offset;
                if let Field::Value(parts) = &mut o.lintels {
                    for part in parts {
                        if let Field::Value(position) = &mut part.position {
                            position.start -= offset;
                        }
                    }
                }
                o
            })
            .collect();
        floor.walls[index].b = junction;
        floor.walls[index].openings.retain(|o| o.offset < offset);
        floor.walls.insert(index + 1, second);
        Ok(())
    })?;
    candidate.ok_or(EditError::Tool(Error::InvalidOffset))
}

fn span(opening: &Opening) -> Result<(f64, f64), Error> {
    let opening_start = opening.offset - opening.width / 2.0;
    let opening_end = opening.offset + opening.width / 2.0;
    let mut start = opening_start;
    let mut end = opening_end;
    if let Field::Value(parts) = &opening.lintels {
        for part in parts {
            let (part_start, part_end) = match &part.position {
                Field::Value(position) => (position.start, position.start + position.length),
                _ => {
                    let (Field::Value(a), Field::Value(b)) =
                        (&part.bearing_start, &part.bearing_end)
                    else {
                        return Err(Error::OpeningSpan(opening.id.clone()));
                    };
                    let convert = |value| {
                        from_meters(value).ok_or_else(|| Error::OpeningSpan(opening.id.clone()))
                    };
                    let linked = lintel_span(
                        convert(opening.offset)?,
                        convert(opening.width)?,
                        convert(*a)?,
                        convert(*b)?,
                    )
                    .map_err(|_| Error::OpeningSpan(opening.id.clone()))?;
                    (to_meters(linked.start()), to_meters(linked.end()))
                }
            };
            start = start.min(part_start);
            end = end.max(part_end);
        }
    }
    if !start.is_finite() || !end.is_finite() || start >= end {
        return Err(Error::OpeningSpan(opening.id.clone()));
    }
    Ok((start, end))
}
