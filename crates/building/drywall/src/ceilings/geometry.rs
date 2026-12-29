//! Odvozený rastr v mm. Zdroj pravidel: původní `building-options.js` a `ceiling-design.js`.
use super::{Assembly, MassEstimate, LOAD_CLASSES, MOUNT_SPACING_MM};
use architecture::{
    dimensions::faces::PlanPoint as P,
    levels,
    rooms::{self, Phase, Room},
    stairs,
};
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

const EPS: f64 = 1e-5;
const MAX_RUNS: usize = 20_000;

#[derive(Clone, Copy, Debug)]
pub struct Segment {
    pub a: P,
    pub b: P,
}
impl Segment {
    pub fn length(self) -> f64 {
        self.a.to(self.b).len()
    }
}

#[derive(Clone, Debug)]
pub struct MaterialQuantities {
    pub board_count: u32,
    pub cd_stock_count: u32,
    pub ud_stock_count: u32,
    pub cd_splices: u32,
    pub ud_fixings: u32,
    pub screws_per_layer: u32,
    pub filler_kg: f64,
    pub joint_tape_mm: f64,
    pub separation_tape_mm: f64,
}

#[derive(Clone, Debug)]
pub struct Layout {
    pub room_outline: Vec<P>,
    /// Konvexní díly po odečtení prostupů. Nejsou ukládány ve v1.
    pub pieces: Vec<Vec<P>>,
    pub main: Vec<Segment>,
    pub mount: Vec<Segment>,
    pub ud: Vec<Segment>,
    pub cut_edges: Vec<Segment>,
    pub hangers: Vec<P>,
    pub connectors: u32,
    pub isolated_runs: u32,
    pub area_m2: f64,
    pub main_length_mm: f64,
    pub mount_length_mm: f64,
    pub perimeter_mm: f64,
    pub complex: bool,
    pub mass: Option<MassEstimate>,
    pub materials: Option<MaterialQuantities>,
}

fn turn(a: P, b: P, c: P) -> f64 {
    a.to(b).cross(a.to(c))
}
fn signed_area(poly: &[P]) -> f64 {
    poly.iter()
        .zip(poly.iter().cycle().skip(1))
        .map(|(a, b)| a.0 * b.1 - b.0 * a.1)
        .sum::<f64>()
        / 2.0
}
fn valid(poly: &[P]) -> bool {
    poly.len() >= 3 && signed_area(poly).abs() > EPS
}
fn oriented(mut poly: Vec<P>) -> Vec<P> {
    if signed_area(&poly) < 0.0 {
        poly.reverse();
    }
    poly
}

/// Ucha rozloží i nekonvexní lícový obrys na konvexní díly.
fn triangulate(outline: &[P]) -> Result<Vec<Vec<P>>, String> {
    let mut poly = oriented(outline.to_vec());
    if !valid(&poly) {
        return Err("Místnost nemá platný lícový obrys.".into());
    }
    let mut result = Vec::new();
    while poly.len() > 3 {
        let mut ear = None;
        for i in 0..poly.len() {
            let a = poly[(i + poly.len() - 1) % poly.len()];
            let b = poly[i];
            let c = poly[(i + 1) % poly.len()];
            if turn(a, b, c) <= EPS {
                continue;
            }
            let contains = poly.iter().enumerate().any(|(j, p)| {
                j != i
                    && j != (i + 1) % poly.len()
                    && j != (i + poly.len() - 1) % poly.len()
                    && turn(a, b, *p) > EPS
                    && turn(b, c, *p) > EPS
                    && turn(c, a, *p) > EPS
            });
            if !contains {
                ear = Some(i);
                break;
            }
        }
        let Some(i) = ear else {
            return Err("Lícový obrys nelze bezpečně rozdělit.".into());
        };
        result.push(vec![
            poly[(i + poly.len() - 1) % poly.len()],
            poly[i],
            poly[(i + 1) % poly.len()],
        ]);
        poly.remove(i);
    }
    result.push(poly);
    Ok(result)
}

