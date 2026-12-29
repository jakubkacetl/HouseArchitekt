//! Čtecí adaptér pro segmenty trámů jediné varianty.
use architecture::rooms::Phase;
use serialization::v1::decode::WorkingProject;

pub fn beam_layout_json(
    project: &WorkingProject,
    floor_id: &str,
    before: bool,
) -> Result<String, String> {
    let phase = if before { Phase::Before } else { Phase::After };
    let beams = views::structure::beams(project, floor_id, phase)?;
    serde_json::to_string(&beams).map_err(|error| error.to_string())
}

pub fn chimney_scene_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let scene = views::structure::chimneys(project, floor_id)?;
    serde_json::to_string(&scene).map_err(|error| error.to_string())
}
