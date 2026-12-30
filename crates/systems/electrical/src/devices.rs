//! Čtecí elektroprvek odvozený z v1, včetně společné polohy na plotě.
use crate::{circuits, geometry, model};
use exterior::fences::{self, Point};
use serialization::v1::schema::{self, Field};

#[derive(Clone, Debug)]
pub struct Device {
    pub id: String,
    pub floor_id: String,
    pub kind: model::Type,
    pub x_mm: f64,
    pub y_mm: f64,
    pub z_mm: f64,
    pub angle_deg: f64,
    pub width_mm: f64,
    pub depth_mm: f64,
    pub height_mm: f64,
    pub mount: Option<String>,
    pub circuit: Option<String>,
    pub circuit_color: Option<String>,
    pub fence_id: Option<String>,
    pub fence_rendered_mm: Option<(f64, f64)>,
}

pub fn on_floor(project: &schema::Project, floor_id: &str) -> Result<Vec<Device>, String> {
    let floor = project
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let Field::Value(items) = &floor.installations else {
        return Ok(Vec::new());
    };
    let mut result = Vec::new();
    for item in items.iter().filter(|item| item.system == "electricity") {
        let Some(kind) = model::kind(&item.kind).filter(|kind| kind.shape == model::Shape::Device)
        else {
            continue;
        };
        let Field::Value(point) = &item.p else {
            return Err("Elektroprvku chybí poloha.".into());
        };
        let (width, depth, height) =
            geometry::size(item).ok_or("Neplatná velikost elektroprvku.")?;
        let fence_rendered_mm = if let Field::Value(fence_id) = &item.fence_id {
            let fences = match &floor.fences {
                Field::Value(fences) => fences.as_slice(),
                _ => &[],
            };
            let fence = fences
                .iter()
                .find(|fence| &fence.id == fence_id)
                .ok_or("Chybí plot zařízení.")?;
            let proposal = fences::propose_reposition_with_routes(
                floor,
                fence,
                Point::from(&fence.a),
                Point::from(&fence.b),
            )
            .map_err(|error| format!("Neplatné uchycení zařízení: {error:?}"))?;
            proposal
                .devices
                .iter()
                .find(|pose| pose.id == item.id)
                .map(|pose| (pose.rendered.x * 1000.0, pose.rendered.y * 1000.0))
        } else {
            None
        };
        let circuit = match &item.circuit {
            Field::Value(value) => Some(value.clone()),
            _ => None,
        };
        result.push(Device {
            id: item.id.clone(),
            floor_id: floor.id.clone(),
            kind,
            x_mm: point.x * 1000.0,
            y_mm: point.y * 1000.0,
            z_mm: (floor.z
                + match &item.mount_height {
                    Field::Value(value) => *value,
                    _ => geometry::default_height_m(item),
                })
                * 1000.0,
            angle_deg: geometry::angle(item),
            width_mm: width * 1000.0,
            depth_mm: depth * 1000.0,
            height_mm: height * 1000.0,
            mount: match &item.mount {
                Field::Value(value) => Some(value.clone()),
                _ => None,
            },
            circuit_color: circuit
                .as_deref()
                .and_then(|name| circuits::color(project, name))
                .map(str::to_owned),
            circuit,
            fence_id: match &item.fence_id {
                Field::Value(value) => Some(value.clone()),
                _ => None,
            },
            fence_rendered_mm,
        });
    }
    Ok(result)
}