fn clip(poly: &[P], a: P, b: P, side: f64) -> Vec<P> {
    let mut out = Vec::new();
    for (p, q) in poly.iter().zip(poly.iter().cycle().skip(1)) {
        let u = turn(a, b, *p) * side;
        let v = turn(a, b, *q) * side;
        if u >= -EPS {
            out.push(*p);
        }
        if (u < -EPS && v > EPS) || (u > EPS && v < -EPS) {
            let t = u / (u - v);
            out.push(p.step(p.to(*q), t));
        }
    }
    if valid(&out) {
        out
    } else {
        Vec::new()
    }
}

fn subtract(poly: Vec<P>, hole: &[P]) -> Vec<Vec<P>> {
    let mut inside = poly.clone();
    let mut outside = Vec::new();
    for (a, b) in hole.iter().zip(hole.iter().cycle().skip(1)) {
        let piece = clip(&inside, *a, *b, -1.0);
        if !piece.is_empty() {
            outside.push(piece);
        }
        inside = clip(&inside, *a, *b, 1.0);
        if inside.is_empty() {
            break;
        }
    }
    if outside.is_empty() && inside.is_empty() {
        vec![poly]
    } else {
        outside
    }
}

fn cut_pieces(mut pieces: Vec<Vec<P>>, holes: &[Vec<P>]) -> Vec<Vec<P>> {
    for hole in holes {
        pieces = pieces.into_iter().flat_map(|p| subtract(p, hole)).collect();
    }
    pieces
}

fn edges(poly: &[P]) -> Vec<Segment> {
    poly.iter()
        .zip(poly.iter().cycle().skip(1))
        .map(|(a, b)| Segment { a: *a, b: *b })
        .collect()
}
fn in_segment(p: P, s: Segment) -> bool {
    let d = s.a.to(s.b);
    let v = s.a.to(p);
    d.len() > EPS
        && d.cross(v).abs() / d.len() < EPS
        && v.dot(d) >= -EPS
        && v.dot(d) <= d.dot(d) + EPS
}
fn unique(mut values: Vec<f64>) -> Vec<f64> {
    values.sort_by(f64::total_cmp);
    values.dedup_by(|a, b| (*a - *b).abs() < EPS);
    values
}
fn segment_point(s: Segment, t: f64) -> P {
    s.a.step(s.a.to(s.b), t)
}

/// Spojí vnitřní hrany dílů a zachová pouze hranici rozřezané místnosti.
fn boundary(pieces: &[Vec<P>]) -> Vec<Segment> {
    let all: Vec<_> = pieces.iter().flat_map(|p| edges(p)).collect();
    let mut visible = Vec::new();
    for (i, s) in all.iter().enumerate() {
        let d = s.a.to(s.b);
        let len2 = d.dot(d);
        if len2 < EPS * EPS {
            continue;
        }
        let mut breaks = vec![0.0, 1.0];
        for (j, o) in all.iter().enumerate() {
            if i == j
                || d.cross(o.a.to(o.b)).abs() > EPS * d.len()
                || d.cross(s.a.to(o.a)).abs() > EPS * d.len()
            {
                continue;
            }
            breaks.push((s.a.to(o.a).dot(d) / len2).clamp(0.0, 1.0));
            breaks.push((s.a.to(o.b).dot(d) / len2).clamp(0.0, 1.0));
        }
        for pair in unique(breaks).windows(2) {
            let mid = segment_point(*s, (pair[0] + pair[1]) / 2.0);
            let interior = all
                .iter()
                .enumerate()
                .any(|(j, o)| i != j && in_segment(mid, *o) && d.dot(o.a.to(o.b)) < 0.0);
            if !interior && (pair[1] - pair[0]) * d.len() > EPS {
                visible.push(Segment {
                    a: segment_point(*s, pair[0]),
                    b: segment_point(*s, pair[1]),
                });
            }
        }
    }
    // Stejně jako původní ceilingBoundary sjednotíme sousední kolineární úseky.
    let mut i = 0;
    while i < visible.len() {
        let mut j = 0;
        while j < visible.len() {
            if i != j && visible[i].b.to(visible[j].a).len() < EPS {
                let u = visible[i].a.to(visible[i].b);
                let v = visible[j].a.to(visible[j].b);
                if u.cross(v).abs() < EPS * u.len() && u.dot(v) > 0.0 {
                    visible[i].b = visible[j].b;
                    visible.remove(j);
                    if j < i {
                        i -= 1;
                    }
                    j = 0;
                    continue;
                }
            }
            j += 1;
        }
        i += 1;
    }
    visible
}

