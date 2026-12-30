//! Odvozený pohled vody a odpadů ze stejného v1 snímku a společných tras.

use crate::routes;
use architecture::rooms::Phase;
use plumbing::{drain, supply};
use serde::Serialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub id: String,
    pub name: String,
    pub system: String,
    pub kind: String,
    pub phase: String,
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
    pub mount_height_mm: Option<f64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pipe {
    /// Společná geometrie T22/T23 obsahuje skutečné body Z, délky, stav vazeb a zámky.
    pub route: routes::Route,
    pub point_heights_mm: Option<Vec<Option<f64>>>,
    pub slope_percent: Option<f64>,
    pub invert_mm: Option<f64>,
    pub size_mm: Option<u32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene {
    pub floor_id: String,
    pub phase_view: &'static str,
    pub devices: Vec<Device>,
    pub pipes: Vec<Pipe>,
    /// Jedna legenda všech profesí a pater; voda ani odpad ji nepřepisují.
    pub route_legend: routes::Legend,
}

fn value<T: Copy>(field: &Field<T>) -> Option<T> {
    match field {
        Field::Value(value) => Some(*value),
        _ => None,
    }
}

fn phase(item: &schema::Installation) -> String {
    match &item.phase {
        Field::Value(value) => value.clone(),
        _ => "existing".into(),
    }
}

pub fn scene(project: &WorkingProject, floor_id: &str, selected: Phase) -> Result<Scene, String> {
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
    for item in items.iter().filter(|item| selected.includes(&item.phase)) {
        if !supply::device(item) && !drain::device(item) {
            continue;
        }
        let Field::Value(point) = &item.p else {
            continue;
        };
        let z_mm = plumbing::device_z_mm(item, floor.z).ok_or("Neplatná výška zařízení.")?;
        devices.push(Device {
            id: item.id.clone(),
            name: item.name.clone(),
            system: item.system.clone(),
            kind: item.kind.clone(),
            phase: phase(item),
            x_mm: point.x * 1000.0,
            y_mm: point.y * 1000.0,
            z_mm,
            mount_height_mm: value(&item.mount_height).map(|height| height * 1000.0),
        });
    }
    let pipes = routes::scene(project, floor_id, selected)?
        .routes
        .into_iter()
        .filter(|route| matches!(route.system.as_str(), "water" | "drain"))
        .map(|route| {
            let item = items
                .iter()
                .find(|item| item.id == route.id)
                .ok_or("Trasa v původním podlaží chybí.")?;
            let point_heights_mm = match &item.point_heights {
                Field::Value(heights) => Some(
                    heights
                        .iter()
                        .map(|height| height.map(|z| z * 1000.0))
                        .collect(),
                ),
                _ => None,
            };
            Ok(Pipe {
                route,
                point_heights_mm,
                slope_percent: drain::slope_percent(item),
                invert_mm: value(&item.invert).map(|invert| invert * 1000.0),
                size_mm: value(&item.size),
            })
        })
        .collect::<Result<Vec<_>, String>>()?;
    Ok(Scene {
        floor_id: floor_id.into(),
        phase_view: selected.as_str(),
        devices,
        pipes,
        route_legend: routes::legend(project, selected)?,
    })
}
