use super::Point;
use crate::v1::{
    decode::{length, list, optional_length, DecodeError},
    fields::Owner,
    schema::{self, Field, Id},
};
use primitives::Mm;

#[derive(Clone, Debug, PartialEq)]
pub struct Fence {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub thickness: Mm,
    pub height: Mm,
    pub gates: Vec<Gate>,
}

impl Fence {
    pub(in crate::v1::decode) fn from_source(source: &schema::Fence) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
            thickness: length(Owner::Fence, "thickness", source.thickness)?,
            height: length(Owner::Fence, "height", source.height)?,
            gates: list(&source.gates, Gate::from_source)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Gate {
    pub id: Id,
    pub offset: Mm,
    pub width: Mm,
    pub height: Mm,
}

impl Gate {
    fn from_source(source: &schema::Gate) -> Result<Self, DecodeError> {
        let owner = Owner::Gate;
        Ok(Self {
            id: source.id.clone(),
            offset: length(owner, "offset", source.offset)?,
            width: length(owner, "width", source.width)?,
            height: length(owner, "height", source.height)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Outdoor {
    pub id: Id,
    pub points: Vec<Point>,
    pub width: Field<Mm>,
}

impl Outdoor {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::Outdoor,
    ) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            points: list(&source.points, Point::from_source)?,
            width: optional_length(Owner::OutdoorPath, "width", &source.width)?,
        })
    }
}