fn clipped_segment(s: Segment, pieces: &[Vec<P>]) -> Vec<Segment> {
    let d = s.a.to(s.b);
    let mut spans = Vec::new();
    for piece in pieces {
        let mut lo: f64 = 0.0;
        let mut hi: f64 = 1.0;
        for edge in edges(piece) {
            let u = turn(edge.a, edge.b, s.a);
            let v = turn(edge.a, edge.b, s.b);
            if u < -EPS && v < -EPS {
                hi = -1.0;
                break;
            }
            if u < -EPS {
                lo = lo.max(u / (u - v));
            } else if v < -EPS {
                hi = hi.min(u / (u - v));
            }
        }
        if hi - lo > EPS / d.len().max(1.0) {
            spans.push((lo, hi));
        }
    }
    spans.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mut merged: Vec<(f64, f64)> = Vec::new();
    for (lo, hi) in spans {
        if let Some(last) = merged.last_mut() {
            if lo <= last.1 + EPS / d.len().max(1.0) {
                last.1 = last.1.max(hi);
                continue;
            }
        }
        merged.push((lo, hi));
    }
    merged
        .into_iter()
        .map(|(lo, hi)| Segment {
            a: segment_point(s, lo),
            b: segment_point(s, hi),
        })
        .collect()
}

fn axis_positions(length: f64, spacing: f64, edge: f64) -> Vec<f64> {
    let count = (((length - 2.0 * edge) / spacing - 1e-9).ceil() as isize + 1).max(1) as usize;
    if count == 1 {
        vec![length / 2.0]
    } else {
        (0..count)
            .map(|i| edge + i as f64 * (length - 2.0 * edge) / (count - 1) as f64)
            .collect()
    }
}
fn profile_runs(
    boundary: &[Segment],
    pieces: &[Vec<P>],
    along_x: bool,
    spacing: f64,
    edge: f64,
) -> Result<Vec<Segment>, String> {
    let vertices: Vec<P> = boundary.iter().flat_map(|s| [s.a, s.b]).collect();
    let along = |p: P| if along_x { p.0 } else { p.1 };
    let across = |p: P| if along_x { p.1 } else { p.0 };
    let min = vertices
        .iter()
        .map(|p| along(*p))
        .fold(f64::INFINITY, f64::min);
    let max = vertices
        .iter()
        .map(|p| along(*p))
        .fold(f64::NEG_INFINITY, f64::max);
    let breaks = unique(vertices.iter().map(|p| across(*p)).collect());
    let at = |s: f64, t: f64| if along_x { P(s, t) } else { P(t, s) };
    let mut runs = Vec::new();
    for pair in breaks.windows(2) {
        for offset in axis_positions(pair[1] - pair[0], spacing, edge) {
            runs.extend(clipped_segment(
                Segment {
                    a: at(min, pair[0] + offset),
                    b: at(max, pair[0] + offset),
                },
                pieces,
            ));
            if runs.len() > MAX_RUNS {
                return Err("Rastr překračuje bezpečný počet úseků.".into());
            }
        }
    }
    Ok(runs)
}
fn run_length(runs: &[Segment]) -> f64 {
    runs.iter().map(|s| s.length()).sum()
}
fn crossing(a: Segment, b: Segment, along_x: bool) -> bool {
    let p = if along_x {
        P(b.a.0, a.a.1)
    } else {
        P(a.a.0, b.a.1)
    };
    in_segment(p, a) && in_segment(p, b)
}
fn counts(main: &[Segment], mount: &[Segment], along_x: bool) -> (u32, u32) {
    let mut connected_main = vec![false; main.len()];
    let mut connected_mount = vec![false; mount.len()];
    let mut count = 0;
    for (i, a) in main.iter().enumerate() {
        for (j, b) in mount.iter().enumerate() {
            if crossing(*a, *b, along_x) {
                count += 1;
                connected_main[i] = true;
                connected_mount[j] = true;
            }
        }
    }
    let isolated = connected_main
        .into_iter()
        .chain(connected_mount)
        .filter(|x| !x)
        .count() as u32;
    (count, isolated)
}

