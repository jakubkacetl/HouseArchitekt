//! Kontrola uložené struktury v1 před převodem jednotek.

mod building;
mod exterior;
mod networks;
mod structure;

use super::schema::{self, Field};
use std::{
    collections::{HashMap, HashSet},
    error::Error,
    fmt,
};

pub use building::OpeningRole;
pub(super) use building::{opening_parts, PartsFor};
pub(super) use networks::{installation_shape, InstallationShape};
pub use networks::{LinkEnd, UnresolvedLinkReason, Warning};
pub(super) use structure::{
    linked_lintel_span, lintel_bottom_fits, lintel_span_fits, valid_lintel_bottom_offset,
    TOLERANCE as LINTEL_POSITION_TOLERANCE,
};

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum ValidationError {
    InvalidId {
        kind: &'static str,
        id: String,
    },
    DuplicateId(String),
    InvalidField {
        object: String,
        field: &'static str,
    },
    Size {
        object: String,
        field: &'static str,
        actual: usize,
        min: usize,
        max: usize,
    },
}

impl fmt::Display for ValidationError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidId { kind, id } => write!(formatter, "Neplatné ID {id:?} objektu {kind}."),
            Self::DuplicateId(id) => write!(formatter, "Duplicitní ID {id:?}."),
            Self::InvalidField { object, field } => {
                write!(formatter, "Neplatné pole {field} objektu {object:?}.")
            }
            Self::Size {
                object,
                field,
                actual,
                min,
                max,
            } => write!(
                formatter,
                "Velikost pole {field} objektu {object:?} je {actual}, povoleno je {min} až {max}."
            ),
        }
    }
}

impl Error for ValidationError {}

pub(super) fn file_size(bytes: usize) -> Result<(), ValidationError> {
    Object("projekt").size("soubor", bytes, 0, 80_000_000)
}

pub(super) fn project(source: &schema::Project) -> Result<Vec<Warning>, ValidationError> {
    let root = Object("projekt");
    root.check("name", name(&source.name))?;
    root.size("floors", source.floors.len(), 1, 50)?;
    if let Some(foundation) = root.defined("foundation", &source.foundation)? {
        root.check(
            "foundation",
            finite(foundation.bottom, -500.0, 500.0)
                && finite(foundation.top, -500.0, 500.0)
                && foundation.top > foundation.bottom,
        )?;
    }
    if let Some(colors) = root.defined("circuitColors", &source.circuit_colors)? {
        root.check(
            "circuitColors",
            colors.iter().all(|(key, color)| {
                valid_id(key)
                    && *key == trim(key).to_lowercase()
                    && matches!(
                        color.as_str(),
                        "#b52a3a"
                            | "#a44d11"
                            | "#806200"
                            | "#377526"
                            | "#007978"
                            | "#1466ae"
                            | "#4d53b0"
                            | "#893c91"
                            | "#ad326b"
                            | "#79503b"
                            | "#4b5b68"
                    )
            }),
        )?;
    }

    let mut ids = Ids::default();
    for floor in &source.floors {
        ids.add("floor", &floor.id)?;
    }
    let levels: HashMap<_, _> = source
        .floors
        .iter()
        .map(|floor| (floor.id.as_str(), floor.z))
        .collect();
    for floor in &source.floors {
        let object = Object(&floor.id);
        object.check("name", name(&floor.name))?;
        object.check("z", finite(floor.z, -500.0, 500.0))?;
        object.check("height", finite(floor.height, 0.2, 30.0))?;
        building::floor(floor, &levels, &mut ids)?;
        structure::floor(floor, &mut ids)?;
        exterior::floor(floor, &mut ids)?;
        for installation in object.items("installations", &floor.installations, 500)? {
            ids.add("installation", &installation.id)?;
            networks::installation(installation, floor)?;
        }
        if let Some(underlay) = object.defined("underlay", &floor.underlay)? {
            object.check(
                "underlay",
                embedded_image(&underlay.image)
                    && point(&underlay.origin)
                    && finite(underlay.ratio, 0.000001, 100.0)
                    && finite(underlay.opacity, 0.05, 1.0),
            )?;
        }
    }
    Ok(networks::warnings(&source.floors))
}

