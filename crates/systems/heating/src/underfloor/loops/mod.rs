//! Ručně určený obdélník bez kotvy a rozdělovače podle původního `heatingLoops`.
//! Jednotky zdroje v1: souřadnice, limit a přívody v m; rozteč v mm.

use serialization::v1::schema::{self, Field};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Direction {
    X,
    Y,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Loop {
    /// Nultá řada smyčky, číslování začíná nulou jako v původním JS.
    pub first_row: usize,
    pub rows: usize,
    pub in_area_mm: f64,
    pub total_mm: f64,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Layout {
    pub direction: Direction,
    pub area_m2: f64,
    pub run_mm: f64,
    pub across_mm: f64,
    pub rows: usize,
    pub step_mm: f64,
    pub radius_mm: f64,
    pub straight_mm: f64,
    pub limit_mm: f64,
    pub leads_mm: f64,
    pub loops: Vec<Loop>,
}

/// Odvození nic nezapisuje do v1. Kotva, výluky a napojený rozdělovač patří
/// pozdějším kartám, takže je zde nelze tiše vyhodnotit jako ruční obdélník.
pub fn manual_rectangle(item: &schema::Installation) -> Result<Layout, &'static str> {
    if item.system != "underfloor" || item.kind != "zone" {
        return Err("Prvek není podlahová topná plocha.");
    }
    if matches!(item.room_anchor, Field::Value(_))
        || matches!(item.manifold_id, Field::Value(_))
        || matches!(item.exclusions, Field::Value(_))
    {
        return Err("Kotva místnosti, výluky a rozdělovač vyžadují navazující výpočet.");
    }
    let (Field::Value(a), Field::Value(b)) = (&item.a, &item.b) else {
        return Err("Topná plocha nemá oba rohy.");
    };
    let (Field::Value(spacing_mm), Field::Value(limit_m), Field::Value(leads_m)) =
        (&item.spacing, &item.limit, &item.leads)
    else {
        return Err("Topná plocha nemá rozteč, limit nebo přívody.");
    };
    let direction = match &item.direction {
        Field::Value(value) if value == "x" => Direction::X,
        Field::Value(value) if value == "y" => Direction::Y,
        _ => return Err("Topná plocha nemá platný směr."),
    };
    let width = (b.x - a.x).abs();
    let height = (b.y - a.y).abs();
    if ![a.x, a.y, b.x, b.y, width, height, *limit_m, *leads_m]
        .into_iter()
        .all(f64::is_finite)
        || !(0.09999..=80.00001).contains(&width)
        || !(0.09999..=80.00001).contains(&height)
        || !(50..=500).contains(spacing_mm)
        || !(1.0..=1000.0).contains(limit_m)
        || !(0.0..=1000.0).contains(leads_m)
    {
        return Err("Rozměr, rozteč, limit nebo přívody jsou mimo rozsah v1.");
    }

    // Výpočet zůstává v metrech stejně jako zdrojový JS. Až hotový odvozený
    // výsledek se předá odběratelům v mm, bez převodu uložených polí projektu.
    let (run, across) = match direction {
        Direction::X => (width, height),
        Direction::Y => (height, width),
    };
    let rows = ((across / (f64::from(*spacing_mm) / 1000.0) - 1e-9).ceil() as usize).max(1);
    let step = across / rows as f64;
    let radius = if rows == 1 {
        (step / 2.0).min(run / 4.0)
    } else {
        step / 2.0
    };
    let straight = run - 2.0 * radius;
    if straight <= 0.0 {
        return Err("Plocha je v zadaném směru příliš krátká pro oblouky. Změň směr nebo rozteč.");
    }
    let turn_length = std::f64::consts::PI * radius;
    let max_rows =
        ((limit_m - leads_m + turn_length + 1e-9) / (straight + turn_length)).floor() as usize;
    if max_rows < 1 {
        return Err("Do limitu se nevejde ani jedna řada s přívody. Změň směr, rozděl plochu nebo uprav zadané délky.");
    }
    let count = rows.div_ceil(max_rows);
    let per_loop = rows / count;
    let remainder = rows % count;
    let mut first_row = 0;
    let mut loops = Vec::with_capacity(count);
    for index in 0..count {
        let lines = per_loop + usize::from(index < remainder);
        let in_area = lines as f64 * straight + (lines - 1) as f64 * turn_length;
        loops.push(Loop {
            first_row,
            rows: lines,
            in_area_mm: in_area * 1000.0,
            total_mm: (in_area + leads_m) * 1000.0,
        });
        first_row += lines;
    }
    Ok(Layout {
        direction,
        area_m2: width * height,
        run_mm: run * 1000.0,
        across_mm: across * 1000.0,
        rows,
        step_mm: step * 1000.0,
        radius_mm: radius * 1000.0,
        straight_mm: straight * 1000.0,
        limit_mm: limit_m * 1000.0,
        leads_mm: leads_m * 1000.0,
        loops,
    })
}