fn materials(
    assembly: Assembly,
    area: f64,
    main: &[Segment],
    mount: &[Segment],
    ud: &[Segment],
) -> MaterialQuantities {
    let stock = |runs: &[Segment]| {
        runs.iter()
            .map(|s| (s.length() / 3000.0 - 1e-9).ceil() as u32)
            .sum::<u32>()
    };
    let cd_stock_count = stock(main) + stock(mount);
    let ud_stock_count = stock(ud);
    let ud_fixings = ud
        .iter()
        .map(|s| ((s.length() / 625.0 - 1e-9).ceil() as u32 + 1).max(2))
        .sum();
    let screws_per_layer = mount
        .iter()
        .map(|s| {
            (s.length() / 170.0 - 1e-9).ceil() as u32
                + (s.length() / 1250.0 - 1e-9).ceil() as u32
                + 1
        })
        .sum();
    MaterialQuantities {
        board_count: ((area * (1.0 + f64::from(assembly.reserve_percent) / 100.0) / 2.5 - 1e-9)
            .ceil() as u32)
            * assembly.layers,
        cd_stock_count,
        ud_stock_count,
        cd_splices: cd_stock_count.saturating_sub(main.len() as u32 + mount.len() as u32),
        ud_fixings,
        screws_per_layer,
        filler_kg: area * if assembly.layers == 2 { 0.5 } else { 0.3 },
        joint_tape_mm: area * 450.0,
        separation_tape_mm: run_length(ud),
    }
}

