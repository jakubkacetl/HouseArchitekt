use super::{
    Beam, CeilingGrid, Chimney, Dimension, ExtraFields, Fence, Field, Id, Installation, Outdoor,
    Point, RoomLabel, Stair, Wall,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub version: u32,
    pub name: String,
    pub floors: Vec<Floor>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub active: Field<Id>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub foundation: Field<Foundation>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub circuit_colors: Field<BTreeMap<String, String>>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Floor {
    pub id: Id,
    pub name: String,
    pub z: f64,
    pub height: f64,
    pub walls: Vec<Wall>,
    pub dimensions: Vec<Dimension>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub ceiling: Field<Vec<Layer>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub floor_base: Field<Vec<Layer>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub stairs: Field<Vec<Stair>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub room_labels: Field<Vec<RoomLabel>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub underlay: Field<Underlay>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub beams: Field<Vec<Beam>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub ceiling_grids: Field<Vec<CeilingGrid>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub chimneys: Field<Vec<Chimney>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub fences: Field<Vec<Fence>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub outdoor: Field<Vec<Outdoor>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub installations: Field<Vec<Installation>>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Foundation {
    pub bottom: f64,
    pub top: f64,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Layer {
    pub name: String,
    pub mm: u32,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Underlay {
    pub image: String,
    pub origin: Point,
    pub ratio: f64,
    pub opacity: f64,
    pub locked: bool,
    pub visible: bool,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
