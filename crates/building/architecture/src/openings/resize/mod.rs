//! Kontrakt vybraných dveří pro náhled Editoru a půdorys.
use lintels::{lintel_span, validate_cross_section, CrossSectionError, TransversePart};
use primitives::Mm;
use serde::Serialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct Selection {
    pub floor_id: String,
    pub wall_id: String,
    pub opening_id: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Part {
    pub id: String,
    pub opening_id: String,
    pub start_mm: f64,
    pub end_mm: f64,
    pub length_mm: f64,
    pub width_mm: f64,
    pub height_mm: f64,
    pub transverse_mm: f64,
    pub bottom_mm: f64,
    pub coupling: Option<u32>,
}
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Snapshot {
    pub selection: Selection,
    pub center_mm: f64,
    pub width_mm: f64,
    pub legacy_position: bool,
    pub parts: Vec<Part>,
    pub coupling_notes: std::collections::BTreeMap<String, String>,
    pub rod_counts: std::collections::BTreeMap<String, u32>,
}
pub enum Change {
    OpeningWidthMm(f64),
    LintelHeightMm(String, f64),
    LintelWidthMm(String, f64),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Error {
    Missing,
    NotDoor,
    InvalidMeasure,
    InvalidGeometry,
    Overlap(f64),
    OutsideWall(f64),
    LegacyPosition,
}
impl std::fmt::Display for Error {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Missing => f.write_str("Vybraný otvor nebo díl nebyl nalezen."),
            Self::NotDoor => f.write_str("Vybraný otvor nejsou dveře."),
            Self::InvalidMeasure => f.write_str("Zadejte platný kladný rozměr."),
            Self::InvalidGeometry => f.write_str("Překlad přesahuje stěnu nebo její výšku."),
            Self::Overlap(mm) => write!(f, "Překlady se překrývají o {mm} mm."),
            Self::OutsideWall(mm) => write!(f, "Překlad přesahuje líc zdi o {mm} mm."),
            Self::LegacyPosition => f.write_str("Nezávisle umístěný překlad nelze takto upravit."),
        }
    }
}
impl std::error::Error for Error {}

fn mm(m: f64) -> Result<Mm, Error> {
    Mm::new(m * 1000.0).ok_or(Error::InvalidMeasure)
}
fn positive_m(mm: f64) -> Result<f64, Error> {
    if mm.is_finite() && mm > 0.0 {
        Ok(mm / 1000.0)
    } else {
        Err(Error::InvalidMeasure)
    }
}
fn required(field: &Field<f64>) -> Result<Mm, Error> {
    if let Field::Value(value) = field {
        mm(*value)
    } else {
        Err(Error::LegacyPosition)
    }
}
fn optional(field: &Field<f64>) -> Result<Mm, Error> {
    if let Field::Value(value) = field {
        mm(*value)
    } else {
        mm(0.0)
    }
}

pub fn snapshot(project: &WorkingProject, selection: &Selection) -> Result<Snapshot, Error> {
    snapshot_source(project.source(), selection)
}

