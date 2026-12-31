//! Čtecí prostorové osy tras a výslovných prostupů z T23, v absolutních mm.
//! Výstup se odvozuje z aktuálního snímku; do projektu nic nezapisuje.

use architecture::rooms::Phase;
use routes::{links, route_path, Point3};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};
use std::collections::BTreeSet;

use crate::{electrical, gas, layers, plumbing};

mod composition;
pub use composition::{compose, Device, FullScene, LoopFloor, LoopZone};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
}

impl From<&Point3> for Point {
    fn from(value: &Point3) -> Self {
        Self {
            x_mm: value.x.value(),
            y_mm: value.y.value(),
            z_mm: value.z.value(),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Route {
    pub floor_id: String,
    pub id: String,
    pub system: String,
    pub kind: String,
    pub phase: String,
    pub points: Vec<Point>,
    pub local_length_mm: Option<f64>,
    pub connected_length_mm: Option<f64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Passage {
    pub source_floor_id: String,
    pub source_id: String,
    pub target_floor_id: String,
    pub target_id: String,
    pub system: String,
    /// T23 poskytuje tři body: zdroj, svislý výstup a vodorovný doběh.
    pub points: Vec<Point>,
    pub length_mm: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Warning {
    pub floor_id: String,
    pub route_id: String,
    pub target_id: String,
    pub reason: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub routes: Vec<Route>,
    pub passages: Vec<Passage>,
    pub warnings: Vec<Warning>,
}

/// Existující odvozené elektro prvky v absolutních mm, včetně polohy na plotě.
/// Vrstva `devices` řídí exteriérové značky; elektro používá vlastní vrstvu.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ElectricalFloor {
    pub floor_id: String,
    pub devices: Vec<electrical::Device>,
}

/// Čtecí adaptér nad hotovým elektro pohledem. Fáze a vrstva jsou tytéž
/// volby jako v ostatních pohledech; žádné body ani výšky se tu nepřepočítávají.
pub fn electrical_devices(
    project: &WorkingProject,
    floor_id: Option<&str>,
    phase: Phase,
    visibility: &layers::Visibility,
) -> Result<Vec<ElectricalFloor>, String> {
    if !visibility.electrical {
        return Ok(Vec::new());
    }
    project
        .source()
        .floors
        .iter()
        .filter(|floor| floor_id.is_none_or(|id| id == floor.id))
        .map(|floor| {
            Ok(ElectricalFloor {
                floor_id: floor.id.clone(),
                devices: electrical::scene(project, &floor.id, phase)?.devices,
            })
        })
        .collect()
}

/// Plynová zařízení v absolutních mm; pozici na plotě dodává existující
/// `gas::scene` ve dvojici `renderedX/YMm`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GasFloor {
    pub floor_id: String,
    pub devices: Vec<gas::Device>,
}

/// Čtecí adaptér sdílí filtr fáze a plynovou vrstvu ostatních pohledů.
pub fn gas_devices(
    project: &WorkingProject,
    floor_id: Option<&str>,
    phase: Phase,
    visibility: &layers::Visibility,
) -> Result<Vec<GasFloor>, String> {
    if !visibility.gas {
        return Ok(Vec::new());
    }
    project
        .source()
        .floors
        .iter()
        .filter(|floor| floor_id.is_none_or(|id| id == floor.id))
        .map(|floor| {
            Ok(GasFloor {
                floor_id: floor.id.clone(),
                devices: gas::scene(project, &floor.id, phase)?.devices,
            })
        })
        .collect()
}

/// Voda a kanalizace sdílejí vrstvu tras; dvě volby umožňují jejich
/// samostatné skrytí bez změny v1 projektu nebo geometrie zařízení.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlumbingFloor {
    pub floor_id: String,
    pub devices: Vec<plumbing::Device>,
}

pub fn plumbing_devices(
    project: &WorkingProject,
    floor_id: Option<&str>,
    phase: Phase,
    visibility: &layers::Visibility,
    water: bool,
    drain: bool,
) -> Result<Vec<PlumbingFloor>, String> {
    if !visibility.routes || (!water && !drain) {
        return Ok(Vec::new());
    }
    project
        .source()
        .floors
        .iter()
        .filter(|floor| floor_id.is_none_or(|id| id == floor.id))
        .map(|floor| {
            let devices = plumbing::scene(project, &floor.id, phase)?
                .devices
                .into_iter()
                .filter(|device| {
                    (water && device.system == "water") || (drain && device.system == "drain")
                })
                .collect();
            Ok(PlumbingFloor {
                floor_id: floor.id.clone(),
                devices,
            })
        })
        .collect()
}

/// `floor_id == None` zobrazí všechna podlaží. Prostup se ukáže u svého
/// zdrojového podlaží jen pro platnou explicitní vazbu a viditelný cíl.
pub fn scene(project: &WorkingProject, floor_id: Option<&str>, phase: Phase) -> Scene {
    let source = project.source();
    let resolved = links::resolve(source);
    let mut routes = Vec::new();
    let mut visible = BTreeSet::new();
    for floor in &source.floors {
        if let Field::Value(items) = &floor.installations {
            for item in items.iter().filter(|item| {
                matches!(item.points, Field::Value(_)) && phase.includes(&item.phase)
            }) {
                visible.insert((floor.id.as_str(), item.id.as_str()));
                if floor_id.is_some_and(|id| id != floor.id) {
                    continue;
                }
                let length = resolved
                    .routes
                    .iter()
                    .find(|route| route.floor_id == floor.id && route.id == item.id);
                routes.push(Route {
                    floor_id: floor.id.clone(),
                    id: item.id.clone(),
                    system: item.system.clone(),
                    kind: item.kind.clone(),
                    phase: match &item.phase {
                        Field::Value(value) => value.clone(),
                        _ => "existing".into(),
                    },
                    points: route_path(item, floor.z)
                        .unwrap_or_default()
                        .iter()
                        .map(Point::from)
                        .collect(),
                    local_length_mm: length.and_then(|route| route.local_length_mm),
                    connected_length_mm: length.and_then(|route| route.connected_length_mm),
                });
            }
        }
    }
    let mut passages = Vec::new();
    let mut warnings = Vec::new();
    let mut seen = BTreeSet::new();
    for link in &resolved.links {
        if !visible.contains(&(link.source_floor_id.as_str(), link.source_id.as_str()))
            || floor_id.is_some_and(|id| {
                id != link.source_floor_id && link.target_floor_id.as_deref() != Some(id)
            })
        {
            continue;
        }
        let target_visible = link
            .target_floor_id
            .as_deref()
            .is_some_and(|id| visible.contains(&(id, link.target_id.as_str())));
        if link.status != links::LinkStatus::Connected || !target_visible {
            warnings.push(Warning {
                floor_id: link.source_floor_id.clone(),
                route_id: link.source_id.clone(),
                target_id: link.target_id.clone(),
                reason: if link.status == links::LinkStatus::Connected {
                    "targetOutsidePhase".into()
                } else {
                    link.status.as_str().into()
                },
            });
            continue;
        }
        let target_floor_id = link.target_floor_id.as_ref().expect("resolved target");
        let mut ends = [
            (&link.source_floor_id, &link.source_id, &link.source_end),
            (target_floor_id, &link.target_id, &link.target_end),
        ];
        ends.sort();
        if seen.insert(ends) {
            if let (Some(path), Some(length_mm)) = (link.path, link.length_mm) {
                passages.push(Passage {
                    source_floor_id: link.source_floor_id.clone(),
                    source_id: link.source_id.clone(),
                    target_floor_id: target_floor_id.clone(),
                    target_id: link.target_id.clone(),
                    system: source
                        .floors
                        .iter()
                        .find(|floor| floor.id == link.source_floor_id)
                        .and_then(|floor| match &floor.installations {
                            Field::Value(items) => {
                                items.iter().find(|item| item.id == link.source_id)
                            }
                            _ => None,
                        })
                        .map_or_else(String::new, |item| item.system.clone()),
                    points: path.iter().map(Point::from).collect(),
                    length_mm,
                });
            }
        }
    }
    Scene {
        routes,
        passages,
        warnings,
    }
}
