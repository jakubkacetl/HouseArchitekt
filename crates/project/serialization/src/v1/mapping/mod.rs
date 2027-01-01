//! Mapování potvrzeného projektu pro použití editorem.

mod snapshot;

pub use snapshot::Snapshot;

use super::{
    decode::{self, DecodeError, WorkingProject},
    encode::{self, EncodeError},
    schema::Project,
};
use std::fmt;

#[derive(Debug)]
pub enum EditError<E> {
    Tool(E),
    Decode(DecodeError),
    Encode(EncodeError),
    UnstableSource,
}

impl<E: fmt::Display> fmt::Display for EditError<E> {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Tool(error) => error.fmt(formatter),
            Self::Decode(error) => error.fmt(formatter),
            Self::Encode(error) => error.fmt(formatter),
            Self::UnstableSource => write!(formatter, "Zápis JSON v1 by změnil data projektu."),
        }
    }
}

impl<E: std::error::Error + 'static> std::error::Error for EditError<E> {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Tool(error) => Some(error),
            Self::Decode(error) => Some(error),
            Self::Encode(error) => Some(error),
            Self::UnstableSource => None,
        }
    }
}

/// Aplikuje pravidla nástroje na kopii zdroje v jednotkách v1.
/// Výsledek bez změny vrací `None`. Změněný projekt musí být možné zapsat do v1.
pub fn edit<E>(
    project: &WorkingProject,
    change: impl FnOnce(&mut Project) -> Result<(), E>,
) -> Result<Option<WorkingProject>, EditError<E>> {
    let mut source = project.source().clone();
    change(&mut source).map_err(EditError::Tool)?;
    if source == *project.source() {
        return Ok(None);
    }
    let edited = decode::from_source(source, false).map_err(EditError::Decode)?;
    let json = encode::to_json(&edited).map_err(EditError::Encode)?;
    // Opravy starých souborů patří k importu. Potvrzená úprava musí přežít import beze změny.
    if decode::from_json(&json).map_err(EditError::Decode)? != edited {
        return Err(EditError::UnstableSource);
    }
    Ok(Some(edited))
}
