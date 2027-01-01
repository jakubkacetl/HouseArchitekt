use super::{ExtraFields, Field, Id, Point};
use serde::{Deserialize, Serialize};

/// Uložený jednotlivý nosník nebo soustava trámů ukotvená v místnosti.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Beam {
    pub id: Id,
    pub width: f64,
    pub height: f64,
    pub level: f64,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub a: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub b: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub room_anchor: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub angle: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub spacing: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub vertical_reference: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub phase: Field<String>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Lintel {
    pub id: Id,
    pub material: String,
    pub width: f64,
    pub height: f64,
    pub transverse: f64,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub bearing_start: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub bearing_end: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub position: Field<LintelPosition>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub bottom_offset: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub phase: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub profile: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub label_offset: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub label_hidden: Field<bool>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub coupling: Field<u32>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

/// Starší uložení překladu s nezávislou polohou podél zdi.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct LintelPosition {
    pub start: f64,
    pub length: f64,
    pub bottom: f64,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Chimney {
    pub id: Id,
    pub a: Point,
    pub b: Point,
    pub flues: u32,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub height: Field<f64>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
