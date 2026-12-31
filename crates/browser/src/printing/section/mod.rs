//! Čtecí webové rozhraní pro samostatný řez z aktivního Editoru.
use serialization::v1::decode::WorkingProject;

pub fn scene_json(project: &WorkingProject, options_json: &str) -> Result<String, String> {
    let request: printing::section::Request =
        serde_json::from_str(options_json).map_err(|error| error.to_string())?;
    let drawing = printing::section::assemble(project, &request)?;
    serde_json::to_string(&drawing).map_err(|error| error.to_string())
}