/// Volat uvnitř Editor::update_preview; neplatná změna nezasáhne potvrzený projekt.
pub fn apply(
    source: &mut schema::Project,
    selection: &Selection,
    change: Change,
) -> Result<(), Error> {
    let opening = source
        .floors
        .iter_mut()
        .find(|f| f.id == selection.floor_id)
        .and_then(|f| f.walls.iter_mut().find(|w| w.id == selection.wall_id))
        .and_then(|w| w.openings.iter_mut().find(|o| o.id == selection.opening_id))
        .ok_or(Error::Missing)?;
    if opening.kind != "door" {
        return Err(Error::NotDoor);
    }
    if matches!(&opening.lintels, Field::Value(parts) if parts.iter().any(|part| !matches!(part.position, Field::Missing)))
    {
        return Err(Error::LegacyPosition);
    }
    match change {
        Change::OpeningWidthMm(value) => opening.width = positive_m(value)?,
        Change::LintelHeightMm(id, value) => part_mut(opening, &id)?.height = positive_m(value)?,
        Change::LintelWidthMm(id, value) => part_mut(opening, &id)?.width = positive_m(value)?,
    }
    snapshot_source(source, selection)?;
    Ok(())
}
fn part_mut<'a>(
    opening: &'a mut schema::Opening,
    id: &str,
) -> Result<&'a mut schema::Lintel, Error> {
    if let Field::Value(parts) = &mut opening.lintels {
        parts
            .iter_mut()
            .find(|part| part.id == id)
            .ok_or(Error::Missing)
    } else {
        Err(Error::Missing)
    }
}
fn snapshot_source(source: &schema::Project, selection: &Selection) -> Result<Snapshot, Error> {
    let floor = source
        .floors
        .iter()
        .find(|f| f.id == selection.floor_id)
        .ok_or(Error::Missing)?;
    let wall = floor
        .walls
        .iter()
        .find(|w| w.id == selection.wall_id)
        .ok_or(Error::Missing)?;
    let opening = wall
        .openings
        .iter()
        .find(|o| o.id == selection.opening_id)
        .ok_or(Error::Missing)?;
    if opening.kind != "door" {
        return Err(Error::NotDoor);
    }
    let center = mm(opening.offset)?;
    let width = mm(opening.width)?;
    if width.value() <= 0.0 {
        return Err(Error::InvalidMeasure);
    }
    let wall_length = (wall.b.x - wall.a.x).hypot(wall.b.y - wall.a.y) * 1000.0;
    let wall_height = match &wall.height {
        Field::Value(value) => *value,
        _ => floor.height,
    } * 1000.0;
    let mut parts = Vec::new();
    let mut legacy_position = false;
    if let Field::Value(lintels) = &opening.lintels {
        for lintel in lintels {
            let (start_mm, end_mm, length_mm, bottom_mm) =
                if let Field::Value(position) = &lintel.position {
                    legacy_position = true;
                    let start = mm(position.start)?.value();
                    let length = mm(position.length)?.value();
                    (start, start + length, length, mm(position.bottom)?.value())
                } else {
                    let span = lintel_span(
                        center,
                        width,
                        required(&lintel.bearing_start)?,
                        required(&lintel.bearing_end)?,
                    )
                    .map_err(|_| Error::InvalidGeometry)?;
                    (
                        span.start().value(),
                        span.end().value(),
                        span.length().value(),
                        mm(opening.sill)?.value()
                            + mm(opening.height)?.value()
                            + optional(&lintel.bottom_offset)?.value(),
                    )
                };
            let width_mm = mm(lintel.width)?.value();
            let height_mm = mm(lintel.height)?.value();
            if width_mm <= 0.0 || height_mm <= 0.0 {
                return Err(Error::InvalidMeasure);
            }
            if start_mm < 0.0
                || end_mm > wall_length
                || length_mm <= 0.0
                || bottom_mm < 0.0
                || bottom_mm + height_mm > wall_height
            {
                return Err(Error::InvalidGeometry);
            }
            parts.push(Part {
                id: lintel.id.clone(),
                opening_id: opening.id.clone(),
                start_mm,
                end_mm,
                length_mm,
                width_mm,
                height_mm,
                transverse_mm: mm(lintel.transverse)?.value(),
                bottom_mm,
                coupling: if let Field::Value(group) = lintel.coupling {
                    Some(group)
                } else {
                    None
                },
            });
        }
    }
    let wall_thickness = mm(wall.thickness)?;
    for (index, first) in parts.iter().enumerate() {
        for second in parts.iter().skip(index + 1) {
            validate_cross_section(
                wall_thickness,
                TransversePart {
                    offset: Mm::new(first.transverse_mm).ok_or(Error::InvalidMeasure)?,
                    width: Mm::new(first.width_mm).ok_or(Error::InvalidMeasure)?,
                },
                TransversePart {
                    offset: Mm::new(second.transverse_mm).ok_or(Error::InvalidMeasure)?,
                    width: Mm::new(second.width_mm).ok_or(Error::InvalidMeasure)?,
                },
            )
            .map_err(|error| match error {
                CrossSectionError::Overlap { amount } => Error::Overlap(amount.value()),
                CrossSectionError::OutsideWall { excess, .. } => Error::OutsideWall(excess.value()),
                CrossSectionError::InvalidInput => Error::InvalidMeasure,
            })?;
        }
    }
    Ok(Snapshot {
        selection: selection.clone(),
        center_mm: center.value(),
        width_mm: width.value(),
        legacy_position,
        parts,
        coupling_notes: if let Field::Value(notes) = &opening.lintel_coupling_notes {
            notes.clone()
        } else {
            Default::default()
        },
        rod_counts: if let Field::Value(counts) = &opening.lintel_rod_counts {
            counts.clone()
        } else {
            Default::default()
        },
    })
}
