//! Čtecí obsah základních listů T32. Rozvržení papíru, dělení a PDF patří dalším kartám.
//! Všechny tři listy vznikají z jednoho předaného potvrzeného `WorkingProject`.

use architecture::rooms::Phase;
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};
use std::{collections::BTreeSet, num::NonZeroU32};
use views::{dimensions, layers};

use crate::paper_length;
use primitives::Mm;

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    FloorPlan,
    Structure,
    Professions,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opening {
    pub id: String,
    pub kind: String,
    pub offset_mm: f64,
    pub width_mm: f64,
    pub height_mm: f64,
    pub sill_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Wall {
    pub id: String,
    pub a: Point,
    pub b: Point,
    pub thickness_mm: f64,
    pub openings: Vec<Opening>,
}

#[derive(Serialize)]
pub struct Symbol {
    pub system: String,
    pub kind: String,
}

#[derive(Serialize)]
pub struct Legend {
    /// Číslování a vazby tras ze stejného T30 výkazu všech pater.
    pub network: reports::legend::Legend,
    /// Typy značek skutečně přítomné na tomto listu po filtrování.
    pub symbols: Vec<Symbol>,
}

/// Modelové souřadnice jsou vždy mm. Převod na papír poskytuje výhradně `scale.rs`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Sheet<'a> {
    pub kind: Kind,
    pub floor_id: &'a str,
    pub floor_name: &'a str,
    pub elevation_mm: f64,
    pub phase_view: layers::PhaseView,
    pub scale_denominator: u32,
    pub walls: Vec<Wall>,
    pub dimensions: Vec<dimensions::Annotation>,
    pub drawing: layers::Scene<'a>,
    /// T30 legenda všech pater a okruhů, jen na profesním listu.
    pub legend: Option<Legend>,
}

impl Sheet<'_> {
    pub fn paper_length(&self, model: Mm) -> Option<Mm> {
        paper_length(model, NonZeroU32::new(self.scale_denominator)?)
    }
}

fn phase(view: layers::PhaseView) -> Phase {
    match view {
        layers::PhaseView::All => Phase::All,
        layers::PhaseView::Before => Phase::Before,
        layers::PhaseView::After => Phase::After,
        layers::PhaseView::Existing => Phase::Existing,
        layers::PhaseView::Removed => Phase::Removed,
        layers::PhaseView::New => Phase::New,
    }
}

fn drawing_request(base: &layers::Request, kind: Kind) -> layers::Request {
    let mut request = base.clone();
    match kind {
        Kind::FloorPlan => {
            request.beams = Some(false);
            request.lintels = Some(false);
            request.ceiling_grid = Some(false);
            request.partitions = Some(false);
            request.routes = Some(false);
            request.electrical = Some(false);
            request.gas = Some(false);
            request.radiators = Some(false);
            request.underfloor = Some(false);
        }
        Kind::Structure => {
            request.routes = Some(false);
            request.electrical = Some(false);
            request.gas = Some(false);
            request.radiators = Some(false);
            request.underfloor = Some(false);
        }
        Kind::Professions => {
            request.beams = Some(false);
            request.lintels = Some(false);
            request.ceiling_grid = Some(false);
            request.partitions = Some(false);
            request.label_rooms = Some(false);
            request.label_beams = Some(false);
            request.label_lintels = Some(false);
            request.label_ceiling_grid = Some(false);
            request.label_outdoor = Some(false);
        }
    }
    request
}

