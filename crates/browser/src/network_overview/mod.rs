//! Společný čtecí snímek značek, okruhů, soupisu a CSV z potvrzené revize.
use architecture::rooms::Phase;
use serialization::v1::decode::WorkingProject;

pub fn snapshot_json(
    project: &WorkingProject,
    phase: &str,
    systems: &str,
) -> Result<String, String> {
    let phase = match phase {
        "all" => Phase::All,
        "before" => Phase::Before,
        "after" => Phase::After,
        "existing" => Phase::Existing,
        "removed" => Phase::Removed,
        "new" => Phase::New,
        _ => return Err("Neznámý filtr fáze přehledu sítí.".into()),
    };
    let systems: Vec<String> = serde_json::from_str(systems).map_err(|error| error.to_string())?;
    if systems.iter().any(|system| {
        !matches!(
            system.as_str(),
            "electricity" | "water" | "drain" | "gas" | "radiator" | "underfloor"
        )
    }) {
        return Err("Neznámý filtr profese.".into());
    }
    let summary = reports::quantities::summarize_filtered(project, phase, &systems);
    let legend = reports::legend::derive(project, phase, &summary);
    let csv = reports::csv::serialize(&summary)
        .map_err(|_| "Výkaz obsahuje neplatné množství.".to_owned())?;
    let csv = String::from_utf8(csv).map_err(|error| error.to_string())?;
    serde_json::to_string(&serde_json::json!({"summary": summary, "legend": legend, "csv": csv}))
        .map_err(|error| error.to_string())
}
