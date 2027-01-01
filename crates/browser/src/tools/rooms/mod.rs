//! Vstupní adaptér čtení místností nad jedinou revizí Editoru.
use architecture::rooms::Phase;
use serialization::v1::decode::WorkingProject;

pub fn layout_json(
    project: &WorkingProject,
    floor_id: &str,
    before: bool,
) -> Result<String, String> {
    let phase = if before { Phase::Before } else { Phase::After };
    let layout = views::rooms::layout(project, floor_id, phase)?;
    serde_json::to_string(&layout).map_err(|error| error.to_string())
}
