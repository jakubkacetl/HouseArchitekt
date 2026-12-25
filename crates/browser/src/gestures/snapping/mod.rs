//! Výběr bodu nad odkrytými hranami v měřítku CSS pixelů.
use architecture::dimensions::faces::{Edge, PlanPoint};

fn projection(p: PlanPoint, e: &Edge) -> PlanPoint {
    let d = e.a.to(e.b);
    e.a.step(d, (e.a.to(p).dot(d) / d.dot(d)).clamp(0., 1.))
}

pub fn target(
    p: PlanPoint,
    scale: f64,
    start: Option<PlanPoint>,
    edges: &[Edge],
) -> Option<PlanPoint> {
    let radius = 10. / scale;
    let mut best = None;
    let mut distance = radius;
    let mut corner = None;
    let mut near = 5. / scale;
    for e in edges {
        let q = projection(p, e);
        let d = p.to(q).len();
        if d < distance {
            distance = d;
            best = Some((q, e));
        }
        for end in [e.a, e.b] {
            let d = p.to(end).len();
            if d < near {
                near = d;
                corner = Some(end)
            }
        }
    }
    let (q, e) = best?;
    if let Some(c) = corner.filter(|_| near <= distance + 3. / scale) {
        return Some(c);
    }
    if let (Some(a), Some(thickness)) = (start, e.thickness) {
        let u = e.a.to(e.b).unit();
        if (u.cross(e.a.to(a)).abs() - thickness).abs() < 1. {
            let aligned = projection(a, e);
            if a.to(aligned).dot(u).abs() < 0.0001 && p.to(aligned).len() < radius {
                return Some(aligned);
            }
        }
    }
    Some(q)
}