/// Jediným vstupem je stávající snapshot v1; výsledek neprovádí mutaci ani nemá vlastní historii.
pub fn derive(
    project: &WorkingProject,
    floor_id: &str,
    grid: &schema::CeilingGrid,
) -> Result<Layout, String> {
    let floor = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let anchor = P(grid.room_anchor.x * 1000.0, grid.room_anchor.y * 1000.0);
    let room: Room = rooms::derive(project, floor, Phase::After)
        .into_iter()
        .find(|r| rooms::inside(anchor, &r.outline))
        .ok_or("Pro rastr vyber místnost s uzavřeným obvodem.")?;
    let along_x = match grid.direction.as_str() {
        "x" => true,
        "y" => false,
        _ => return Err("Neplatný směr rastru.".into()),
    };
    let assembly = Assembly::from_v1(grid).map_err(str::to_string)?;
    let original = triangulate(&room.outline)?;
    let mut pieces = original.clone();
    let mut cut_edges = Vec::new();
    let mut mass = None;
    let mut quantity = None;
    let mut ud = Vec::new();
    let mut complex = false;
    if let Some(assembly) = assembly {
        if assembly.drop_mm >= floor.height.value() {
            return Err("Spodní líc podhledu musí zůstat nad podlahou místnosti.".into());
        }
        let top = levels::ceiling_level(floor).value();
        let mut holes: Vec<Vec<P>> = stairs::layout(project, floor_id)?
            .outgoing
            .into_iter()
            .map(|f| oriented(f.cutout.to_vec()))
            .collect();
        holes.extend(
            structure::chimneys::cutouts(project, top - assembly.drop_mm, top)
                .into_iter()
                .map(|c| oriented(c.outline.to_vec())),
        );
        pieces = cut_pieces(pieces, &holes);
        let area = pieces.iter().map(|p| signed_area(p).abs()).sum::<f64>() / 1_000_000.0;
        if area < 0.01 {
            return Err("Po odečtení prostupů nezbyla plocha pro podhled.".into());
        }
        let outline = boundary(&pieces);
        if outline.is_empty() {
            return Err("Nelze určit obvod podhledu.".into());
        }
        let vertices: Vec<P> = pieces.iter().flatten().copied().collect();
        let dx = vertices
            .iter()
            .map(|p| p.0)
            .fold(f64::NEG_INFINITY, f64::max)
            - vertices.iter().map(|p| p.0).fold(f64::INFINITY, f64::min);
        let dy = vertices
            .iter()
            .map(|p| p.1)
            .fold(f64::NEG_INFINITY, f64::max)
            - vertices.iter().map(|p| p.1).fold(f64::INFINITY, f64::min);
        if dx.max(dy) > 15_000.0 + EPS {
            return Err("Místnost přesahuje 15 000 mm; rozděl ji na dilatační pole.".into());
        }
        if dx.min(dy) < 120.0 {
            return Err("Pole je příliš malé pro dvouúrovňový rošt CD 60/27.".into());
        }
        let has_cuts = area < room.area_m2 - 1e-6;
        let walls = boundary(&original);
        ud = if has_cuts {
            walls
                .iter()
                .flat_map(|s| clipped_segment(*s, &pieces))
                .collect()
        } else {
            walls
        };
        if has_cuts {
            for s in &outline {
                let d = s.a.to(s.b);
                let len = d.len();
                let mut gaps = Vec::new();
                for wall in &ud {
                    if d.cross(wall.a.to(wall.b)).abs() > EPS * len
                        || d.cross(s.a.to(wall.a)).abs() > EPS * len
                    {
                        continue;
                    }
                    let a = s.a.to(wall.a).dot(d) / len;
                    let b = s.a.to(wall.b).dot(d) / len;
                    gaps.push((a.min(b), a.max(b)));
                }
                for (lo, hi) in crate::exposed_intervals(0.0, len, &gaps) {
                    cut_edges.push(Segment {
                        a: s.a.step(d, lo / len),
                        b: s.a.step(d, hi / len),
                    });
                }
            }
        }
        complex = has_cuts || (dx * dy / 1_000_000.0 - area).abs() > 1e-6;
    }
    let area = pieces.iter().map(|p| signed_area(p).abs()).sum::<f64>() / 1_000_000.0;
    let (main, mount, hangers) = if let Some(assembly) = assembly {
        let outline = boundary(&pieces);
        let mount = profile_runs(&outline, &pieces, !along_x, MOUNT_SPACING_MM, 100.0)?;
        let mount_len = run_length(&mount);
        let perimeter = run_length(&ud);
        let mut chosen = None;
        for class in LOAD_CLASSES {
            let main = profile_runs(&outline, &pieces, along_x, class.main_spacing_mm, 150.0)?;
            // Výběr tříd počítá délky pro každou rozteč, ne pouze první odhad.
            let estimate = assembly
                .estimate(area, run_length(&main), mount_len, perimeter)
                .map_err(str::to_string)?;
            if estimate.total_kg_m2 <= class.limit_kg_m2 {
                chosen = Some((main, estimate, class.hanger_spacing_mm));
                break;
            }
        }
        let (main, estimate, hanger_spacing) =
            chosen.ok_or("Podhled přesahuje podporovanou hmotnost.")?;
        let hangers = main
            .iter()
            .flat_map(|s| {
                axis_positions(s.length(), hanger_spacing, 250.0)
                    .into_iter()
                    .map(|offset| s.a.step(s.a.to(s.b).unit(), offset))
            })
            .collect();
        quantity = Some(materials(assembly, area, &main, &mount, &ud));
        mass = Some(estimate);
        (main, mount, hangers)
    } else {
        let field = |value: &Field<u32>| match value {
            Field::Value(v) if *v > 0 => Ok(f64::from(*v)),
            _ => Err("Staršímu rastru chybí platná rozteč.".to_string()),
        };
        let main_spacing = field(&grid.main)?;
        let mount_spacing = field(&grid.mount)?;
        let hanger_spacing = field(&grid.hanger)?;
        let vertices = &room.outline;
        let dx = vertices
            .iter()
            .map(|p| p.0)
            .fold(f64::NEG_INFINITY, f64::max)
            - vertices.iter().map(|p| p.0).fold(f64::INFINITY, f64::min);
        let dy = vertices
            .iter()
            .map(|p| p.1)
            .fold(f64::NEG_INFINITY, f64::max)
            - vertices.iter().map(|p| p.1).fold(f64::INFINITY, f64::min);
        if dx.max(dy) > 80_000.0 {
            return Err("Starší rastr podporuje místnosti do 80 000 mm.".into());
        }
        let legacy = |along_x: bool, spacing: f64| -> Result<Vec<Segment>, String> {
            let across: Vec<f64> = vertices
                .iter()
                .map(|p| if along_x { p.1 } else { p.0 })
                .collect();
            let low = across.iter().copied().fold(f64::INFINITY, f64::min);
            let high = across.iter().copied().fold(f64::NEG_INFINITY, f64::max);
            let count = ((high - low - 1.0 + 1e-5) / spacing).floor() as usize + 1;
            if count > 300 {
                return Err("Starší rastr může mít nejvýše 300 řad.".into());
            }
            let first = (low + high - (count.saturating_sub(1) as f64) * spacing) / 2.0;
            let along: Vec<f64> = vertices
                .iter()
                .map(|p| if along_x { p.0 } else { p.1 })
                .collect();
            let start = along.iter().copied().fold(f64::INFINITY, f64::min) - 1000.0;
            let end = along.iter().copied().fold(f64::NEG_INFINITY, f64::max) + 1000.0;
            let at = |s: f64, t: f64| if along_x { P(s, t) } else { P(t, s) };
            let mut out = Vec::new();
            for i in 0..count {
                out.extend(
                    clipped_segment(
                        Segment {
                            a: at(start, first + i as f64 * spacing),
                            b: at(end, first + i as f64 * spacing),
                        },
                        &pieces,
                    )
                    .into_iter()
                    .filter(|s| s.length() >= 99.99),
                );
            }
            if out.is_empty() {
                return Err("V tomto směru nevznikl žádný úsek rastru.".into());
            }
            Ok(out)
        };
        let main = legacy(along_x, main_spacing)?;
        let mount = legacy(!along_x, mount_spacing)?;
        let hangers = main
            .iter()
            .flat_map(|s| {
                let count = (s.length() / hanger_spacing - 1e-9).ceil().max(1.0) as usize;
                (0..count).map(move |i| segment_point(*s, (i as f64 + 0.5) / count as f64))
            })
            .collect();
        (main, mount, hangers)
    };
    let (connectors, isolated_runs) = counts(&main, &mount, along_x);
    Ok(Layout {
        room_outline: room.outline,
        pieces,
        main_length_mm: run_length(&main),
        mount_length_mm: run_length(&mount),
        perimeter_mm: run_length(&ud),
        main,
        mount,
        ud,
        cut_edges,
        hangers,
        connectors,
        isolated_runs,
        area_m2: area,
        complex,
        mass,
        materials: quantity,
    })
}
