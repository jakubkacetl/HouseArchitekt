//! Smyčky odvozené při každém čtení ze stejného v1 projektu a T17 obrysu.
use super::{Direction, PointMm};
use crate::underfloor::manifolds;
use architecture::{
    dimensions::faces::PlanPoint,
    rooms::{self, Phase},
};
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Clone, Debug)]
pub struct Circuit {
    pub path: Vec<PointMm>,
    pub supply: Vec<PointMm>,
    pub return_path: Vec<PointMm>,
    pub in_area_mm: f64,
    pub total_mm: f64,
}
#[derive(Clone, Debug)]
pub struct Layout {
    pub outline: Vec<PointMm>,
    pub exclusions: Vec<[PointMm; 4]>,
    pub area_m2: f64,
    pub run_mm: f64,
    pub across_mm: f64,
    pub step_mm: f64,
    pub limit_mm: f64,
    pub circuits: Vec<Circuit>,
}
fn mm(p: &schema::Point) -> PointMm {
    PointMm {
        x_mm: p.x * 1000.0,
        y_mm: p.y * 1000.0,
    }
}
fn plan(p: PointMm) -> PlanPoint {
    PlanPoint(p.x_mm, p.y_mm)
}
fn distance(a: PointMm, b: PointMm) -> f64 {
    (a.x_mm - b.x_mm).hypot(a.y_mm - b.y_mm)
}
fn polygon_area(poly: &[PointMm]) -> f64 {
    poly.iter()
        .zip(poly.iter().cycle().skip(1))
        .map(|(a, b)| a.x_mm * b.y_mm - b.x_mm * a.y_mm)
        .sum::<f64>()
        .abs()
        / 2.0
}
fn clip(poly: &[PointMm], axis_x: bool, value: f64, keep_greater: bool) -> Vec<PointMm> {
    let mut result = Vec::new();
    if poly.is_empty() {
        return result;
    }
    let coordinate = |p: PointMm| if axis_x { p.x_mm } else { p.y_mm };
    for (a, b) in poly.iter().zip(poly.iter().cycle().skip(1)) {
        let da = coordinate(*a) - value;
        let db = coordinate(*b) - value;
        let ain = if keep_greater { da >= 0.0 } else { da <= 0.0 };
        let bin = if keep_greater { db >= 0.0 } else { db <= 0.0 };
        if ain {
            result.push(*a);
        }
        if ain != bin {
            let t = da / (da - db);
            result.push(PointMm {
                x_mm: a.x_mm + (b.x_mm - a.x_mm) * t,
                y_mm: a.y_mm + (b.y_mm - a.y_mm) * t,
            });
        }
    }
    result
}
fn inside_area(p: PointMm, outline: &[PlanPoint], holes: &[[PointMm; 4]]) -> bool {
    rooms::inside(plan(p), outline)
        && !holes.iter().any(|hole| {
            p.x_mm > hole[0].x_mm + 0.001
                && p.x_mm < hole[2].x_mm - 0.001
                && p.y_mm > hole[0].y_mm + 0.001
                && p.y_mm < hole[2].y_mm - 0.001
        })
}
fn cross(a: PointMm, b: PointMm, c: PointMm, d: PointMm) -> Option<f64> {
    let dx = b.x_mm - a.x_mm;
    let dy = b.y_mm - a.y_mm;
    let ex = d.x_mm - c.x_mm;
    let ey = d.y_mm - c.y_mm;
    let den = dx * ey - dy * ex;
    if den.abs() < 1e-8 {
        return None;
    }
    let qx = c.x_mm - a.x_mm;
    let qy = c.y_mm - a.y_mm;
    let t = (qx * ey - qy * ex) / den;
    let u = (qx * dy - qy * dx) / den;
    (t > 0.0 && t < 1.0 && (0.0..=1.0).contains(&u)).then_some(t)
}
fn intervals(
    a: PointMm,
    b: PointMm,
    outline: &[PlanPoint],
    holes: &[[PointMm; 4]],
) -> Vec<(f64, f64)> {
    let mut cuts = vec![0.0, 1.0];
    let vertices: Vec<_> = outline
        .iter()
        .map(|p| PointMm {
            x_mm: p.0,
            y_mm: p.1,
        })
        .collect();
    for poly in std::iter::once(vertices.as_slice()).chain(holes.iter().map(|p| p.as_slice())) {
        for (c, d) in poly.iter().zip(poly.iter().cycle().skip(1)) {
            if let Some(t) = cross(a, b, *c, *d) {
                cuts.push(t)
            }
        }
    }
    cuts.sort_by(f64::total_cmp);
    cuts.dedup_by(|a, b| (*a - *b).abs() < 1e-9);
    cuts.windows(2)
        .filter_map(|pair| {
            let mid = (pair[0] + pair[1]) / 2.0;
            let p = PointMm {
                x_mm: a.x_mm + (b.x_mm - a.x_mm) * mid,
                y_mm: a.y_mm + (b.y_mm - a.y_mm) * mid,
            };
            inside_area(p, outline, holes).then_some((pair[0], pair[1]))
        })
        .collect()
}
fn continuous(a: PointMm, b: PointMm, outline: &[PlanPoint], holes: &[[PointMm; 4]]) -> bool {
    let spans = intervals(a, b, outline, holes);
    spans.first().is_some_and(|p| p.0 < 1e-7)
        && spans.last().is_some_and(|p| p.1 > 1.0 - 1e-7)
        && spans.windows(2).all(|p| p[1].0 - p[0].1 < 1e-7)
}
fn along(p: PointMm, d: Direction) -> f64 {
    if d == Direction::X {
        p.x_mm
    } else {
        p.y_mm
    }
}
fn across(p: PointMm, d: Direction) -> f64 {
    if d == Direction::X {
        p.y_mm
    } else {
        p.x_mm
    }
}
fn at(along: f64, across: f64, d: Direction) -> PointMm {
    if d == Direction::X {
        PointMm {
            x_mm: along,
            y_mm: across,
        }
    } else {
        PointMm {
            x_mm: across,
            y_mm: along,
        }
    }
}

