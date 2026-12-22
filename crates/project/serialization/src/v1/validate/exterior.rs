use super::{distance, finite, point, schema, Ids, Object, ValidationError};
use schema::Point;

const TOLERANCE: f64 = 0.00001;
const EDGE_TOLERANCE: f64 = 1e-8;

pub(super) fn floor<'a>(
    floor: &'a schema::Floor,
    ids: &mut Ids<'a>,
) -> Result<(), ValidationError> {
    let object = Object(&floor.id);
    for fence in object.items("fences", &floor.fences, 300)? {
        ids.add("fence", &fence.id)?;
        let object = Object(&fence.id);
        let length = distance(&fence.a, &fence.b);
        object.check(
            "geometry",
            point(&fence.a)
                && point(&fence.b)
                && length >= 0.1 - EDGE_TOLERANCE
                && finite(fence.thickness, 0.03, 2.0)
                && finite(fence.height, 0.1, 10.0),
        )?;
        object.size("gates", fence.gates.len(), 0, 30)?;
        for (index, gate) in fence.gates.iter().enumerate() {
            ids.add("gate", &gate.id)?;
            let object = Object(&gate.id);
            let (start, end) = gate_edges(gate);
            object.check("type", matches!(gate.kind.as_str(), "gate" | "wicket"))?;
            object.check(
                "geometry",
                finite(gate.offset, 0.0, length.min(3000.0))
                    && finite(gate.width, 0.3, 30.0)
                    && finite(gate.height, 0.1, fence.height)
                    && start >= -TOLERANCE
                    && end <= length + TOLERANCE,
            )?;
            object.check(
                "overlap",
                !fence.gates[..index]
                    .iter()
                    .any(|other| overlaps((start, end), gate_edges(other))),
            )?;
        }
    }

    for outdoor in object.items("outdoor", &floor.outdoor, 200)? {
        ids.add("outdoor", &outdoor.id)?;
        let object = Object(&outdoor.id);
        let lawn = outdoor.kind == "lawn";
        object.check(
            "kind",
            lawn || matches!(outdoor.kind.as_str(), "driveway" | "sidewalk"),
        )?;
        let points = &outdoor.points;
        object.size("points", points.len(), if lawn { 3 } else { 2 }, 80)?;
        object.check(
            "points",
            points.iter().all(point)
                && points
                    .windows(2)
                    .all(|pair| distance(&pair[0], &pair[1]) >= 0.05 - EDGE_TOLERANCE),
        )?;
        if lawn {
            object.check("points", valid_lawn(points))?;
        } else {
            object.check(
                "width",
                finite(*object.required("width", &outdoor.width)?, 0.1, 50.0),
            )?;
        }
    }
    Ok(())
}

fn gate_edges(gate: &schema::Gate) -> (f64, f64) {
    (
        gate.offset - gate.width / 2.0,
        gate.offset + gate.width / 2.0,
    )
}

fn overlaps((a, b): (f64, f64), (c, d): (f64, f64)) -> bool {
    a < d - TOLERANCE && c < b - TOLERANCE
}

pub(super) fn mount_fits(point: &Point, fence: &schema::Fence, width: f64) -> bool {
    let length = distance(&fence.a, &fence.b);
    let (offset, separation) = nearest(point, &fence.a, &fence.b);
    let span = (offset - width / 2.0, offset + width / 2.0);
    separation <= TOLERANCE
        && span.0 >= -TOLERANCE
        && span.1 <= length + TOLERANCE
        && !fence
            .gates
            .iter()
            .any(|gate| overlaps(span, gate_edges(gate)))
}

fn nearest(p: &Point, a: &Point, b: &Point) -> (f64, f64) {
    let length = distance(a, b);
    if length == 0.0 {
        return (0.0, distance(p, a));
    }
    let x = (b.x - a.x) / length;
    let y = (b.y - a.y) / length;
    let offset = ((p.x - a.x) * x + (p.y - a.y) * y).clamp(0.0, length);
    (
        offset,
        (p.x - (a.x + x * offset)).hypot(p.y - (a.y + y * offset)),
    )
}

fn turn(a: &Point, b: &Point, c: &Point) -> f64 {
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
}

fn crosses(a: &Point, b: &Point, c: &Point, d: &Point) -> bool {
    let crosses_axis = |u: f64, v: f64| (u > 1e-9 && v < -1e-9) || (v > 1e-9 && u < -1e-9);
    let touches = |p, a, b| nearest(p, a, b).1 < EDGE_TOLERANCE;
    (crosses_axis(turn(a, b, c), turn(a, b, d)) && crosses_axis(turn(c, d, a), turn(c, d, b)))
        || touches(a, c, d)
        || touches(b, c, d)
        || touches(c, a, b)
        || touches(d, a, b)
}

fn valid_lawn(points: &[Point]) -> bool {
    let count = points.len();
    if distance(&points[0], &points[count - 1]) < 0.05 - EDGE_TOLERANCE {
        return false;
    }
    let mut area = 0.0;
    for i in 0..count {
        let a = &points[i];
        let b = &points[(i + 1) % count];
        let c = &points[(i + 2) % count];
        area += turn(&points[0], a, b) / 2.0;
        if nearest(c, a, b).1 < EDGE_TOLERANCE || nearest(a, b, c).1 < EDGE_TOLERANCE {
            return false;
        }
        for j in i + 2..count {
            if i == 0 && j == count - 1 {
                continue;
            }
            if crosses(a, b, &points[j], &points[(j + 1) % count]) {
                return false;
            }
        }
    }
    area.abs() >= EDGE_TOLERANCE && can_partition_lawn(points, area)
}

fn can_partition_lawn(points: &[Point], area: f64) -> bool {
    let mut outline: Vec<_> = points.iter().collect();
    if area < 0.0 {
        outline.reverse();
    }
    let count = outline.len();
    let mut polygon: Vec<_> = (0..count)
        .filter(|&i| {
            turn(
                outline[(i + count - 1) % count],
                outline[i],
                outline[(i + 1) % count],
            )
            .abs()
                > 1e-9
        })
        .map(|i| outline[i])
        .collect();
    let vertices = |polygon: &[&Point], i: usize| {
        (
            (i + polygon.len() - 1) % polygon.len(),
            (i + 1) % polygon.len(),
        )
    };
    if polygon.iter().enumerate().all(|(i, b)| {
        let (previous, next) = vertices(&polygon, i);
        turn(polygon[previous], b, polygon[next]) >= 0.0
    }) {
        return true;
    }
    while polygon.len() > 3 {
        let ear = (0..polygon.len()).find(|&i| {
            let (previous, next) = vertices(&polygon, i);
            let (a, b, c) = (polygon[previous], polygon[i], polygon[next]);
            turn(a, b, c) > 1e-9
                && !polygon.iter().enumerate().any(|(j, p)| {
                    j != previous
                        && j != i
                        && j != next
                        && turn(a, b, p) >= -1e-9
                        && turn(b, c, p) >= -1e-9
                        && turn(c, a, p) >= -1e-9
                })
        });
        let Some(ear) = ear else { return false };
        polygon.remove(ear);
    }
    true
}
