//! Jediná read-only JSON hranice výkazu a CSV pro potvrzený projekt.

use architecture::rooms::Phase;
use serialization::v1::decode::WorkingProject;

pub fn snapshot_json(project: &WorkingProject, phase: &str) -> Result<String, String> {
    let phase = match phase {
        "all" => Phase::All,
        "before" => Phase::Before,
        "after" => Phase::After,
        "existing" => Phase::Existing,
        "removed" => Phase::Removed,
        "new" => Phase::New,
        _ => return Err("Neznámý filtr fáze výkazu.".into()),
    };
    let summary = reports::quantities::summarize(project, phase);
    let csv = reports::csv::serialize(&summary)
        .map_err(|_| "Výkaz obsahuje neplatné množství.".to_owned())?;
    let csv = String::from_utf8(csv).map_err(|error| error.to_string())?;
    serde_json::to_string(&serde_json::json!({ "summary": summary, "csv": csv }))
        .map_err(|error| error.to_string())
}
