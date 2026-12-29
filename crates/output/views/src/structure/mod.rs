//! Odvozené stavební úseky nad stejným pracovním projektem v1.
use architecture::rooms::Phase;
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

#[derive(Serialize)]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
#[derive(Serialize)]
pub struct Segment {
    pub a: Point,
    pub b: Point,
}
#[derive(Serialize)]
pub struct Beam {
    pub id: String,
    pub segments: Vec<Segment>,
    pub width_mm: f64,
    pub height_mm: f64,
    pub bottom_mm: f64,
    pub top_mm: f64,
    pub reference: &'static str,
    pub room_anchor: Option<Point>,
    pub error: Option<&'static str>,
}
fn point(p: architecture::dimensions::faces::PlanPoint) -> Point {
    Point {
        x_mm: p.0,
        y_mm: p.1,
    }
}

pub fn beams(project: &WorkingProject, floor_id: &str, phase: Phase) -> Result<Vec<Beam>, String> {
    structure::beams::layouts(project, floor_id, phase).map(|layouts| {
        layouts
            .into_iter()
            .map(|beam| Beam {
                id: beam.id,
                segments: beam
                    .segments
                    .into_iter()
                    .map(|segment| Segment {
                        a: point(segment.a),
                        b: point(segment.b),
                    })
                    .collect(),
                width_mm: beam.width_mm,
                height_mm: beam.height_mm,
                bottom_mm: beam.bottom_mm,
                top_mm: beam.top_mm,
                reference: beam.reference,
                room_anchor: beam.room_anchor.map(point),
                error: beam.error,
            })
            .collect()
    })
}

#[derive(Serialize)]
pub struct Flue {
    pub center: Point,
    pub radius_mm: f64,
}
#[derive(Serialize)]
pub struct Chimney {
    pub id: String,
    pub floor_id: String,
    pub outline: Vec<Point>,
    pub flues: Vec<Flue>,
    pub bottom_mm: f64,
    pub top_mm: f64,
}
#[derive(Serialize)]
pub struct Cutout {
    pub chimney_id: String,
    pub outline: Vec<Point>,
}
#[derive(Serialize)]
pub struct ChimneyScene {
    pub floor_id: String,
    pub chimneys: Vec<Chimney>,
    pub floor_cutouts: Vec<Cutout>,
    pub ceiling_cutouts: Vec<Cutout>,
}

pub fn chimneys(project: &WorkingProject, floor_id: &str) -> Result<ChimneyScene, String> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let z = floor.z.value();
    let ceiling = architecture::levels::ceiling_level(floor).value();
    let thickness = architecture::levels::ceiling_thickness(floor).value();
    let next = project
        .building()
        .floors
        .iter()
        .filter(|other| other.z.value() > z)
        .min_by(|a, b| a.z.value().total_cmp(&b.z.value()));
    let (ceiling_bottom, ceiling_top) = if thickness > 0.0 {
        (ceiling, ceiling + thickness)
    } else if let Some(next) = next.filter(|next| (next.z.value() - ceiling).abs() < 1.0) {
        (next.z.value() - 140.0, next.z.value())
    } else {
        (
            ceiling,
            next.filter(|next| next.z.value() > ceiling)
                .map_or(ceiling + 140.0, |next| {
                    (ceiling + 140.0).min(next.z.value())
                }),
        )
    };
    let make_cut = |bottom, top| {
        structure::chimneys::cutouts(project, bottom, top)
            .into_iter()
            .map(|cut| Cutout {
                chimney_id: cut.chimney_id,
                outline: cut.outline.into_iter().map(point).collect(),
            })
            .collect()
    };
    Ok(ChimneyScene {
        floor_id: floor_id.into(),
        chimneys: structure::chimneys::on_floor(project, floor_id)?
            .into_iter()
            .map(|item| Chimney {
                id: item.id,
                floor_id: item.floor_id,
                outline: item.outline.into_iter().map(point).collect(),
                flues: item
                    .flues
                    .into_iter()
                    .map(|flue| Flue {
                        center: point(flue.center),
                        radius_mm: flue.radius_mm,
                    })
                    .collect(),
                bottom_mm: item.bottom_mm,
                top_mm: item.top_mm,
            })
            .collect(),
        floor_cutouts: make_cut(z - 140.0, z),
        ceiling_cutouts: make_cut(ceiling_bottom, ceiling_top),
    })
}
