//! Rozměry zařízení, tras a topných ploch v milimetrech.

mod heating;
mod routes;

use super::{
    building::Point, optional, optional_length, optional_list, schema, DecodeError, Owner,
};
use crate::v1::validate::{installation_shape, InstallationShape, ValidationError};
use primitives::Mm;
use schema::{Field, Id};

pub use heating::{Exclusion, HeatingArea};
pub use routes::{Route, RouteEnd, RouteLink, RouteRecord};

#[derive(Clone, Debug, PartialEq)]
pub struct Floor {
    pub id: Id,
    pub installations: Field<Vec<Installation>>,
}

impl Floor {
    pub(super) fn from_source(source: &schema::Floor) -> Result<Self, DecodeError> {
        Ok(Self {
            id: source.id.clone(),
            installations: optional_list(&source.installations, Installation::from_source)?,
        })
    }
}

/// Odpovídá instalaci na stejném místě ve zdrojovém seznamu.
#[derive(Clone, Debug, PartialEq)]
pub struct Installation {
    pub id: Id,
    pub geometry: Geometry,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Geometry {
    Device(Device),
    Route(Route),
    HeatingArea(HeatingArea),
}

impl Installation {
    fn from_source(source: &schema::Installation) -> Result<Self, DecodeError> {
        let geometry = match installation_shape(source) {
            Some(InstallationShape::HeatingArea) => {
                Geometry::HeatingArea(HeatingArea::from_source(source)?)
            }
            Some(InstallationShape::Route(owner)) => {
                Geometry::Route(Route::from_source(source, owner)?)
            }
            Some(InstallationShape::Device(owner)) => {
                Geometry::Device(Device::from_source(source, owner)?)
            }
            None => {
                return Err(DecodeError::Validation(ValidationError::InvalidField {
                    object: source.id.clone(),
                    field: "type",
                }));
            }
        };
        Ok(Self {
            id: source.id.clone(),
            geometry,
        })
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Device {
    pub point: Field<Point>,
    pub mount_height: Field<Mm>,
    pub angle_degrees: Field<f64>,
    pub fence_id: Field<Id>,
    pub socket_count: Field<u32>,
    pub radiator_length: Field<Mm>,
    pub radiator_depth: Field<Mm>,
    pub radiator_watts: Field<u32>,
}

impl Device {
    fn from_source(source: &schema::Installation, owner: Owner) -> Result<Self, DecodeError> {
        let (radiator_length, radiator_depth, radiator_watts) = if owner == Owner::Radiator {
            (
                optional_length(owner, "length", &source.length)?,
                optional_length(owner, "depth", &source.depth)?,
                source.watts.clone(),
            )
        } else {
            (Field::Missing, Field::Missing, Field::Missing)
        };
        Ok(Self {
            point: optional(&source.p, Point::from_source)?,
            mount_height: optional_length(owner, "mountHeight", &source.mount_height)?,
            angle_degrees: source.angle.clone(),
            fence_id: source.fence_id.clone(),
            socket_count: source.count.clone(),
            radiator_length,
            radiator_depth,
            radiator_watts,
        })
    }
}
