//! Zápis pracovní kopie projektu jako JSON v1.

use super::{
    decode::{ValidationError, WorkingProject},
    validate,
};
use std::{error::Error, fmt};

#[derive(Debug)]
pub enum EncodeError {
    Json(serde_json::Error),
    Validation(ValidationError),
}

impl fmt::Display for EncodeError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Json(error) => write!(formatter, "Projekt nelze zapsat: {error}"),
            Self::Validation(error) => error.fmt(formatter),
        }
    }
}

impl Error for EncodeError {
    fn source(&self) -> Option<&(dyn Error + 'static)> {
        match self {
            Self::Json(error) => Some(error),
            Self::Validation(error) => Some(error),
        }
    }
}

/// Zapíše zachovaný zdroj v jednotkách v1 včetně příloh a neznámých polí.
/// Výstup podléhá stejnému omezení velikosti jako vstup dekodéru.
pub fn to_json(project: &WorkingProject) -> Result<String, EncodeError> {
    let source = project.source();
    validate::project(source).map_err(EncodeError::Validation)?;
    let json = serde_json::to_string(source).map_err(EncodeError::Json)?;
    validate::file_size(json.len()).map_err(EncodeError::Validation)?;
    Ok(json)
}
