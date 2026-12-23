//! Převod potvrzené revize nebo gesta na stejnou odpověď půdorysu.
use architecture::openings::resize::Selection;
use serialization::v1::decode::WorkingProject;

pub fn scene_json(project: &WorkingProject, selected: &Selection) -> Result<String, String> {
    let scene = views::openings::scene(project, selected).map_err(|error| error.to_string())?;
    serde_json::to_string(&scene).map_err(|error| error.to_string())
}

/// Dvojice 3D geometrie a řezu pochází z jediné revize projektu.
pub fn local_scene_json(project: &WorkingProject, selected: &Selection) -> Result<String, String> {
    let scene = views::openings::local_scene(project, selected)
        .map_err(|error| error.to_string())?;
    serde_json::to_string(&scene).map_err(|error| error.to_string())
}
