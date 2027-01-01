//! Pohled na ramena a otvory deskou z aktuálního v1 projektu.
use architecture::stairs;
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

#[derive(Serialize)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
impl From<architecture::dimensions::faces::PlanPoint> for Point {
    fn from(value: architecture::dimensions::faces::PlanPoint) -> Self {
        Self {
            x_mm: value.0,
            y_mm: value.1,
        }
    }
}

#[derive(Serialize)]
pub struct Flight {
    pub id: String,
    pub to_floor_id: String,
    pub to_floor_name: String,
    pub a: Point,
    pub b: Point,
    pub width_mm: f64,
    pub rises: u32,
    pub rise_mm: f64,
    pub riser_mm: f64,
    pub tread_mm: f64,
    pub angle_degrees: f64,
    pub ceiling_cutout: Vec<Point>,
}

#[derive(Serialize)]
pub struct Layout {
    pub floor_id: String,
    pub z_mm: f64,
    pub outgoing: Vec<Flight>,
    pub floor_cutouts: Vec<Vec<Point>>,
}

pub fn layout(project: &WorkingProject, floor_id: &str) -> Result<Layout, String> {
    let model = stairs::layout(project, floor_id)?;
    Ok(Layout {
        floor_id: model.floor_id,
        z_mm: model.z_mm,
        outgoing: model
            .outgoing
            .into_iter()
            .map(|flight| Flight {
                id: flight.id,
                to_floor_id: flight.to_floor_id,
                to_floor_name: flight.to_floor_name,
                a: flight.a.into(),
                b: flight.b.into(),
                width_mm: flight.width_mm,
                rises: flight.rises,
                rise_mm: flight.rise_mm,
                riser_mm: flight.riser_mm,
                tread_mm: flight.tread_mm,
                angle_degrees: flight.angle_degrees,
                ceiling_cutout: flight.cutout.into_iter().map(Into::into).collect(),
            })
            .collect(),
        floor_cutouts: model
            .floor_cutouts
            .into_iter()
            .map(|polygon| polygon.into_iter().map(Into::into).collect())
            .collect(),
    })
}
