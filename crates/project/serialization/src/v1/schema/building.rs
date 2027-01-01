use super::{ExtraFields, Field, Id, Lintel, Point};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Wall {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub thickness: f64,
    pub openings: Vec<Opening>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub height: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub material: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub phase: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub sdk_grid: Field<WallGrid>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct WallGrid {
    pub spacing: u32,
    pub jambs: String,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opening {
    pub id: Id,
    #[serde(rename = "type")]
    pub kind: String,
    pub offset: f64,
    pub width: f64,
    pub height: f64,
    pub sill: f64,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub phase: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub variant: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub swing: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub door_category: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub door_width: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub window_sill: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub pocket: Field<Pocket>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub lintels: Field<Vec<Lintel>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub lintel_coupling_notes: Field<BTreeMap<String, String>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub lintel_rod_counts: Field<BTreeMap<String, u32>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub lintel_label_offset: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub lintel_label_hidden: Field<bool>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pocket {
    pub system: String,
    pub side: String,
    pub clear_width: u32,
    pub clear_height: u32,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub wall_thickness: Field<u32>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Dimension {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub offset: f64,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub system: Field<String>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stair {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub width: f64,
    pub rises: u32,
    pub to_floor_id: Id,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct RoomLabel {
    pub id: Id,
    pub name: String,
    pub p: Point,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

/// Uložené rozměry staršího rastru i parametrů systému D112.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CeilingGrid {
    pub id: Id,
    pub room_anchor: Point,
    pub direction: String,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub mount: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub main: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub hanger: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub system: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub layers: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub mass: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub board: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub extra_mass: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub drop: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub reserve: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub substrate: Field<String>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
