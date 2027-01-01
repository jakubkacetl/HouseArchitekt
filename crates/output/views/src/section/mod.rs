//! Rovinný řez přes potvrzenou stavební scénu T31b, v modelových milimetrech.
use serde::{Deserialize, Serialize};
use serialization::v1::decode::WorkingProject;

use crate::{layers, scene::building};

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Axis {
    X,
    Y,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    pub axis: Axis,
    /// Poloha napříč osou řezu, 0 až 100 % stavebního půdorysu.
    pub position_percent: f64,
    #[serde(default)]
    pub floor_ids: Vec<String>,
    #[serde(flatten)]
    pub layers: layers::Request,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Segment {
    pub floor_id: String,
    pub id: String,
    pub kind: String,
    pub a_mm: [f64; 2],
    pub b_mm: [f64; 2],
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Label {
    pub floor_id: String,
    pub id: String,
    pub text: String,
    pub at_mm: [f64; 2],
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Section {
    pub name: &'static str,
    pub axis: Axis,
    pub position_mm: f64,
    pub phase_view: layers::PhaseView,
    pub segments: Vec<Segment>,
    pub labels: Vec<Label>,
}

fn across(point: building::Vertex, axis: Axis) -> f64 {
    match axis {
        Axis::X => point.1,
        Axis::Y => point.0,
    }
}

fn along(point: building::Vertex, axis: Axis) -> f64 {
    match axis {
        Axis::X => point.0,
        Axis::Y => point.1,
    }
}

fn triangle_cut(
    triangle: [building::Vertex; 3],
    axis: Axis,
    position: f64,
) -> Option<([f64; 2], [f64; 2])> {
    let mut points = Vec::new();
    for (a, b) in [(0, 1), (1, 2), (2, 0)] {
        let u = triangle[a];
        let v = triangle[b];
        let du = across(u, axis) - position;
        let dv = across(v, axis) - position;
        if du.abs() < 0.000001 && dv.abs() < 0.000001 {
            continue;
        }
        if (du > 0.0 && dv > 0.0) || (du < 0.0 && dv < 0.0) {
            continue;
        }
        let t = du / (du - dv);
        if !(0.0..=1.0).contains(&t) {
            continue;
        }
        let point = [
            along(u, axis) + t * (along(v, axis) - along(u, axis)),
            u.2 + t * (v.2 - u.2),
        ];
        if !points.iter().any(|old: &[f64; 2]| {
            (old[0] - point[0]).abs() < 0.001 && (old[1] - point[1]).abs() < 0.001
        }) {
            points.push(point);
        }
    }
    if points.len() == 2 && (points[0][0] - points[1][0]).hypot(points[0][1] - points[1][1]) > 0.001
    {
        Some((points[0], points[1]))
    } else {
        None
    }
}

pub fn derive(project: &WorkingProject, request: &Request) -> Result<Section, String> {
    if !request.position_percent.is_finite() || !(0.0..=100.0).contains(&request.position_percent) {
        return Err("Poloha řezu musí být mezi 0 a 100 %.".into());
    }
    for id in &request.floor_ids {
        if !project.source().floors.iter().any(|floor| &floor.id == id) {
            return Err(format!("Podlaží {id} neexistuje."));
        }
    }
    let scene = building::scene(
        project,
        &building::Request {
            floor_id: None,
            show_ceilings: true,
            network_systems: None,
            layers: request.layers.clone(),
        },
    )?;
    let meshes: Vec<_> = scene
        .meshes
        .iter()
        .filter(|mesh| request.floor_ids.is_empty() || request.floor_ids.contains(&mesh.floor_id))
        .collect();
    // Půdorysnou mez určují zdi, jinak by exteriér posunul procentuální polohu.
    let walls: Vec<_> = meshes.iter().filter(|mesh| mesh.kind == "wall").collect();
    let vertices: Vec<_> = walls
        .iter()
        .flat_map(|mesh| mesh.triangles.iter().flat_map(|triangle| triangle.iter()))
        .collect();
    if vertices.is_empty() {
        return Err("Pro řez nejsou dostupné viditelné zdi.".into());
    }
    let low = vertices
        .iter()
        .map(|point| across(**point, request.axis))
        .fold(f64::INFINITY, f64::min);
    let high = vertices
        .iter()
        .map(|point| across(**point, request.axis))
        .fold(f64::NEG_INFINITY, f64::max);
    let position = low + (high - low) * request.position_percent / 100.0;
    let mut segments = Vec::new();
    let mut labels = Vec::new();
    for mesh in meshes {
        let cuts: Vec<_> = mesh
            .triangles
            .iter()
            .filter_map(|triangle| triangle_cut(*triangle, request.axis, position))
            .collect();
        if cuts.is_empty() {
            continue;
        }
        for (a, b) in &cuts {
            segments.push(Segment {
                floor_id: mesh.floor_id.clone(),
                id: mesh.id.clone(),
                kind: mesh.kind.into(),
                a_mm: *a,
                b_mm: *b,
            });
        }
        if mesh.kind == "lintel" {
            let top = cuts
                .iter()
                .flat_map(|(a, b)| [a[1], b[1]])
                .fold(f64::NEG_INFINITY, f64::max);
            let left = cuts
                .iter()
                .flat_map(|(a, b)| [a[0], b[0]])
                .fold(f64::INFINITY, f64::min);
            let right = cuts
                .iter()
                .flat_map(|(a, b)| [a[0], b[0]])
                .fold(f64::NEG_INFINITY, f64::max);
            labels.push(Label {
                floor_id: mesh.floor_id.clone(),
                id: mesh.id.clone(),
                text: format!("{} · horní hrana {:.0} mm", mesh.id, top),
                at_mm: [(left + right) / 2.0, top],
            });
        }
    }
    Ok(Section {
        name: "Řez A–A",
        axis: request.axis,
        position_mm: position,
        phase_view: request.layers.phase_view,
        segments,
        labels,
    })
}
