//! Čtecí JSON adaptér vrstev stejné potvrzené či náhledové revize Editoru.
use serialization::v1::decode::WorkingProject;

pub fn scene_json(
    project: &WorkingProject,
    floor_id: &str,
    options_json: &str,
) -> Result<String, String> {
    let options: views::layers::Request =
        serde_json::from_str(options_json).map_err(|e| e.to_string())?;
    serde_json::to_string(&views::layers::scene(project, floor_id, &options)?)
        .map_err(|e| e.to_string())
}
