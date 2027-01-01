//! Odkryté hrany sjednocení profilů zdí. Vzdálenosti jsou v mm.
use serialization::v1::decode::building::{Point, Wall};

const EPS: f64 = 0.0001;
const RATIO: f64 = 1e-7;

#[derive(Clone, Copy, Debug)]
pub struct PlanPoint(pub f64, pub f64);
impl From<Point> for PlanPoint {
    fn from(p: Point) -> Self {
        Self(p.x.value(), p.y.value())
    }
}
impl PlanPoint {
    pub fn to(self, b: Self) -> Self {
        Self(b.0 - self.0, b.1 - self.1)
    }
    pub fn step(self, u: Self, t: f64) -> Self {
        Self(self.0 + t * u.0, self.1 + t * u.1)
    }
    pub fn dot(self, b: Self) -> f64 {
        self.0 * b.0 + self.1 * b.1
    }
    pub fn cross(self, b: Self) -> f64 {
        self.0 * b.1 - self.1 * b.0
    }
    pub fn len(self) -> f64 {
        self.0.hypot(self.1)
    }
    pub fn unit(self) -> Self {
        let n = self.len();
        Self(self.0 / n, self.1 / n)
    }
    fn normal(self) -> Self {
        Self(-self.1, self.0)
    }
}

pub struct Edge {
    pub a: PlanPoint,
    pub b: PlanPoint,
    /// Jen podélný líc může mít protější líc.
    pub thickness: Option<f64>,
}
struct Profile {
    a: PlanPoint,
    b: PlanPoint,
    u: PlanPoint,
    half: f64,
}
impl Profile {
    fn rect(&self, l: f64, r: f64) -> Vec<PlanPoint> {
        let at = |x, y| self.a.step(self.u, x).step(self.u.normal(), y);
        let h = self.half;
        vec![at(l, -h), at(r, -h), at(r, h), at(l, h)]
    }
}

fn joint(
    i: usize,
    node: PlanPoint,
    own: PlanPoint,
    walls: &[Profile],
    joints: &mut Vec<Vec<PlanPoint>>,
) -> bool {
    let mut rays = vec![(own, walls[i].half)];
    let mut owner = true;
    for (j, w) in walls.iter().enumerate() {
        if i == j {
            continue;
        }
        let delta = w.a.to(node);
        let ray = if delta.len() < EPS {
            w.u
        } else if w.b.to(node).len() < EPS {
            w.b.to(w.a).unit()
        } else {
            if delta.dot(w.u) > 0. && w.b.to(node).dot(w.u) < 0. && w.u.cross(delta).abs() < EPS {
                return true;
            }
            continue;
        };
        owner &= i < j;
        rays.push((ray, w.half));
    }
    if rays.iter().all(|(u, _)| own.dot(*u) > 1. - RATIO) {
        return false;
    }
    if !owner {
        return true;
    }
    rays.sort_by(|(a, _), (b, _)| a.1.atan2(a.0).total_cmp(&b.1.atan2(b.0)));
    for k in 0..rays.len() {
        let (u, h) = rays[(k + 1) % rays.len()];
        let (v, g) = rays[k];
        let det = u.cross(v);
        if det <= RATIO {
            continue;
        }
        let a = node.step(u.normal(), -h);
        let b = node.step(v.normal(), g);
        let m = a.step(u, a.to(b).cross(v) / det);
        // Konvexní obal v kladné orientaci, i pro nestejně široké zdi.
        let mut points = vec![node, b, a];
        if node.to(m).len() <= 4. * h.max(g) {
            points.push(m)
        }
        points.sort_by(|p, q| p.0.total_cmp(&q.0).then(p.1.total_cmp(&q.1)));
        let mut hull = Vec::<PlanPoint>::new();
        for _ in 0..2 {
            let start = hull.len();
            for &p in &points {
                while hull.len() >= start + 2 {
                    let n = hull.len();
                    if hull[n - 2].to(hull[n - 1]).cross(hull[n - 1].to(p)) > 0. {
                        break;
                    }
                    hull.pop();
                }
                hull.push(p);
            }
            hull.pop();
            points.reverse();
        }
        if hull.len() >= 3 {
            joints.push(hull)
        }
        break;
    }
    true
}
fn sides(poly: &[PlanPoint]) -> impl Iterator<Item = (PlanPoint, PlanPoint)> + '_ {
    poly.iter()
        .copied()
        .zip(poly.iter().copied().cycle().skip(1))
}

// Oříznutí úsečky polorovinami sousedního konvexního profilu.
fn covered(a: PlanPoint, b: PlanPoint, other: &[PlanPoint], first: bool) -> Option<(f64, f64)> {
    let (mut lo, mut hi) = (0f64, 1f64);
    for (p, q) in sides(other) {
        let u = p.to(q).unit();
        let from = u.cross(p.to(a));
        let to = u.cross(p.to(b));
        if from.abs() <= EPS && to.abs() <= EPS {
            if first && u.dot(a.to(b)) > 0. {
                return None;
            }
        } else if from < -EPS && to < -EPS {
            return None;
        } else if from < -EPS {
            lo = lo.max(from / (from - to))
        } else if to < -EPS {
            hi = hi.min(from / (from - to))
        }
        if hi - lo < RATIO {
            return None;
        }
    }
    Some((lo, hi))
}

pub fn exposed(walls: &[Wall]) -> Vec<Edge> {
    let profiles: Vec<_> = walls
        .iter()
        .map(|w| {
            let a = PlanPoint::from(w.a);
            let b = PlanPoint::from(w.b);
            Profile {
                a,
                b,
                u: a.to(b).unit(),
                half: w.thickness.value() / 2.,
            }
        })
        .collect();
    let mut regions = Vec::new();
    let mut joints = Vec::new();
    for (i, w) in profiles.iter().enumerate() {
        let left = if joint(i, w.a, w.u, &profiles, &mut joints) {
            0.
        } else {
            -w.half
        };
        let right = w.a.to(w.b).len()
            + if joint(i, w.b, w.b.to(w.a).unit(), &profiles, &mut joints) {
                0.
            } else {
                w.half
            };
        regions.push(w.rect(left, right));
    }
    regions.extend(joints);
    let mut result = Vec::new();
    for (i, poly) in regions.iter().enumerate() {
        for (k, (a, b)) in sides(poly).enumerate() {
            let mut spans: Vec<_> = regions
                .iter()
                .enumerate()
                .filter(|(j, _)| *j != i)
                .filter_map(|(j, other)| covered(a, b, other, i < j))
                .collect();
            spans.sort_by(|x, y| x.0.total_cmp(&y.0));
            let mut start = 0f64;
            for (lo, hi) in spans.into_iter().chain([(1., 1.)]) {
                if lo - start > RATIO {
                    result.push(Edge {
                        a: a.step(a.to(b), start),
                        b: a.step(a.to(b), lo),
                        thickness: profiles.get(i).filter(|_| k % 2 == 0).map(|w| 2. * w.half),
                    });
                }
                start = start.max(hi);
            }
        }
    }

    // Při shodné vzdálenosti mají přednost líce zdí. Každá část otvoru
    // má vlastní uzavřený obrys včetně společné hrany sousedních částí.
    for (wall, profile) in walls.iter().zip(&profiles) {
        for opening in &wall.openings {
            for part in &opening.parts {
                let outline = profile.rect(part.left.value(), part.right.value());
                result.extend(sides(&outline).map(|(a, b)| Edge {
                    a,
                    b,
                    thickness: None,
                }));
            }
        }
    }
    result
}
