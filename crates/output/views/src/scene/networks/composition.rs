//! Složení již odvozených profesních pohledů pro jeden potvrzený 3D snímek.

use architecture::rooms::Phase;
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

use crate::{heating, layers};

use super::{electrical_devices, gas_devices, plumbing_devices, scene, Point, Scene};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub floor_id: String,
    pub id: String,
    pub system: String,
    pub kind: String,
    pub phase: String,
    pub at: Point,
    pub width_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    pub angle_rad: f64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoopZone {
    pub id: String,
    pub phase: String,
    pub status: &'static str,
    pub error: Option<String>,
    pub z_mm: f64,
    pub manifold_z_mm: Option<f64>,
    pub layout: Option<heating::underfloor::Layout>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoopFloor {
    pub floor_id: String,
    pub zones: Vec<LoopZone>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FullScene {
    #[serde(flatten)]
    pub paths: Scene,
    pub devices: Vec<Device>,
    pub loops: Vec<LoopFloor>,
}

fn enabled(systems: Option<&[String]>, system: &str) -> bool {
    systems.is_none_or(|items| items.iter().any(|item| item == system))
}

/// Volající předává stejný snímek, fázi, vrstvy a výběr pater jako stavba T31a.
/// Pouze explicitní T23 vazby mohou vytvořit prostup; délky se nepřepočítávají.
pub fn compose(
    project: &WorkingProject,
    floor_id: Option<&str>,
    phase: Phase,
    visibility: &layers::Visibility,
    systems: Option<&[String]>,
) -> Result<FullScene, String> {
    let mut paths = scene(project, floor_id, phase);
    if !visibility.routes {
        paths.routes.clear();
        paths.passages.clear();
        paths.warnings.clear();
    } else {
        paths.routes.retain(|route| {
            enabled(systems, &route.system)
                && match route.system.as_str() {
                    "electricity" => visibility.electrical,
                    "gas" => visibility.gas,
                    "radiator" => visibility.radiators,
                    "underfloor" => visibility.underfloor,
                    _ => true,
                }
        });
        let visible: std::collections::BTreeSet<_> = paths
            .routes
            .iter()
            .map(|route| (route.floor_id.as_str(), route.id.as_str()))
            .collect();
        paths.passages.retain(|passage| {
            enabled(systems, &passage.system)
                && match passage.system.as_str() {
                    "electricity" => visibility.electrical,
                    "gas" => visibility.gas,
                    "radiator" => visibility.radiators,
                    "underfloor" => visibility.underfloor,
                    _ => true,
                }
                && (visible
                    .contains(&(passage.source_floor_id.as_str(), passage.source_id.as_str()))
                    || visible
                        .contains(&(passage.target_floor_id.as_str(), passage.target_id.as_str())))
        });
        paths.warnings.retain(|warning| {
            visible.contains(&(warning.floor_id.as_str(), warning.route_id.as_str()))
        });
    }
    let mut devices = Vec::new();
    if enabled(systems, "electricity") {
        for floor in electrical_devices(project, floor_id, phase, visibility)? {
            for device in floor.devices {
                devices.push(Device {
                    floor_id: floor.floor_id.clone(),
                    id: device.id,
                    system: "electricity".into(),
                    kind: device.kind.into(),
                    phase: device.phase,
                    at: Point {
                        x_mm: device.rendered_x_mm,
                        y_mm: device.rendered_y_mm,
                        z_mm: device.z_mm,
                    },
                    width_mm: device.width_mm,
                    depth_mm: device.depth_mm,
                    height_mm: device.height_mm,
                    angle_rad: device.angle_deg.to_radians(),
                });
            }
        }
    }
    if enabled(systems, "gas") {
        for floor in gas_devices(project, floor_id, phase, visibility)? {
            for device in floor.devices {
                devices.push(Device {
                    floor_id: floor.floor_id.clone(),
                    id: device.id,
                    system: "gas".into(),
                    kind: device.kind,
                    phase: device.phase,
                    at: Point {
                        x_mm: device.rendered_x_mm,
                        y_mm: device.rendered_y_mm,
                        z_mm: device.z_mm,
                    },
                    width_mm: device.width_mm,
                    depth_mm: device.depth_mm,
                    height_mm: device.height_mm,
                    angle_rad: device.angle_rad,
                });
            }
        }
    }
    if visibility.routes && (enabled(systems, "water") || enabled(systems, "drain")) {
        for floor in plumbing_devices(
            project,
            floor_id,
            phase,
            visibility,
            enabled(systems, "water"),
            enabled(systems, "drain"),
        )? {
            for device in floor.devices {
                devices.push(Device {
                    floor_id: floor.floor_id.clone(),
                    id: device.id,
                    system: device.system,
                    kind: device.kind,
                    phase: device.phase,
                    at: Point {
                        x_mm: device.x_mm,
                        y_mm: device.y_mm,
                        z_mm: device.z_mm,
                    },
                    width_mm: 0.0,
                    depth_mm: 0.0,
                    height_mm: 0.0,
                    angle_rad: 0.0,
                });
            }
        }
    }
    if visibility.radiators && enabled(systems, "radiator") {
        for floor in project
            .source()
            .floors
            .iter()
            .filter(|floor| floor_id.is_none_or(|id| id == floor.id))
        {
            for device in heating::radiators::scene(project, &floor.id, phase)?.devices {
                devices.push(Device {
                    floor_id: floor.id.clone(),
                    id: device.id,
                    system: "radiator".into(),
                    kind: device.kind.into(),
                    phase: device.phase,
                    at: Point {
                        x_mm: device.x_mm,
                        y_mm: device.y_mm,
                        z_mm: device.z_mm,
                    },
                    width_mm: device.length_mm,
                    depth_mm: device.depth_mm,
                    height_mm: device.height_mm,
                    angle_rad: device.angle_deg.to_radians(),
                });
            }
        }
    }
    let mut loops = Vec::new();
    if visibility.underfloor && enabled(systems, "underfloor") {
        for floor in project
            .source()
            .floors
            .iter()
            .filter(|floor| floor_id.is_none_or(|id| id == floor.id))
        {
            let derived = heating::underfloor::scene(project, &floor.id, phase)?;
            for manifold in &derived.manifolds {
                devices.push(Device {
                    floor_id: floor.id.clone(),
                    id: manifold.id.clone(),
                    system: "underfloor".into(),
                    kind: "manifold".into(),
                    phase: manifold.phase.clone(),
                    at: Point {
                        x_mm: manifold.p.x_mm,
                        y_mm: manifold.p.y_mm,
                        z_mm: floor.z * 1000.0 + manifold.z_mm,
                    },
                    width_mm: 0.0,
                    depth_mm: 0.0,
                    height_mm: 0.0,
                    angle_rad: 0.0,
                });
            }
            let source_items = match &floor.installations {
                Field::Value(items) => items.as_slice(),
                _ => &[],
            };
            let zones = derived
                .zones
                .into_iter()
                .map(|zone| {
                    let source = source_items.iter().find(|item| item.id == zone.id);
                    let height = source.map_or(-30.0, |item| match item.mount_height {
                        Field::Value(z) => z * 1000.0,
                        _ => -30.0,
                    });
                    let manifold_z_mm = source.and_then(|item| match &item.manifold_id {
                        Field::Value(id) => derived
                            .manifolds
                            .iter()
                            .find(|manifold| &manifold.id == id)
                            .map(|manifold| floor.z * 1000.0 + manifold.z_mm),
                        _ => None,
                    });
                    LoopZone {
                        id: zone.id,
                        phase: zone.phase,
                        status: zone.status,
                        error: zone.error,
                        z_mm: floor.z * 1000.0 + height,
                        manifold_z_mm,
                        layout: zone.layout,
                    }
                })
                .collect();
            loops.push(LoopFloor {
                floor_id: floor.id.clone(),
                zones,
            });
        }
    }
    Ok(FullScene {
        paths,
        devices,
        loops,
    })
}
