//! PDF podklady z jedné potvrzené revize Editoru.
use serde::Deserialize;
use serialization::v1::decode::WorkingProject;
use std::num::NonZeroU32;
use views::{layers, section};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Request {
    scale_denominator: NonZeroU32,
    #[serde(flatten)]
    layers: layers::Request,
    #[serde(default)]
    section: Option<section::Request>,
}

pub fn pages_json(project: &WorkingProject, options_json: &str) -> Result<String, String> {
    let request: Request = serde_json::from_str(options_json).map_err(|e| e.to_string())?;
    let pages = if let Some(section) = request.section {
        let drawing = printing::section::assemble(
            project,
            &printing::section::Request {
                section,
                scale_denominator: request.scale_denominator,
            },
        )?;
        vec![printing::pdf::section(drawing, request.scale_denominator)?]
    } else {
        printing::sheets::assemble(project, &request.layers, request.scale_denominator)?
            .into_iter()
            .map(|sheet| printing::pdf::sheet(sheet, request.scale_denominator))
            .collect::<Result<Vec<_>, _>>()?
    };
    serde_json::to_string(&pages).map_err(|e| e.to_string())
}
