use super::{ExtraFields, Field, Id, Point};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Fence {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub thickness: f64,
    pub height: f64,
    pub gates: Vec<Gate>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Gate {
    pub id: Id,
    #[serde(rename = "type")]
    pub kind: String,
    pub offset: f64,
    pub width: f64,
    pub height: f64,
    pub outward: bool,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Outdoor {
    pub id: Id,
    pub kind: String,
    pub points: Vec<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub width: Field<f64>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
