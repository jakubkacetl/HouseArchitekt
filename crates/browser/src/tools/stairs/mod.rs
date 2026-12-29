//! JSON adaptér schodišť bez paralelního projektového stavu.
use serialization::v1::decode::WorkingProject;

pub fn layout_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let layout = views::stairs::layout(project, floor_id)?;
    serde_json::to_string(&layout).map_err(|error| error.to_string())
}