fn visible_walls(project: &WorkingProject, floor_index: usize, phase: Phase) -> Vec<Wall> {
    let source = &project.source().floors[floor_index];
    let decoded = &project.building().floors[floor_index];
    source
        .walls
        .iter()
        .zip(&decoded.walls)
        .filter(|(raw, _)| phase.includes(&raw.phase))
        .map(|(raw, wall)| Wall {
            id: wall.id.clone(),
            a: Point {
                x_mm: wall.a.x.value(),
                y_mm: wall.a.y.value(),
            },
            b: Point {
                x_mm: wall.b.x.value(),
                y_mm: wall.b.y.value(),
            },
            thickness_mm: wall.thickness.value(),
            openings: raw
                .openings
                .iter()
                .filter(|o| phase.includes(&o.phase))
                .map(|o| Opening {
                    id: o.id.clone(),
                    kind: o.kind.clone(),
                    offset_mm: o.offset * 1000.0,
                    width_mm: o.width * 1000.0,
                    height_mm: o.height * 1000.0,
                    sill_mm: o.sill * 1000.0,
                })
                .collect(),
        })
        .collect()
}

fn visible_systems(visibility: &layers::Visibility) -> Vec<String> {
    if !visibility.routes {
        return Vec::new();
    }
    let mut systems = Vec::new();
    for (enabled, system) in [
        (visibility.electrical, "electricity"),
        (true, "water"),
        (true, "drain"),
        (visibility.gas, "gas"),
        (visibility.radiators, "radiator"),
        (visibility.underfloor, "underfloor"),
    ] {
        if enabled {
            systems.push(system.to_owned());
        }
    }
    systems
}

/// Jedna trojice na každé podlaží, bez ukládání kopie projektu. `project` musí být
/// jediný potvrzený snímek předaný volajícím, stejně jako pro scénu T31b.
/// `denominator` platí pro následný převod délky a nesmí být nula.
pub fn assemble<'a>(
    project: &'a WorkingProject,
    filters: &layers::Request,
    denominator: NonZeroU32,
) -> Result<Vec<Sheet<'a>>, String> {
    let mut sheets = Vec::with_capacity(project.source().floors.len() * 3);
    let selected_phase = phase(filters.phase_view);
    for (index, floor) in project.source().floors.iter().enumerate() {
        for kind in [Kind::FloorPlan, Kind::Structure, Kind::Professions] {
            let request = drawing_request(filters, kind);
            let drawing = layers::scene(project, &floor.id, &request)?;
            let systems = visible_systems(&drawing.visibility);
            let walls = visible_walls(project, index, selected_phase);
            let dimensions = project.building().floors[index]
                .dimensions
                .iter()
                .zip(&floor.dimensions)
                .filter(|(_, raw)| match (&raw.system, kind) {
                    (Field::Value(_), Kind::FloorPlan | Kind::Structure) => false,
                    (Field::Missing | Field::Null, Kind::Professions) => false,
                    (Field::Value(system), Kind::Professions) => systems.contains(system),
                    _ => true,
                })
                .map(|(decoded, _)| {
                    dimensions::annotation(decoded, &project.building().floors[index].walls)
                })
                .collect();
            let legend = if matches!(kind, Kind::Professions) {
                let summary =
                    reports::quantities::summarize_filtered(project, selected_phase, &systems);
                let mut network = reports::legend::derive(project, selected_phase, &summary);
                if !drawing.visibility.electrical || !drawing.visibility.routes {
                    network.circuits.clear();
                }
                let symbols: BTreeSet<_> = match &floor.installations {
                    Field::Value(items) => items
                        .iter()
                        .filter(|item| {
                            selected_phase.includes(&item.phase) && systems.contains(&item.system)
                        })
                        .map(|item| (item.system.clone(), item.kind.clone()))
                        .collect(),
                    _ => BTreeSet::new(),
                };
                Some(Legend {
                    network,
                    symbols: symbols
                        .into_iter()
                        .map(|(system, kind)| Symbol { system, kind })
                        .collect(),
                })
            } else {
                None
            };
            sheets.push(Sheet {
                kind,
                floor_id: &floor.id,
                floor_name: &floor.name,
                elevation_mm: project.building().floors[index].z.value(),
                phase_view: filters.phase_view,
                scale_denominator: denominator.get(),
                walls,
                dimensions,
                drawing,
                legend,
            });
        }
    }
    Ok(sheets)
}