pub fn derive(
    project: &WorkingProject,
    floor_id: &str,
    item: &schema::Installation,
) -> Result<Layout, String> {
    let Field::Value(anchor) = &item.room_anchor else {
        return Err("Topná plocha nemá kotvu místnosti.".into());
    };
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let source_floor = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let phase = if matches!(&item.phase,Field::Value(p) if p=="removed") {
        Phase::Before
    } else {
        Phase::After
    };
    let room = rooms::derive(project, floor, phase)
        .into_iter()
        .find(|r| rooms::inside(PlanPoint(anchor.x * 1000.0, anchor.y * 1000.0), &r.outline))
        .ok_or("Zóna už neleží v uzavřené místnosti.")?;
    let Field::Value(spacing) = item.spacing else {
        return Err("Chybí rozteč.".into());
    };
    let Field::Value(limit) = item.limit else {
        return Err("Chybí limit smyčky.".into());
    };
    let Field::Value(fixed_leads) = item.leads else {
        return Err("Chybí přívody.".into());
    };
    let direction = match &item.direction {
        Field::Value(d) if d == "x" => Direction::X,
        Field::Value(d) if d == "y" => Direction::Y,
        _ => return Err("Neplatný směr řad.".into()),
    };
    if !(50..=500).contains(&spacing)
        || !limit.is_finite()
        || !(1.0..=1000.0).contains(&limit)
        || !fixed_leads.is_finite()
        || !(0.0..=1000.0).contains(&fixed_leads)
    {
        return Err("Neplatná rozteč nebo délka.".into());
    }
    let outline: Vec<_> = room
        .outline
        .iter()
        .map(|p| PointMm {
            x_mm: p.0,
            y_mm: p.1,
        })
        .collect();
    let mut exclusions = Vec::new();
    let mut pieces = vec![outline.clone()];
    if let Field::Value(items) = &item.exclusions {
        for exclusion in items {
            let a = mm(&exclusion.a);
            let b = mm(&exclusion.b);
            let lo = PointMm {
                x_mm: a.x_mm.min(b.x_mm),
                y_mm: a.y_mm.min(b.y_mm),
            };
            let hi = PointMm {
                x_mm: a.x_mm.max(b.x_mm),
                y_mm: a.y_mm.max(b.y_mm),
            };
            let mut remaining = Vec::new();
            for piece in pieces {
                let left = clip(&piece, true, lo.x_mm, false);
                let right = clip(&piece, true, hi.x_mm, true);
                let middle = clip(&clip(&piece, true, lo.x_mm, true), true, hi.x_mm, false);
                let bottom = clip(&middle, false, lo.y_mm, false);
                let top = clip(&middle, false, hi.y_mm, true);
                remaining.extend(
                    [left, right, bottom, top]
                        .into_iter()
                        .filter(|p| p.len() >= 3 && polygon_area(p) > 1e-6),
                );
            }
            pieces = remaining;
            exclusions.push([
                lo,
                PointMm {
                    x_mm: hi.x_mm,
                    y_mm: lo.y_mm,
                },
                hi,
                PointMm {
                    x_mm: lo.x_mm,
                    y_mm: hi.y_mm,
                },
            ]);
        }
    }
    let area: f64 = pieces.iter().map(|p| polygon_area(p)).sum();
    if area < 10_000.0 {
        return Err("Po odečtení výluk nezbyla topná plocha.".into());
    }
    let min = outline
        .iter()
        .map(|p| along(*p, direction))
        .fold(f64::INFINITY, f64::min);
    let max = outline
        .iter()
        .map(|p| along(*p, direction))
        .fold(f64::NEG_INFINITY, f64::max);
    let lo = outline
        .iter()
        .map(|p| across(*p, direction))
        .fold(f64::INFINITY, f64::min);
    let hi = outline
        .iter()
        .map(|p| across(*p, direction))
        .fold(f64::NEG_INFINITY, f64::max);
    let rows = ((hi - lo) / f64::from(spacing)).ceil() as usize;
    if rows == 0 || rows > 1600 || max - min > 80_000.0 {
        return Err("Rozděl topnou plochu na menší zóny.".into());
    }
    let step = (hi - lo) / rows as f64;
    let manifold = manifolds::resolve(source_floor, item)?;
    let zone_z = match item.mount_height {
        Field::Value(z) => z * 1000.0,
        _ => -30.0,
    };
    let leads = |first: PointMm, last: PointMm| -> (Vec<PointMm>, Vec<PointMm>, f64) {
        if let Some(m) = &manifold {
            (
                manifolds::lead_path(first, m),
                manifolds::lead_path(last, m),
                manifolds::lead_length(first, zone_z, m) + manifolds::lead_length(last, zone_z, m),
            )
        } else {
            (Vec::new(), Vec::new(), fixed_leads * 1000.0)
        }
    };
    let mut circuits: Vec<Circuit> = Vec::new();
    let mut current: Option<usize> = None;
    for row_index in 0..rows {
        let row = lo + (row_index as f64 + 0.5) * step;
        let a = at(min, row, direction);
        let b = at(max, row, direction);
        let mut spans = intervals(a, b, &room.outline, &exclusions);
        if row_index % 2 == 1 {
            spans.reverse()
        }
        for (start, end) in &spans {
            let (x, y) = if row_index % 2 == 1 {
                (*end, *start)
            } else {
                (*start, *end)
            };
            let first = at(min + x * (max - min), row, direction);
            let last = at(min + y * (max - min), row, direction);
            let length = distance(first, last);
            if length < 20.0 {
                continue;
            }
            if let Some(index) = current {
                let prev = circuits[index].path.last().copied().unwrap();
                let connector = distance(prev, first);
                let in_area = circuits[index].in_area_mm + connector + length;
                let (supply, return_path, lead_length) = leads(circuits[index].path[0], last);
                if connector <= step * 2.5
                    && continuous(prev, first, &room.outline, &exclusions)
                    && in_area + lead_length <= limit * 1000.0 + 1e-6
                {
                    let circuit = &mut circuits[index];
                    circuit.path.extend([first, last]);
                    circuit.in_area_mm = in_area;
                    circuit.total_mm = in_area + lead_length;
                    circuit.supply = supply;
                    circuit.return_path = return_path;
                    continue;
                }
            }
            let (supply, return_path, lead_length) = leads(first, last);
            if length + lead_length > limit * 1000.0 + 1e-6 {
                return Err("Do limitu se nevejde řada včetně přívodů.".into());
            }
            circuits.push(Circuit {
                path: vec![first, last],
                supply,
                return_path,
                in_area_mm: length,
                total_mm: length + lead_length,
            });
            current = Some(circuits.len() - 1);
        }
        if spans.is_empty() {
            current = None
        }
    }
    if circuits.is_empty() {
        return Err("Rozteč je příliš velká pro tvar topné plochy.".into());
    }
    Ok(Layout {
        outline,
        exclusions,
        area_m2: area / 1_000_000.0,
        run_mm: max - min,
        across_mm: hi - lo,
        step_mm: step,
        limit_mm: limit * 1000.0,
        circuits,
    })
}
