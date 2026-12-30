//! Odvozená radiátorová scéna; rozměry počítá heating, body a legenda routes.

use crate::routes;
use architecture::rooms::Phase;
use heating::radiators::{self, Kind};
use serde::Serialize;
use serialization::v1::{decode::WorkingProject, schema::Field};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub id: String,
    pub name: String,
    pub kind: &'static str,
    pub phase: String,
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
    pub angle_deg: f64,
    pub length_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    pub watts: Option<u32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub color: &'static str,
    pub return_color: &'static str,
    pub devices: Vec<Device>,
    pub routes: Vec<routes::Route>,
    /// Společná T řada radiátorů a podlahovky vzniká před filtrem fáze.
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
    let mut devices = Vec::new();
    for item in items
        .iter()
        .filter(|item| radiators::device(item) && phase.includes(&item.phase))
    {
        let geometry = radiators::geometry(item, floor.z)
            .ok_or("Neplatná geometrie radiátoru nebo rozdělovače.")?;
        devices.push(Device {
            id: item.id.clone(),
            name: item.name.clone(),
            kind: match geometry.kind {
                Kind::Radiator => "radiator",
                Kind::Manifold => "manifold",
                _ => unreachable!(),
            },
            phase: match &item.phase {
                Field::Value(value) => value.clone(),
                _ => "existing".into(),
            },
            x_mm: geometry.x_mm,
            y_mm: geometry.y_mm,
            z_mm: geometry.z_mm,
            angle_deg: geometry.angle_deg,
            length_mm: geometry.length_mm,
            depth_mm: geometry.depth_mm,
            height_mm: geometry.height_mm,
            watts: geometry.watts,
        });
    }
    Ok(Scene {
        floor_id: floor_id.into(),
        phase_view: phase.as_str(),
        color: radiators::COLOR,
        return_color: radiators::RETURN_COLOR,
        devices,
        routes: routes::scene(project, floor_id, phase)?
            .routes
            .into_iter()
            .filter(|route| route.system == "radiator")
            .collect(),
        route_legend: routes::legend(project, phase)?,
    })
}
