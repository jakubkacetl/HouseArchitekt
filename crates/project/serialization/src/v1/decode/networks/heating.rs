use crate::v1::{
    decode::{building::Point, optional, optional_length, optional_list, DecodeError},
    fields::Owner,
    schema::{self, Field, Id},
};
use primitives::Mm;

#[derive(Clone, Debug, PartialEq)]
pub struct HeatingArea {
    pub a: Field<Point>,
    pub b: Field<Point>,
    pub room_anchor: Field<Point>,
    pub exclusions: Field<Vec<Exclusion>>,
    pub mount_height: Field<Mm>,
    pub diameter: Field<Mm>,
    pub spacing: Field<Mm>,
    pub limit: Field<Mm>,
    pub leads: Field<Mm>,
    pub direction: Field<String>,
    pub manifold_id: Field<Id>,
}

impl HeatingArea {
    pub(super) fn from_source(source: &schema::Installation) -> Result<Self, DecodeError> {
        let owner = Owner::HeatingArea;
        Ok(Self {
            a: optional(&source.a, Point::from_source)?,
            b: optional(&source.b, Point::from_source)?,
            room_anchor: optional(&source.room_anchor, Point::from_source)?,
            exclusions: optional_list(&source.exclusions, Exclusion::from_source)?,
            mount_height: optional_length(owner, "mountHeight", &source.mount_height)?,
            diameter: optional_length(owner, "size", &source.size)?,
            spacing: optional_length(owner, "spacing", &source.spacing)?,
            limit: optional_length(owner, "limit", &source.limit)?,
            leads: optional_length(owner, "leads", &source.leads)?,
            direction: source.direction.clone(),
            manifold_id: source.manifold_id.clone(),
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Exclusion {
    pub a: Point,
    pub b: Point,
}

impl Exclusion {
    fn from_source(source: &schema::Exclusion) -> Result<Self, DecodeError> {
        Ok(Self {
            a: Point::from_source(&source.a)?,
            b: Point::from_source(&source.b)?,
        })
    }
}
