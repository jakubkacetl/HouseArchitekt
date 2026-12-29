//! Výstup skupin překladů nad potvrzeným nebo navrženým projektem.
use serialization::v1::decode::WorkingProject;

pub fn coupling_json(
    project: &WorkingProject,
    floor_id: &str,
    wall_id: &str,
    opening_id: &str,
) -> Result<String, String> {
    let layout = views::lintels::coupling(project, floor_id, wall_id, opening_id)?;
    serde_json::to_string(&layout).map_err(|error| error.to_string())
}
