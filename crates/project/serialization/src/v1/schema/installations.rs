use super::{ExtraFields, Field, Id, Point};
use serde::{Deserialize, Serialize};

/// Bodové zařízení, trasa nebo plocha topení sdílí v JSON jediný typ záznamu.
/// Použitelná pole určuje kombinace `system` a `type`.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Installation {
    pub id: Id,
    pub system: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub name: String,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub phase: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub mount_height: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub size: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub circuit: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub mount: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub p: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub angle: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub count: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub fence_id: Field<Id>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub length: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub depth: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub watts: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub points: Field<Vec<Point>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub point_heights: Field<Vec<Option<f64>>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub start_link: Field<RouteLink>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub end_link: Field<RouteLink>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub slope: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub invert: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub material_type: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub label_position: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub record: Field<RouteRecord>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub a: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub b: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub room_anchor: Field<Point>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub exclusions: Field<Vec<Exclusion>>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub spacing: Field<u32>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub limit: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub leads: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub direction: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub manifold_id: Field<Id>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct RouteLink {
    pub id: Id,
    pub end: String,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

/// Údaje o skutečném provedení trasy, včetně původní vložené fotografie.
#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RouteRecord {
    pub note: String,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub photo: Field<String>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub corner_distance: Field<f64>,
    #[serde(default, skip_serializing_if = "Field::is_missing")]
    pub floor_height: Field<f64>,
    #[serde(flatten)]
    pub extra: ExtraFields,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct Exclusion {
    pub a: Point,
    pub b: Point,
    #[serde(flatten)]
    pub extra: ExtraFields,
}
