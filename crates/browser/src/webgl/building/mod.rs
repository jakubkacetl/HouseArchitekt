//! Trojúhelníky T31a z jediné revize, použitelné i pro projekční náhradní pohled.
use serialization::v1::decode::WorkingProject;

pub fn scene_json(project: &WorkingProject, options_json: &str) -> Result<String, String> {
    let options: views::scene::building::Request =
        serde_json::from_str(options_json).map_err(|error| error.to_string())?;
    serde_json::to_string(&views::scene::building::scene(project, &options)?)
        .map_err(|error| error.to_string())
}
