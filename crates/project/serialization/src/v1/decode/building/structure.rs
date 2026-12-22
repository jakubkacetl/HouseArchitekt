use super::Point;
use crate::v1::{
    decode::{length, optional, optional_length, DecodeError},
    fields::Owner,
    schema::{self, Field, Id},
};
use primitives::Mm;

#[derive(Clone, Debug, PartialEq)]
pub struct Layer {
    pub name: String,
    pub thickness: Mm,
}

impl Layer {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::Layer,
        owner: Owner,
    ) -> Result<Self, DecodeError> {
        Ok(Self {
            name: source.name.clone(),
            thickness: length(owner, "mm", source.mm)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Lintel {
    pub id: Id,
    pub width: Mm,
    pub height: Mm,
    pub transverse: Mm,
    pub bearing_start: Field<Mm>,
    pub bearing_end: Field<Mm>,
    pub position: Field<LintelPosition>,
    pub bottom_offset: Field<Mm>,
    pub label_offset: Field<Point>,
}

impl Lintel {
    pub(super) fn from_source(source: &schema::Lintel) -> Result<Self, DecodeError> {
        let owner = Owner::Lintel;
        Ok(Self {
            id: source.id.clone(),
            width: length(owner, "width", source.width)?,
            height: length(owner, "height", source.height)?,
            transverse: length(owner, "transverse", source.transverse)?,
            bearing_start: optional_length(owner, "bearingStart", &source.bearing_start)?,
            bearing_end: optional_length(owner, "bearingEnd", &source.bearing_end)?,
            position: optional(&source.position, LintelPosition::from_source)?,
            bottom_offset: optional_length(owner, "bottomOffset", &source.bottom_offset)?,
            label_offset: optional(&source.label_offset, Point::from_source)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct LintelPosition {
    pub start: Mm,
    pub length: Mm,
    pub bottom: Mm,
}

impl LintelPosition {
    fn from_source(source: &schema::LintelPosition) -> Result<Self, DecodeError> {
        let owner = Owner::LintelPosition;
        Ok(Self {
            start: length(owner, "start", source.start)?,
            length: length(owner, "length", source.length)?,
            bottom: length(owner, "bottom", source.bottom)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Beam {
    pub id: Id,
    pub a: Field<Point>,
    pub b: Field<Point>,
    pub room_anchor: Field<Point>,
    pub width: Mm,
    pub height: Mm,
    pub level: Mm,
    pub spacing: Field<Mm>,
}

impl Beam {
    pub(in crate::v1::decode) fn from_source(source: &schema::Beam) -> Result<Self, DecodeError> {
        let owner = Owner::Beam;
        Ok(Self {
            id: source.id.clone(),
            a: optional(&source.a, Point::from_source)?,
            b: optional(&source.b, Point::from_source)?,
            room_anchor: optional(&source.room_anchor, Point::from_source)?,
            width: length(owner, "width", source.width)?,
            height: length(owner, "height", source.height)?,
            level: length(owner, "level", source.level)?,
            spacing: optional_length(owner, "spacing", &source.spacing)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct CeilingGrid {
    pub id: Id,
    pub room_anchor: Point,
    pub mount: Field<Mm>,
    pub main: Field<Mm>,
    pub hanger: Field<Mm>,
    pub drop: Field<Mm>,
}

impl CeilingGrid {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::CeilingGrid,
    ) -> Result<Self, DecodeError> {
        let owner = Owner::CeilingGrid;
        Ok(Self {
            id: source.id.clone(),
            room_anchor: Point::from_source(&source.room_anchor)?,
            mount: optional_length(owner, "mount", &source.mount)?,
            main: optional_length(owner, "main", &source.main)?,
            hanger: optional_length(owner, "hanger", &source.hanger)?,
            drop: optional_length(Owner::CeilingDesign, "drop", &source.drop)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Chimney {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub height: Field<Mm>,
}

impl Chimney {
    pub(in crate::v1::decode) fn from_source(
        source: &schema::Chimney,
    ) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
            height: optional_length(Owner::Chimney, "height", &source.height)?,
        })
    }
}
