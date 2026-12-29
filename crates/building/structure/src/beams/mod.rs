//! Přímé i místnostní trámy. Geometrie se vždy odvozuje z aktuálních zdí.
pub mod commands;
use architecture::{
    dimensions::faces::PlanPoint,
    levels,
    rooms::{self, Phase},
};
use serialization::v1::{
    decode::{Floor, WorkingProject},
    schema::{self, Field},
};

const LIMIT: usize = 300;

#[derive(Clone, Copy, Debug)]
pub struct Segment {
    pub a: PlanPoint,
    pub b: PlanPoint,
}

#[derive(Clone, Debug)]
pub struct Layout {
    pub id: String,
    pub segments: Vec<Segment>,
    pub width_mm: f64,
    pub height_mm: f64,
    pub bottom_mm: f64,
    pub top_mm: f64,
    pub reference: &'static str,
    pub room_anchor: Option<PlanPoint>,
    pub error: Option<&'static str>,
}

fn visible(phase: &Field<String>, view: Phase) -> bool {
    !matches!((view, phase), (Phase::Before, Field::Value(value)) if value == "new")
        && !matches!((view, phase), (Phase::After, Field::Value(value)) if value == "removed")
}

/// Horní líc `upperFloor` sleduje hotovou podlahu nejbližšího vyššího podlaží.
/// Bez vyššího podlaží použije horní líc skladby stropu, jako původní JS.
pub fn elevations(
    project: &WorkingProject,
    floor: &Floor,
    beam: &schema::Beam,
) -> (f64, f64, &'static str) {
    let offset = beam.level * 1000.0;
    if matches!(&beam.vertical_reference, Field::Value(value) if value == "upperFloor") {
        let upper = project
            .building()
            .floors
            .iter()
            .filter(|candidate| candidate.z.value() > floor.z.value())
            .min_by(|a, b| a.z.value().total_cmp(&b.z.value()));
        let top = upper.map_or_else(
            || levels::assembly_top(floor).value(),
            |upper| upper.z.value(),
        ) + offset;
        (top - beam.height * 1000.0, top, "upperFloor")
    } else {
        let bottom = levels::ceiling_level(floor).value() + offset;
        (bottom, bottom + beam.height * 1000.0, "ceiling")
    }
}

fn dot(a: PlanPoint, b: PlanPoint) -> f64 {
    a.0 * b.0 + a.1 * b.1
}
fn world(axis: PlanPoint, normal: PlanPoint, x: f64, y: f64) -> PlanPoint {
    PlanPoint(axis.0 * x + normal.0 * y, axis.1 * x + normal.1 * y)
}

fn room_segments(
    outline: &[PlanPoint],
    angle_degrees: f64,
    width: f64,
    spacing: f64,
) -> Result<Vec<Segment>, &'static str> {
    let radians = angle_degrees.to_radians();
    let axis = PlanPoint(radians.cos(), radians.sin());
    let normal = PlanPoint(-axis.1, axis.0);
    let local: Vec<_> = outline
        .iter()
        .map(|p| PlanPoint(dot(*p, axis), dot(*p, normal)))
        .collect();
    let low = local.iter().map(|p| p.1).fold(f64::INFINITY, f64::min);
    let high = local.iter().map(|p| p.1).fold(f64::NEG_INFINITY, f64::max);
    let span = high - low;
    if span < width - 0.00001 {
        return Err("Do místnosti se v tomto směru nevejde šířka trámu.");
    }
    let count = ((span - width + 0.00001) / spacing).floor() as usize + 1;
    if count > LIMIT {
        return Err("Zvětšete rozteč; nejvýše 300 trámů.");
    }
    let first = (low + high - (count - 1) as f64 * spacing) / 2.0;
    let mut segments = Vec::new();
    for i in 0..count {
        let y = first + i as f64 * spacing;
        let mut crossings = Vec::new();
        for (a, b) in local.iter().zip(local.iter().cycle().skip(1)) {
            if (a.1 <= y && b.1 > y) || (b.1 <= y && a.1 > y) {
                crossings.push(a.0 + (y - a.1) * (b.0 - a.0) / (b.1 - a.1));
            }
        }
        crossings.sort_by(f64::total_cmp);
        for pair in crossings.chunks_exact(2) {
            if pair[1] - pair[0] >= 99.99 {
                segments.push(Segment {
                    a: world(axis, normal, pair[0], y),
                    b: world(axis, normal, pair[1], y),
                });
            }
        }
        if segments.len() > LIMIT {
            return Err("Zvětšete rozteč; nejvýše 300 trámů.");
        }
    }
    if segments.is_empty() {
        Err("V tomto směru nevznikl žádný úsek trámu.")
    } else {
        Ok(segments)
    }
}

pub fn layouts(
    project: &WorkingProject,
    floor_id: &str,
    phase: Phase,
) -> Result<Vec<Layout>, String> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let source = project
        .source()
        .floors
        .iter()
        .find(|item| item.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let rooms = rooms::derive(project, floor, phase);
    let mut result = Vec::new();
    if let Field::Value(beams) = &source.beams {
        for beam in beams.iter().filter(|beam| visible(&beam.phase, phase)) {
            let (bottom_mm, top_mm, reference) = elevations(project, floor, beam);
            let anchor = match &beam.room_anchor {
                Field::Value(p) => Some(PlanPoint(p.x * 1000.0, p.y * 1000.0)),
                _ => None,
            };
            let (segments, error) = if let Some(anchor) = anchor {
                match rooms
                    .iter()
                    .find(|room| rooms::inside(anchor, &room.outline))
                {
                    Some(room) => match (&beam.angle, &beam.spacing) {
                        (Field::Value(angle), Field::Value(spacing)) => match room_segments(
                            &room.outline,
                            *angle,
                            beam.width * 1000.0,
                            spacing * 1000.0,
                        ) {
                            Ok(segments) => (segments, None),
                            Err(error) => (Vec::new(), Some(error)),
                        },
                        _ => (Vec::new(), Some("Chybí směr nebo rozteč trámů.")),
                    },
                    None => (Vec::new(), Some("Trámy nemají uzavřenou místnost.")),
                }
            } else if let (Field::Value(a), Field::Value(b)) = (&beam.a, &beam.b) {
                (
                    vec![Segment {
                        a: PlanPoint(a.x * 1000.0, a.y * 1000.0),
                        b: PlanPoint(b.x * 1000.0, b.y * 1000.0),
                    }],
                    None,
                )
            } else {
                (Vec::new(), Some("Chybí konce trámu."))
            };
            result.push(Layout {
                id: beam.id.clone(),
                segments,
                width_mm: beam.width * 1000.0,
                height_mm: beam.height * 1000.0,
                bottom_mm,
                top_mm,
                reference,
                room_anchor: anchor,
                error,
            });
        }
    }
    Ok(result)
}
