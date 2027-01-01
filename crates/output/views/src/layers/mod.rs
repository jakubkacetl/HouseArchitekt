//! Jedna čtecí volba vrstev a fází nad existujícími T17–T20 pohledy.
//! Volba se neukládá do projektu ani historie Editoru.
use architecture::rooms::Phase;
use serde::{Deserialize, Serialize};
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

use crate::{drywall, electrical, exterior, gas, heating, rooms, routes, structure};

#[derive(Clone, Copy, Debug, Default, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PhaseView {
    #[default]
    All,
    Before,
    After,
    Existing,
    Removed,
    New,
}

impl PhaseView {
    fn includes(self, field: &Field<String>) -> bool {
        self.phase().includes(field)
    }
    fn phase(self) -> Phase {
        match self {
            Self::All => Phase::All,
            Self::Before => Phase::Before,
            Self::After => Phase::After,
            Self::Existing => Phase::Existing,
            Self::Removed => Phase::Removed,
            Self::New => Phase::New,
        }
    }
}

/// Původní klíče `beams`, `lintels`, `ceilingGrid`, `exterior`, `labels.*`
/// se čtou beze změny; `partitions`, `rooms`, `chimneys` a dílčí exteriér je rozšíření.
#[derive(Clone, Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    #[serde(default, rename = "phaseView")]
    pub phase_view: PhaseView,
    pub structure: Option<bool>,
    pub beams: Option<bool>,
    pub lintels: Option<bool>,
    pub ceiling_grid: Option<bool>,
    pub exterior: Option<bool>,
    pub partitions: Option<bool>,
    pub rooms: Option<bool>,
    pub chimneys: Option<bool>,
    pub fences: Option<bool>,
    pub gates: Option<bool>,
    pub surfaces: Option<bool>,
    pub devices: Option<bool>,
    pub electrical: Option<bool>,
    pub gas: Option<bool>,
    pub radiators: Option<bool>,
    pub underfloor: Option<bool>,
    pub routes: Option<bool>,
    #[serde(rename = "labels.rooms")]
    pub label_rooms: Option<bool>,
    #[serde(rename = "labels.beams")]
    pub label_beams: Option<bool>,
    #[serde(rename = "labels.lintels")]
    pub label_lintels: Option<bool>,
    /// V interaktivním plánu se poznámky spřažení skrývají, při tisku lze číst.
    pub lintel_notes: Option<bool>,
    #[serde(rename = "labels.ceilingGrid")]
    pub label_ceiling_grid: Option<bool>,
    #[serde(rename = "labels.outdoor")]
    pub label_outdoor: Option<bool>,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Visibility {
    pub rooms: bool,
    pub beams: bool,
    pub lintels: bool,
    pub ceiling_grid: bool,
    pub partitions: bool,
    pub chimneys: bool,
    pub exterior: bool,
    pub fences: bool,
    pub gates: bool,
    pub surfaces: bool,
    pub devices: bool,
    pub electrical: bool,
    pub gas: bool,
    pub radiators: bool,
    pub underfloor: bool,
    pub routes: bool,
    #[serde(rename = "labels.rooms")]
    pub label_rooms: bool,
    #[serde(rename = "labels.beams")]
    pub label_beams: bool,
    #[serde(rename = "labels.lintels")]
    pub label_lintels: bool,
    #[serde(rename = "labels.ceilingGrid")]
    pub label_ceiling_grid: bool,
    #[serde(rename = "labels.outdoor")]
    pub label_outdoor: bool,
}
impl From<&Request> for Visibility {
    fn from(r: &Request) -> Self {
        let beam = r.beams.or(r.structure).unwrap_or(true);
        let lintel = r.lintels.or(r.structure).unwrap_or(true);
        let ceiling = r.ceiling_grid.or(r.structure).unwrap_or(true);
        let exterior = r.exterior.unwrap_or(true);
        Self {
            rooms: r.rooms.unwrap_or(true),
            beams: beam,
            lintels: lintel,
            ceiling_grid: ceiling,
            partitions: r.partitions.unwrap_or(true),
            chimneys: r.chimneys.unwrap_or(true),
            exterior,
            fences: exterior && r.fences.unwrap_or(true),
            gates: exterior && r.gates.unwrap_or(true),
            surfaces: exterior && r.surfaces.unwrap_or(true),
            devices: exterior && r.devices.unwrap_or(true),
            electrical: r.electrical.unwrap_or(true),
            gas: r.gas.unwrap_or(true),
            radiators: r.radiators.unwrap_or(true),
            underfloor: r.underfloor.unwrap_or(true),
            routes: r.routes.unwrap_or(true),
            label_rooms: r.label_rooms.unwrap_or(true),
            label_beams: beam && r.label_beams.unwrap_or(true),
            label_lintels: lintel && r.label_lintels.unwrap_or(true),
            label_ceiling_grid: ceiling && r.label_ceiling_grid.unwrap_or(true),
            label_outdoor: exterior
                && r.surfaces.unwrap_or(true)
                && r.label_outdoor.unwrap_or(true),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Label {
    pub category: &'static str,
    pub id: String,
    pub text: String,
    pub at: Point,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Lintel {
    pub id: String,
    pub wall_id: String,
    pub opening_id: String,
    pub a: Point,
    pub b: Point,
    pub width_mm: f64,
    pub group: Option<u32>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PhaseSlice<'a> {
    /// Jediný společný filtr všech odběratelů místnostní geometrie.
    pub geometry_basis: &'static str,
    pub rooms: Option<rooms::Layout>,
    pub beams: Vec<structure::Beam>,
    pub drywall: Option<drywall::Scene<'a>>,
    pub lintels: Vec<Lintel>,
    pub labels: Vec<Label>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene<'a> {
    pub floor_id: &'a str,
    pub phase_view: PhaseView,
    pub visibility: Visibility,
    pub slices: Vec<PhaseSlice<'a>>,
    pub chimneys: Option<structure::ChimneyScene>,
    pub exterior: Option<exterior::Scene>,
    pub routes: Option<routes::Scene>,
    pub electrical: Option<electrical::Scene>,
    pub gas: Option<gas::Scene>,
    pub radiators: Option<heating::radiators::Scene>,
    pub underfloor: Option<heating::underfloor::Scene>,
    pub exterior_labels: Vec<Label>,
}

fn point(x: f64, y: f64) -> Point {
    Point { x_mm: x, y_mm: y }
}

fn outdoor_label_anchor(surface: &exterior::Surface) -> Option<Point> {
    let points = &surface.points;
    if surface.kind != "lawn" {
        // routeLabelPlacement v původním JS: polovina délky lomené trasy.
        let mut remaining = points
            .windows(2)
            .map(|pair| (pair[1].x_mm - pair[0].x_mm).hypot(pair[1].y_mm - pair[0].y_mm))
            .sum::<f64>()
            / 2.0;
        for pair in points.windows(2) {
            let length = (pair[1].x_mm - pair[0].x_mm).hypot(pair[1].y_mm - pair[0].y_mm);
            if length == 0.0 {
                continue;
            }
            if remaining > length {
                remaining -= length;
                continue;
            }
            let fraction = remaining / length;
            return Some(point(
                pair[0].x_mm + (pair[1].x_mm - pair[0].x_mm) * fraction,
                pair[0].y_mm + (pair[1].y_mm - pair[0].y_mm) * fraction,
            ));
        }
        return None;
    }

    // outdoorLabelAnchor v původním JS vybírá největší část po ear clippingu.
    // Výpočet v metrech zachovává původní toleranci 1e-9.
    let coordinates: Vec<_> = points
        .iter()
        .map(|p| (p.x_mm / 1000.0, p.y_mm / 1000.0))
        .collect();
    let turn = |a: usize, b: usize, c: usize| {
        let (ax, ay) = coordinates[a];
        let (bx, by) = coordinates[b];
        let (cx, cy) = coordinates[c];
        (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    };
    let area = |indices: &[usize]| -> f64 {
        if indices.len() < 3 {
            return 0.0;
        }
        (0..indices.len())
            .map(|i| turn(indices[0], indices[i], indices[(i + 1) % indices.len()]) / 2.0)
            .sum()
    };
    let mut winding: Vec<usize> = (0..points.len()).collect();
    if area(&winding) <= 0.0 {
        winding.reverse();
    }
    let mut polygon: Vec<usize> = (0..winding.len())
        .filter(|&i| {
            turn(
                winding[(i + winding.len() - 1) % winding.len()],
                winding[i],
                winding[(i + 1) % winding.len()],
            )
            .abs()
                > 1e-9
        })
        .map(|i| winding[i])
        .collect();
    if polygon.is_empty() {
        return None;
    }
    let mut pieces = Vec::new();
    if !polygon.iter().enumerate().all(|(i, _)| {
        turn(
            polygon[(i + polygon.len() - 1) % polygon.len()],
            polygon[i],
            polygon[(i + 1) % polygon.len()],
        ) >= 0.0
    }) {
        while polygon.len() > 3 {
            let ear = (0..polygon.len()).find(|&i| {
                let a = polygon[(i + polygon.len() - 1) % polygon.len()];
                let b = polygon[i];
                let c = polygon[(i + 1) % polygon.len()];
                turn(a, b, c) > 1e-9
                    && polygon.iter().all(|&p| {
                        p == a
                            || p == b
                            || p == c
                            || turn(a, b, p) < -1e-9
                            || turn(b, c, p) < -1e-9
                            || turn(c, a, p) < -1e-9
                    })
            })?;
            pieces.push(vec![
                polygon[(ear + polygon.len() - 1) % polygon.len()],
                polygon[ear],
                polygon[(ear + 1) % polygon.len()],
            ]);
            polygon.remove(ear);
        }
    }
    pieces.push(polygon);
    let largest = pieces.into_iter().reduce(|largest, candidate| {
        if area(&candidate) > area(&largest) {
            candidate
        } else {
            largest
        }
    })?;
    let count = largest.len() as f64;
    Some(point(
        largest.iter().map(|&i| points[i].x_mm).sum::<f64>() / count,
        largest.iter().map(|&i| points[i].y_mm).sum::<f64>() / count,
    ))
}

fn lintel_summary(
    opening: &schema::Opening,
    entries: &[(&schema::Lintel, f64, Option<u32>)],
    include_notes: bool,
) -> String {
    let mut quantities: Vec<(String, usize)> = Vec::new();
    let mut groups = Vec::new();
    let mut unconnected = 0;
    for &(item, length_mm, group) in entries {
        let title = if item.material == "steel" {
            match &item.profile {
                Field::Value(profile) => profile.as_str(),
                _ => "",
            }
        } else {
            "Betonový překlad"
        };
        let description = format!(
            "{} · {} × {} × {} mm",
            title,
            length_mm.round() as i64,
            (item.width * 1000.0).round() as i64,
            (item.height * 1000.0).round() as i64
        );
        if let Some((_, count)) = quantities.iter_mut().find(|(key, _)| key == &description) {
            *count += 1;
        } else {
            quantities.push((description, 1));
        }
        match group {
            Some(0) => unconnected += 1,
            Some(group) => groups.push(group),
            None => {}
        }
    }
    let mut lines = vec![quantities
        .into_iter()
        .map(|(description, count)| {
            if count > 1 {
                format!("{count}× {description}")
            } else {
                description
            }
        })
        .collect::<Vec<_>>()
        .join(" / ")];
    groups.sort_unstable();
    groups.dedup();
    for group in groups {
        let key = group.to_string();
        let mut parts = vec![format!("Spřažení S{group}")];
        if let Field::Value(counts) = &opening.lintel_rod_counts {
            if let Some(count) = counts.get(&key) {
                if *count != 0 {
                    parts.push(format!("{count}× závitová tyč"));
                }
            }
        }
        if include_notes {
            if let Field::Value(notes) = &opening.lintel_coupling_notes {
                if let Some(note) = notes.get(&key).filter(|note| !note.is_empty()) {
                    parts.push(note.clone());
                }
            }
        }
        lines.push(parts.join(" · "));
    }
    if unconnected > 0 {
        lines.push(format!("Nespřažené: {unconnected}"));
    }
    lines.join(" · ")
}
fn lintels(
    project: &WorkingProject,
    floor: &schema::Floor,
    phase: Phase,
    include_notes: bool,
) -> (Vec<Lintel>, Vec<Label>) {
    let mut parts = Vec::new();
    let mut labels = Vec::new();
    for wall in &floor.walls {
        if !phase.includes(&wall.phase) {
            continue;
        }
        let dx = (wall.b.x - wall.a.x) * 1000.0;
        let dy = (wall.b.y - wall.a.y) * 1000.0;
        let length = dx.hypot(dy);
        if length <= 0.0 {
            continue;
        }
        let u = (dx / length, dy / length);
        let n = (-u.1, u.0);
        for opening in &wall.openings {
            if !phase.includes(&opening.phase) {
                continue;
            }
            let Ok(layout) = crate::lintels::coupling(project, &floor.id, &wall.id, &opening.id)
            else {
                continue;
            };
            let source = match &opening.lintels {
                Field::Value(items) => items,
                _ => continue,
            };
            let mut centers = Vec::new();
            let mut visible_entries = Vec::new();
            for part in layout.parts {
                let Some(item) = source.iter().find(|item| item.id == part.id) else {
                    continue;
                };
                if !phase.includes(&item.phase) {
                    continue;
                }
                let at = |s: f64| {
                    point(
                        wall.a.x * 1000.0 + u.0 * s + n.0 * part.transverse_mm,
                        wall.a.y * 1000.0 + u.1 * s + n.1 * part.transverse_mm,
                    )
                };
                let a = at(part.start_mm);
                let b = at(part.end_mm);
                centers.push((
                    item,
                    point((a.x_mm + b.x_mm) / 2.0, (a.y_mm + b.y_mm) / 2.0),
                ));
                visible_entries.push((item, part.end_mm - part.start_mm, part.coupling));
                parts.push(Lintel {
                    id: item.id.clone(),
                    wall_id: wall.id.clone(),
                    opening_id: opening.id.clone(),
                    a,
                    b,
                    width_mm: part.width_mm,
                    group: part.coupling,
                });
            }
            if !centers.is_empty()
                && match &opening.lintel_label_hidden {
                    Field::Value(hidden) => !hidden,
                    _ => centers
                        .iter()
                        .any(|(item, _)| !matches!(&item.label_hidden, Field::Value(true))),
                }
            {
                // Původní lintelLabelPlacement: průměr středů všech viditelných
                // částí, potom společný posun nebo starší posun jedné části.
                let count = centers.len() as f64;
                let anchor = point(
                    centers.iter().map(|(_, p)| p.x_mm).sum::<f64>() / count,
                    centers.iter().map(|(_, p)| p.y_mm).sum::<f64>() / count,
                );
                let legacy = centers.iter().find(|(item, _)| {
                    matches!(&item.label_offset, Field::Value(_))
                        && !matches!(&item.label_hidden, Field::Value(true))
                });
                let (origin, offset) = match &opening.lintel_label_offset {
                    Field::Value(offset) => (&anchor, Some(offset)),
                    _ => match legacy {
                        Some((item, center)) => (
                            center,
                            match &item.label_offset {
                                Field::Value(offset) => Some(offset),
                                _ => None,
                            },
                        ),
                        None => (&anchor, None),
                    },
                };
                let at = match offset {
                    Some(offset) => point(
                        origin.x_mm + offset.x * 1000.0,
                        origin.y_mm + offset.y * 1000.0,
                    ),
                    None => anchor,
                };
                labels.push(Label {
                    category: "lintels",
                    id: opening.id.clone(),
                    text: lintel_summary(opening, &visible_entries, include_notes),
                    at,
                });
            }
        }
    }
    (parts, labels)
}

pub fn scene<'a>(
    project: &'a WorkingProject,
    floor_id: &'a str,
    request: &Request,
) -> Result<Scene<'a>, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let visibility = Visibility::from(request);
    let mut slices = Vec::new();
    for basis in [request.phase_view.phase()] {
        let mut labels = Vec::new();
        let room_layout = if visibility.rooms {
            Some(rooms::layout(project, floor_id, basis)?)
        } else {
            None
        };
        if visibility.label_rooms {
            if let Field::Value(items) = &floor.room_labels {
                for item in items {
                    labels.push(Label {
                        category: "rooms",
                        id: item.id.clone(),
                        text: item.name.clone(),
                        at: point(item.p.x * 1000.0, item.p.y * 1000.0),
                    });
                }
            }
        }
        let mut beams = if visibility.beams || visibility.label_beams {
            structure::beams(project, floor_id, basis)?
        } else {
            Vec::new()
        };
        if visibility.label_beams {
            for beam in &beams {
                if let Some(at) = beam
                    .room_anchor
                    .as_ref()
                    .or_else(|| beam.segments.first().map(|s| &s.a))
                {
                    labels.push(Label {
                        category: "beams",
                        id: beam.id.clone(),
                        text: beam.id.clone(),
                        at: point(at.x_mm, at.y_mm),
                    });
                }
            }
        }
        if !visibility.beams {
            beams.clear();
        }
        let mut drywall =
            if visibility.partitions || visibility.ceiling_grid || visibility.label_ceiling_grid {
                Some(drywall::scene(project, floor_id, basis)?)
            } else {
                None
            };
        if let Some(view) = &mut drywall {
            view.partitions.retain(|p| {
                visibility.partitions
                    && floor
                        .walls
                        .iter()
                        .any(|w| w.id == p.wall_id && basis.includes(&w.phase))
            });
            // Podhled v1 nemá fázi; vždy používá uložený obrys po úpravě.
            if basis != Phase::After && (visibility.ceiling_grid || visibility.label_ceiling_grid) {
                view.ceilings = drywall::scene(project, floor_id, Phase::After)?.ceilings;
            }
            if visibility.label_ceiling_grid {
                for ceiling in &view.ceilings {
                    labels.push(Label {
                        category: "ceilingGrid",
                        id: ceiling.id.into(),
                        text: ceiling.id.into(),
                        at: point(
                            ceiling.grid.room_anchor.x * 1000.0,
                            ceiling.grid.room_anchor.y * 1000.0,
                        ),
                    });
                }
            }
            if !visibility.ceiling_grid {
                view.ceilings.clear();
            }
        }
        let (lintels, lintel_labels) = if visibility.lintels || visibility.label_lintels {
            lintels(project, floor, basis, request.lintel_notes.unwrap_or(true))
        } else {
            (Vec::new(), Vec::new())
        };
        if visibility.label_lintels {
            labels.extend(lintel_labels);
        }
        slices.push(PhaseSlice {
            geometry_basis: basis.room_basis().as_str(),
            rooms: if visibility.rooms { room_layout } else { None },
            beams,
            drywall,
            lintels: if visibility.lintels {
                lintels
            } else {
                Vec::new()
            },
            labels,
        });
    }
    let chimneys = if visibility.chimneys {
        Some(structure::chimneys(project, floor_id)?)
    } else {
        None
    };
    let mut exterior = if visibility.exterior {
        Some(exterior::scene(project, floor_id)?)
    } else {
        None
    };
    let mut exterior_labels = Vec::new();
    if let Some(view) = &mut exterior {
        if visibility.label_outdoor {
            for surface in &view.surfaces {
                if let Some(at) = outdoor_label_anchor(surface) {
                    exterior_labels.push(Label {
                        category: "outdoor",
                        id: surface.id.clone(),
                        text: surface.label.into(),
                        at,
                    });
                }
            }
        }
        if !visibility.surfaces {
            view.surfaces.clear();
            exterior_labels.clear();
        }
        if !visibility.fences && !visibility.gates && !visibility.devices {
            view.fences.clear();
        } else {
            for fence in &mut view.fences {
                if !visibility.gates {
                    fence.gates.clear();
                }
                fence.devices.retain(|device| {
                    visibility.devices
                        && matches!(&floor.installations,Field::Value(items) if items.iter().any(|item|
                            item.id == device.id && request.phase_view.includes(&item.phase)
                                && (item.system != "electricity" || visibility.electrical)
                                && (item.system != "gas" || visibility.gas)))
                });
            }
        }
    }
    let route_scene = if visibility.routes {
        let mut view = routes::scene(project, floor_id, request.phase_view.phase())?;
        if !visibility.electrical {
            view.routes.retain(|route| route.system != "electricity");
        }
        if !visibility.gas {
            view.routes.retain(|route| route.system != "gas");
        }
        if !visibility.radiators {
            view.routes.retain(|route| route.system != "radiator");
        }
        if !visibility.underfloor {
            view.routes.retain(|route| route.system != "underfloor");
        }
        Some(view)
    } else {
        None
    };
    let electrical_scene = if visibility.electrical {
        Some(electrical::scene(
            project,
            floor_id,
            request.phase_view.phase(),
        )?)
    } else {
        None
    };
    let gas_scene = if visibility.gas {
        Some(gas::scene(project, floor_id, request.phase_view.phase())?)
    } else {
        None
    };
    let radiator_scene = if visibility.radiators {
        Some(heating::radiators::scene(
            project,
            floor_id,
            request.phase_view.phase(),
        )?)
    } else {
        None
    };
    let underfloor_scene = if visibility.underfloor {
        Some(heating::underfloor::scene(
            project,
            floor_id,
            request.phase_view.phase(),
        )?)
    } else {
        None
    };
    Ok(Scene {
        floor_id,
        phase_view: request.phase_view,
        visibility,
        slices,
        chimneys,
        exterior,
        routes: route_scene,
        electrical: electrical_scene,
        gas: gas_scene,
        radiators: radiator_scene,
        underfloor: underfloor_scene,
        exterior_labels,
    })
}
