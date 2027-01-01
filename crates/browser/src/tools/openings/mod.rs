//! Vazba formuláře na vybraný otvor; doménová pravidla vlastní architecture.
use architecture::openings::resize::{self, Change, Selection};
use serialization::v1::decode::WorkingProject;

pub fn selection(floor_id: &str, wall_id: &str, opening_id: &str) -> Selection {
    Selection {
        floor_id: floor_id.into(),
        wall_id: wall_id.into(),
        opening_id: opening_id.into(),
    }
}
pub fn change(field: &str, lintel_id: &str, value_mm: f64) -> Result<Change, String> {
    match field {
        "opening-width" => Ok(Change::OpeningWidthMm(value_mm)),
        "lintel-height" => Ok(Change::LintelHeightMm(lintel_id.into(), value_mm)),
        "lintel-width" => Ok(Change::LintelWidthMm(lintel_id.into(), value_mm)),
        _ => Err("Neznámý údaj formuláře.".into()),
    }
}
pub fn snapshot_json(project: &WorkingProject, selected: &Selection) -> Result<String, String> {
    let snapshot = resize::snapshot(project, selected).map_err(|error| error.to_string())?;
    serde_json::to_string(&snapshot).map_err(|error| error.to_string())
}
