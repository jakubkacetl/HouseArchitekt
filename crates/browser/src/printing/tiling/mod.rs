//! Jednorázový čtecí export vybraného listu z potvrzené revize Editoru.
use serde::Deserialize;
use serialization::v1::decode::WorkingProject;
use std::{
    hash::{Hash, Hasher},
    num::NonZeroU32,
    sync::atomic::{AtomicU64, Ordering},
};
use views::layers;

static SNAPSHOT_TOKEN: AtomicU64 = AtomicU64::new(1);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    scale_denominator: NonZeroU32,
    #[serde(flatten)]
    layers: layers::Request,
    #[serde(default)]
    section: Option<serde_json::Value>,
}

/// Jeden návratový JSON obsahuje původní list T35, rozvrh a všechny díly.
/// `sheet_index` je index základního listu T32 v pořadí exportu, od nuly.
pub fn pages_json(
    project: &WorkingProject,
    options_json: &str,
    sheet_index: usize,
) -> Result<String, String> {
    let request: Request = serde_json::from_str(options_json).map_err(|e| e.to_string())?;
    if request.section.is_some() {
        return Err("Řez se exportuje samostatně, bez dělení T36a.".into());
    }
    let sheet = printing::sheets::assemble(project, &request.layers, request.scale_denominator)?
        .into_iter()
        .nth(sheet_index)
        .ok_or("Vybraný list neexistuje.")?;
    let source_id = format!("{}:{:?}", sheet.floor_id, sheet.kind);
    let mut page = printing::pdf::sheet(sheet, request.scale_denominator)?;
    // T35 volí nejmenší vhodný papír. Pro dělení polož menší list na A2
    // při stejných papírových souřadnicích; větší list zůstane odmítnut.
    if page.width_mm < 594.0 {
        page.width_mm = 594.0;
        page.height_mm = 420.0;
        page.format = "A2";
    }
    let mut fingerprint = std::collections::hash_map::DefaultHasher::new();
    serde_json::to_string(project.source())
        .map_err(|e| e.to_string())?
        .hash(&mut fingerprint);
    let snapshot = SNAPSHOT_TOKEN.fetch_add(1, Ordering::Relaxed);
    let source_revision = format!("editor-snapshot-{snapshot}-{:016x}", fingerprint.finish());
    let tiled = printing::pdf::compose_a2_on_a4(page, &source_id, &source_revision)?;
    serde_json::to_string(&tiled).map_err(|e| e.to_string())
}
