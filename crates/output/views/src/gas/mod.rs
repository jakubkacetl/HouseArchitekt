//! Plynový pohled nad v1; trasy, legenda a uchycení používají společné pohledy.

use crate::{exterior, routes};
use architecture::rooms::Phase;
use gas::devices;
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub phase: String,
    pub x_mm: f64,
    pub y_mm: f64,
    pub rendered_x_mm: f64,
    pub rendered_y_mm: f64,
    pub angle_rad: f64,
    pub z_mm: f64,
    pub width_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    pub fence_id: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub color: &'static str,
    pub route_dashes: [u32; 4],
    pub devices: Vec<Device>,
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
    // Uchycené body a natočení jsou vypočtené jediným exteriérovým kontraktem.
    let fence_scene = exterior::scene(project, floor_id)?;
    let mut result = Vec::new();
    for item in items
        .iter()
        .filter(|item| devices::device(item) && phase.includes(&item.phase))
    {
        let Field::Value(point) = &item.p else {
            continue;
        };
        let (width, depth, height) =
            devices::dimensions_m(item).ok_or("Neznámý rozměr plynového zařízení.")?;
        let fence_id = match &item.fence_id {
            Field::Value(id) => Some(id.clone()),
            _ => None,
        };
        let pose = fence_id
            .as_ref()
            .and_then(|id| fence_scene.fences.iter().find(|fence| &fence.id == id))
            .and_then(|fence| fence.devices.iter().find(|device| device.id == item.id));
        if fence_id.is_some() && pose.is_none() {
            return Err("Plynové zařízení nemá platné uchycení na plot.".into());
        }
        let z = floor.z
            + match &item.mount_height {
                Field::Value(value) => *value,
                _ => 0.3,
            };
        result.push(Device {
            id: item.id.clone(),
            name: item.name.clone(),
            kind: item.kind.clone(),
            phase: match &item.phase {
                Field::Value(value) => value.clone(),
                _ => "existing".into(),
            },
            x_mm: point.x * 1000.0,
            y_mm: point.y * 1000.0,
            rendered_x_mm: pose.map_or(point.x * 1000.0, |pose| pose.rendered.x_mm),
            rendered_y_mm: pose.map_or(point.y * 1000.0, |pose| pose.rendered.y_mm),
            angle_rad: pose.map_or(0.0, |pose| pose.angle_rad),
            z_mm: z * 1000.0,
            width_mm: width * 1000.0,
            depth_mm: depth * 1000.0,
            height_mm: height * 1000.0,
            fence_id,
        });
    }
    Ok(Scene {
        floor_id: floor_id.into(),
        phase_view: phase.as_str(),
        color: devices::COLOR,
        route_dashes: devices::ROUTE_DASHES,
        devices: result,
        routes: routes::scene(project, floor_id, phase)?
            .routes
            .into_iter()
            .filter(|route| route.system == "gas")
            .collect(),
        route_legend: routes::legend(project, phase)?,
    })
}
