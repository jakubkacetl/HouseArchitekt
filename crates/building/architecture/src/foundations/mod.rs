//! Čisté odvození a základní uspořádání výšek základů.

use primitives::Mm;
use serialization::v1::{
    decode::Foundation,
    schema::{self, Field},
};
use std::fmt;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Error {
    InvalidLevel,
    InvalidOrder,
}

impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidLevel => {
                f.write_str("Hrany základů musí být v rozsahu −500 000 až +500 000 mm.")
            }
            Self::InvalidOrder => f.write_str("Horní hrana základů musí být výš než spodní."),
        }
    }
}

impl std::error::Error for Error {}

/// None odpovídá smazání klíče foundation; úprava zachovává neznámá pole.
pub fn apply(source: &mut schema::Project, bounds: Option<(f64, f64)>) -> Result<(), Error> {
    let Some((bottom_mm, top_mm)) = bounds else {
        source.foundation = Field::Missing;
        return Ok(());
    };
    if !bottom_mm.is_finite()
        || !top_mm.is_finite()
        || !(-500_000.0..=500_000.0).contains(&bottom_mm)
        || !(-500_000.0..=500_000.0).contains(&top_mm)
    {
        return Err(Error::InvalidLevel);
    }
    if top_mm <= bottom_mm {
        return Err(Error::InvalidOrder);
    }
    if let Field::Value(existing) = &mut source.foundation {
        existing.bottom = bottom_mm / 1000.0;
        existing.top = top_mm / 1000.0;
    } else {
        source.foundation = Field::Value(schema::Foundation {
            bottom: bottom_mm / 1000.0,
            top: top_mm / 1000.0,
            extra: Default::default(),
        });
    }
    Ok(())
}

pub fn ordered(bottom: Mm, top: Mm) -> bool {
    top.value() > bottom.value()
}

pub fn thickness(foundation: &Foundation) -> Option<Mm> {
    ordered(foundation.bottom, foundation.top)
        .then(|| Mm::new(foundation.top.value() - foundation.bottom.value()))
        .flatten()
}
