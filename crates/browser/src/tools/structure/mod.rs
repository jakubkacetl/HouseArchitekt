//! Čtecí adaptér pro segmenty trámů jediné varianty.
use architecture::rooms::Phase;
use serde::Deserialize;
use serialization::v1::decode::WorkingProject;

pub fn beam_layout_json(
    project: &WorkingProject,
    floor_id: &str,
    before: bool,
) -> Result<String, String> {
    let phase = if before { Phase::Before } else { Phase::After };
    let beams = views::structure::beams(project, floor_id, phase)?;
    serde_json::to_string(&beams).map_err(|error| error.to_string())
}

pub fn chimney_scene_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let scene = views::structure::chimneys(project, floor_id)?;
    serde_json::to_string(&scene).map_err(|error| error.to_string())
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct BeamInput {
    mode: String,
    ax_mm: f64,
    ay_mm: f64,
    bx_mm: f64,
    by_mm: f64,
    anchor_x_mm: f64,
    anchor_y_mm: f64,
    angle: f64,
    spacing_mm: f64,
    width_mm: f64,
    height_mm: f64,
    level_mm: f64,
    reference: String,
    phase: String,
}

pub fn beam_change(json: &str) -> Result<structure::beams::commands::Change, String> {
    let input: BeamInput = serde_json::from_str(json).map_err(|error| error.to_string())?;
    let placement = match input.mode.as_str() {
        "direct" => structure::beams::commands::Placement::Direct {
            a: architecture::dimensions::faces::PlanPoint(input.ax_mm, input.ay_mm),
            b: architecture::dimensions::faces::PlanPoint(input.bx_mm, input.by_mm),
        },
        "room" => structure::beams::commands::Placement::Room {
            anchor: architecture::dimensions::faces::PlanPoint(
                input.anchor_x_mm,
                input.anchor_y_mm,
            ),
            angle: input.angle,
            spacing_mm: input.spacing_mm,
        },
        _ => return Err("Neznámé umístění trámu.".into()),
    };
    Ok(structure::beams::commands::Change {
        placement,
        width_mm: input.width_mm,
        height_mm: input.height_mm,
        level_mm: input.level_mm,
        reference: input.reference,
        phase: input.phase,
    })
}
