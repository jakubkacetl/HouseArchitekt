//! Výpočet rozsahu překladů a ověření jejich polohy napříč zdí.

mod collision;
pub mod coupling;
mod span;

pub use collision::{validate_cross_section, CrossSectionError, PartIndex, TransversePart};
pub use span::{lintel_span, LintelPart, LintelPartSpan, LintelSpan, SpanError};
