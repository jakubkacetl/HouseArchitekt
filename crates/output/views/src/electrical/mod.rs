//! Odvozený elektro pohled nad jediným v1 snímkem a společnou scénou tras.
use crate::routes;
use architecture::rooms::Phase;
use electrical::{
    circuits, devices,
    model::{self, Group},
};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub id: String,
    pub kind: &'static str,
    pub group: &'static str,
    pub phase: String,
    pub count: Option<u32>,
    pub x_mm: f64,
    pub y_mm: f64,
    pub rendered_x_mm: f64,
    pub rendered_y_mm: f64,
    pub z_mm: f64,
    pub angle_deg: f64,
    pub width_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    pub mount: Option<String>,
    pub circuit: Option<String>,
    pub circuit_color: Option<String>,
    pub fence_id: Option<String>,
}

#[derive(Serialize)]
pub struct Circuit {
    pub name: String,
    pub color: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceType {
    pub kind: &'static str,
    pub group: &'static str,
    pub wall_mounted: bool,
    pub fence_mountable: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub devices: Vec<Device>,
    pub circuits: Vec<Circuit>,
    pub device_types: Vec<DeviceType>,
    pub circuit_palette: &'static [&'static str],
    pub routes: Vec<routes::Route>,
    pub route_legend: routes::Legend,
}

pub fn scene(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Scene, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let items = match &floor.installations {
        Field::Value(items) => items.as_slice(),
        _ => &[],
    };
    let devices = devices::on_floor(project.source(), floor_id)?
        .into_iter()
        .filter_map(|device| {
            let item = items.iter().find(|item| item.id == device.id)?;
            if !phase.includes(&item.phase) {
                return None;
            }
            let group = match device.kind.group {
                Group::Power => "power",
                Group::Lighting => "lighting",
                Group::Data => "data",
                Group::Controls => "controls",
            };
            let (rendered_x_mm, rendered_y_mm) = device
                .fence_rendered_mm
                .unwrap_or((device.x_mm, device.y_mm));
            Some(Device {
                id: device.id,
                kind: device.kind.kind,
                group,
                phase: match &item.phase {
                    Field::Value(value) => value.clone(),
                    _ => "existing".into(),
                },
                count: match &item.count {
                    Field::Value(value) => Some(*value),
                    _ => None,
                },
                x_mm: device.x_mm,
                y_mm: device.y_mm,
                rendered_x_mm,
                rendered_y_mm,
                z_mm: device.z_mm,
                angle_deg: device.angle_deg,
                width_mm: device.width_mm,
                depth_mm: device.depth_mm,
                height_mm: device.height_mm,
                mount: device.mount,
                circuit: device.circuit,
                circuit_color: device.circuit_color,
                fence_id: device.fence_id,
            })
        })
        .collect();
    let circuits = circuits::names(project.source())
        .into_iter()
        .map(|name| Circuit {
            color: circuits::color(project.source(), &name).map(str::to_owned),
            name,
        })
        .collect();
    Ok(Scene {
        floor_id: floor_id.into(),
        phase_view: phase.as_str(),
        devices,
        circuits,
        device_types: model::DEVICE_KINDS
            .iter()
            .filter_map(|name| model::kind(name))
            .map(|kind| DeviceType {
                kind: kind.kind,
                group: match kind.group {
                    Group::Power => "power",
                    Group::Lighting => "lighting",
                    Group::Data => "data",
                    Group::Controls => "controls",
                },
                wall_mounted: kind.wall_mounted,
                fence_mountable: kind.fence_mountable,
            })
            .collect(),
        circuit_palette: &circuits::PALETTE,
        routes: routes::scene(project, floor_id, phase)?
            .routes
            .into_iter()
            .filter(|route| route.system == "electricity")
            .collect(),
        route_legend: routes::legend(project, phase)?,
    })
}