#[derive(Default)]
struct Ids<'a>(HashSet<&'a str>);

impl<'a> Ids<'a> {
    fn add(&mut self, kind: &'static str, id: &'a str) -> Result<(), ValidationError> {
        if !valid_id(id) {
            return Err(ValidationError::InvalidId {
                kind,
                id: id.into(),
            });
        }
        if !self.0.insert(id) {
            return Err(ValidationError::DuplicateId(id.into()));
        }
        Ok(())
    }
}

#[derive(Clone, Copy)]
struct Object<'a>(&'a str);

impl Object<'_> {
    fn invalid(self, field: &'static str) -> ValidationError {
        ValidationError::InvalidField {
            object: self.0.into(),
            field,
        }
    }

    fn check(self, field: &'static str, valid: bool) -> Result<(), ValidationError> {
        if valid {
            Ok(())
        } else {
            Err(self.invalid(field))
        }
    }

    fn size(
        self,
        field: &'static str,
        actual: usize,
        min: usize,
        max: usize,
    ) -> Result<(), ValidationError> {
        if (min..=max).contains(&actual) {
            Ok(())
        } else {
            Err(ValidationError::Size {
                object: self.0.into(),
                field,
                actual,
                min,
                max,
            })
        }
    }

    fn items<'a, T>(
        self,
        field: &'static str,
        source: &'a Field<Vec<T>>,
        max: usize,
    ) -> Result<&'a [T], ValidationError> {
        let items = self.defined(field, source)?.map_or(&[][..], Vec::as_slice);
        self.size(field, items.len(), 0, max)?;
        Ok(items)
    }

    fn defined<'a, T>(
        self,
        field: &'static str,
        source: &'a Field<T>,
    ) -> Result<Option<&'a T>, ValidationError> {
        match source {
            Field::Missing => Ok(None),
            Field::Null => Err(self.invalid(field)),
            Field::Value(value) => Ok(Some(value)),
        }
    }

    fn required<'a, T>(
        self,
        field: &'static str,
        source: &'a Field<T>,
    ) -> Result<&'a T, ValidationError> {
        value(source).ok_or_else(|| self.invalid(field))
    }
}

fn value<T>(source: &Field<T>) -> Option<&T> {
    match source {
        Field::Value(value) => Some(value),
        Field::Null | Field::Missing => None,
    }
}

fn trim(value: &str) -> &str {
    value.trim_matches(|character| {
        matches!(character, '\u{0009}'..='\u{000D}' | '\u{0020}' | '\u{00A0}' | '\u{1680}' |
            '\u{2000}'..='\u{200A}' | '\u{2028}' | '\u{2029}' | '\u{202F}' | '\u{205F}' |
            '\u{3000}' | '\u{FEFF}')
    })
}

fn text_len(value: &str) -> usize {
    value.encode_utf16().count()
}

fn name(value: &str) -> bool {
    !trim(value).is_empty() && text_len(value) <= 80
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && text_len(id) <= 80
}

fn finite(value: f64, min: f64, max: f64) -> bool {
    (min..=max).contains(&value)
}

fn phase(field: &Field<String>) -> bool {
    matches!(field, Field::Missing)
        || value(field)
            .is_some_and(|phase| matches!(phase.as_str(), "existing" | "removed" | "new"))
}

fn point(point: &schema::Point) -> bool {
    finite(point.x, -1000.0, 1000.0) && finite(point.y, -1000.0, 1000.0)
}

pub(super) fn distance(a: &schema::Point, b: &schema::Point) -> f64 {
    (b.x - a.x).hypot(b.y - a.y)
}

fn embedded_image(image: &str) -> bool {
    if image.len() > 2_000_000 {
        return false;
    }
    let Some((header, payload)) = image.split_once(',') else {
        return false;
    };
    let payload = payload.trim_end_matches('=');
    [
        "data:image/jpeg;base64",
        "data:image/png;base64",
        "data:image/webp;base64",
    ]
    .iter()
    .any(|expected| header.eq_ignore_ascii_case(expected))
        && !payload.is_empty()
        && payload
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'+' | b'/'))
}
