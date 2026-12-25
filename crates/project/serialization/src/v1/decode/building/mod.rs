//! Rozměry stavebních prvků v milimetrech a jejich původní ID.

mod architecture;
mod exterior;
mod structure;

use super::{length, schema, DecodeError, Owner};
use primitives::Mm;

pub use crate::v1::validate::OpeningRole;
pub use architecture::{Dimension, Opening, OpeningPart, Pocket, RoomLabel, Stair, Wall};
pub use exterior::{Fence, Gate, Outdoor};
pub use structure::{Beam, CeilingGrid, Chimney, Layer, Lintel, LintelPosition};

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Point {
    pub x: Mm,
    pub y: Mm,
}

impl Point {
    pub(super) fn from_source(source: &schema::Point) -> Result<Self, DecodeError> {
        Ok(Self {
            x: length(Owner::PlanPoint, "x", source.x)?,
            y: length(Owner::PlanPoint, "y", source.y)?,
        })
    }
}
