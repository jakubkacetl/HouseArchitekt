use super::{Lintel, Point};
use crate::v1::{
    decode::{length, list, optional, optional_length, optional_list, DecodeError},
    fields::Owner,
    schema::{self, Field, Id},
};
use primitives::Mm;

#[derive(Clone, Debug, PartialEq)]
pub struct Wall {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub thickness: Mm,
    pub height: Field<Mm>,
    pub sdk_grid_spacing: Field<Mm>,
    pub openings: Vec<Opening>,
}

impl Wall {
    pub(in crate::v1::decode) fn from_source(source: &schema::Wall) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
            thickness: length(Owner::Wall, "thickness", source.thickness)?,
            height: optional_length(Owner::Wall, "height", &source.height)?,
            sdk_grid_spacing: optional(&source.sdk_grid, |grid| {
                length(Owner::WallGrid, "spacing", grid.spacing)
            })?,
            openings: list(&source.openings, Opening::from_source)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Opening {
    pub id: Id,
    pub offset: Mm,
    pub width: Mm,
    pub height: Mm,
    pub sill: Mm,
    pub door_width: Field<Mm>,
    pub window_sill: Field<Mm>,
    pub pocket: Field<Pocket>,
    pub lintels: Field<Vec<Lintel>>,
    pub lintel_label_offset: Field<Point>,
}

impl Opening {
    fn from_source(source: &schema::Opening) -> Result<Self, DecodeError> {
        let owner = Owner::Opening;
        Ok(Self {
            id: source.id.clone(),
            offset: length(owner, "offset", source.offset)?,
            width: length(owner, "width", source.width)?,
            height: length(owner, "height", source.height)?,
            sill: length(owner, "sill", source.sill)?,
            door_width: optional_length(owner, "doorWidth", &source.door_width)?,
            window_sill: optional_length(owner, "windowSill", &source.window_sill)?,
            pocket: optional(&source.pocket, Pocket::from_source)?,
            lintels: optional_list(&source.lintels, Lintel::from_source)?,
            lintel_label_offset: optional(&source.lintel_label_offset, Point::from_source)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Pocket {
    pub clear_width: Mm,
    pub clear_height: Mm,
    pub wall_thickness: Field<Mm>,
}

impl Pocket {
    fn from_source(source: &schema::Pocket) -> Result<Self, DecodeError> {
        let owner = Owner::Pocket;
        Ok(Self {
            clear_width: length(owner, "clearWidth", source.clear_width)?,
            clear_height: length(owner, "clearHeight", source.clear_height)?,
            wall_thickness: optional_length(owner, "wallThickness", &source.wall_thickness)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Dimension {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub offset: Mm,
}

impl Dimension {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::Dimension,
    ) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
            offset: length(Owner::Dimension, "offset", source.offset)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Stair {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub width: Mm,
    pub rises: u32,
    pub to_floor_id: Id,
}

impl Stair {
    pub(in crate::v1::decode) fn from_source(source: &schema::Stair) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
            width: length(Owner::Stair, "width", source.width)?,
            rises: source.rises,
            to_floor_id: source.to_floor_id.clone(),
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct RoomLabel {
    pub id: Id,
    pub p: Point,
}

impl RoomLabel {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::RoomLabel,
    ) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            p: Point::from_source(&source.p)?,
        })
    }
}
