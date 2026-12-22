use crate::v1::{
    decode::{
        building::Point, length, list, optional, optional_length, optional_list, DecodeError,
    },
    fields::Owner,
    schema::{self, Field, Id},
};
use primitives::Mm;

#[derive(Clone, Debug, PartialEq)]
pub struct Route {
    pub points: Field<Vec<Point>>,
    pub point_heights: Field<Vec<Option<Mm>>>,
    pub mount_height: Field<Mm>,
    pub diameter: Field<Mm>,
    pub label_position: Field<Point>,
    pub start_link: Field<RouteLink>,
    pub end_link: Field<RouteLink>,
    pub drain_slope_percent: Field<f64>,
    pub drain_invert: Field<Mm>,
    pub record: Field<RouteRecord>,
}

impl Route {
    pub(super) fn from_source(
        source: &schema::Installation,
        owner: Owner,
    ) -> Result<Self, DecodeError> {
        let (mount_height, drain_slope_percent, drain_invert) = if owner == Owner::DrainRoute {
            (
                Field::Missing,
                source.slope.clone(),
                optional_length(owner, "invert", &source.invert)?,
            )
        } else {
            (
                optional_length(owner, "mountHeight", &source.mount_height)?,
                Field::Missing,
                Field::Missing,
            )
        };
        Ok(Self {
            points: optional_list(&source.points, Point::from_source)?,
            point_heights: optional(&source.point_heights, |values| {
                list(values, |height| {
                    height
                        .map(|value| length(owner, "pointHeights", value))
                        .transpose()
                })
            })?,
            mount_height,
            diameter: optional_length(owner, "size", &source.size)?,
            label_position: optional(&source.label_position, Point::from_source)?,
            start_link: optional(&source.start_link, |link| Ok(RouteLink::from_source(link)))?,
            end_link: optional(&source.end_link, |link| Ok(RouteLink::from_source(link)))?,
            drain_slope_percent,
            drain_invert,
            record: optional(&source.record, RouteRecord::from_source)?,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct RouteLink {
    pub id: Id,
    pub end: RouteEnd,
}

impl RouteLink {
    fn from_source(source: &schema::RouteLink) -> Self {
        let end = match source.end.as_str() {
            "start" => RouteEnd::Start,
            "end" => RouteEnd::End,
            _ => RouteEnd::Unknown(source.end.clone()),
        };
        Self {
            id: source.id.clone(),
            end,
        }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum RouteEnd {
    Start,
    End,
    Unknown(String),
}

#[derive(Clone, Debug, PartialEq)]
pub struct RouteRecord {
    pub corner_distance: Field<Mm>,
    pub floor_height: Field<Mm>,
}

impl RouteRecord {
    fn from_source(source: &schema::RouteRecord) -> Result<Self, DecodeError> {
        Ok(Self {
            corner_distance: optional_length(
                Owner::RouteRecord,
                "cornerDistance",
                &source.corner_distance,
            )?,
            floor_height: optional_length(Owner::RouteRecord, "floorHeight", &source.floor_height)?,
        })
    }
}
