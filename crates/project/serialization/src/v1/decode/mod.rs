//! Načtení projektu v1 do pracovní kopie v paměti.

pub mod assets;
pub mod building;
pub mod networks;
mod project;

use super::{
    fields::{unit, Owner, Unit},
    legacy, schema, validate,
};
use primitives::Mm;
use serde::Deserialize;
use std::{error::Error, fmt};

pub use project::{Building, Floor, Foundation, WorkingProject};
pub use validate::{LinkEnd, UnresolvedLinkReason, ValidationError, Warning};

#[derive(Debug)]
pub enum DecodeError {
    Json(serde_json::Error),
    UnsupportedVersion(u32),
    Validation(ValidationError),
    MissingLengthUnit {
        owner: Owner,
        field: &'static str,
    },
    InvalidLength {
        owner: Owner,
        field: &'static str,
        value: f64,
    },
}

impl fmt::Display for DecodeError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Json(error) => write!(formatter, "Projekt nelze přečíst: {error}"),
            Self::UnsupportedVersion(version) => {
                write!(formatter, "Verze projektu {version} není podporována.")
            }
            Self::Validation(error) => error.fmt(formatter),
            Self::MissingLengthUnit { owner, field } => {
                write!(formatter, "Chybí jednotka délky pro {owner:?}.{field}.")
            }
            Self::InvalidLength {
                owner,
                field,
                value,
            } => {
                write!(
                    formatter,
                    "Délka {owner:?}.{field} ({value}) je mimo rozsah."
                )
            }
        }
    }
}

impl Error for DecodeError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            Self::Json(error) => Some(error),
            Self::Validation(error) => Some(error),
            _ => None,
        }
    }
}

impl From<serde_json::Error> for DecodeError {
    fn from(error: serde_json::Error) -> Self {
        Self::Json(error)
    }
}

/// Ověří verzi obálky a vytvoří samostatnou pracovní kopii projektu.
pub fn from_json(json: &str) -> Result<WorkingProject, DecodeError> {
    validate::file_size(json.len()).map_err(DecodeError::Validation)?;
    let envelope: Envelope = serde_json::from_str(json)?;
    if envelope.version != 1 {
        return Err(DecodeError::UnsupportedVersion(envelope.version));
    }

    from_source(serde_json::from_str::<schema::Project>(json)?, true)
}

pub(super) fn from_source(
    mut source: schema::Project,
    normalize_legacy: bool,
) -> Result<WorkingProject, DecodeError> {
    if source.version != 1 {
        return Err(DecodeError::UnsupportedVersion(source.version));
    }
    let warnings = validate::project(&source).map_err(DecodeError::Validation)?;
    if normalize_legacy {
        legacy::normalize(&mut source);
    }
    WorkingProject::from_source(source, warnings)
}

#[derive(Deserialize)]
struct Envelope {
    version: u32,
}

fn length(owner: Owner, field: &'static str, value: impl Into<f64>) -> Result<Mm, DecodeError> {
    let value = value.into();
    let Some(unit @ (Unit::Meters | Unit::Millimeters)) = unit(owner, field) else {
        return Err(DecodeError::MissingLengthUnit { owner, field });
    };
    unit.read_length(value).ok_or(DecodeError::InvalidLength {
        owner,
        field,
        value,
    })
}

fn optional_length<T: Copy + Into<f64>>(
    owner: Owner,
    field: &'static str,
    source: &schema::Field<T>,
) -> Result<schema::Field<Mm>, DecodeError> {
    optional(source, |value| length(owner, field, *value))
}

fn optional<T, U>(
    source: &schema::Field<T>,
    decode: impl FnOnce(&T) -> Result<U, DecodeError>,
) -> Result<schema::Field<U>, DecodeError> {
    match source {
        schema::Field::Missing => Ok(schema::Field::Missing),
        schema::Field::Null => Ok(schema::Field::Null),
        schema::Field::Value(value) => decode(value).map(schema::Field::Value),
    }
}

fn list<T, U>(
    source: &[T],
    decode: impl FnMut(&T) -> Result<U, DecodeError>,
) -> Result<Vec<U>, DecodeError> {
    source.iter().map(decode).collect()
}

fn optional_list<T, U>(
    source: &schema::Field<Vec<T>>,
    decode: impl FnMut(&T) -> Result<U, DecodeError>,
) -> Result<schema::Field<Vec<U>>, DecodeError> {
    optional(source, |items| list(items, decode))
}
