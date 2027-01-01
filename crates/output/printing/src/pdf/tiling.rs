//! Přenos kresby hotového listu T35 do výřezů T36a bez dalšího měřítka.
use super::{Label, Line, Page};
use crate::tiling::{self, Plan, RectMm, Tile};
use serde::Serialize;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TilePage {
    pub tile: Tile,
    pub width_mm: f64,
    pub height_mm: f64,
    pub format: &'static str,
    pub lines: Vec<Line>,
    pub labels: Vec<Label>,
}

/// Původní list a jeho metadata zůstávají pohromadě s jedinou revizí.
/// Vykreslovač použije `tile.content_mm` jako tvrdý klip pro čáry, tahy a text.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TiledSet {
    pub source: Page,
    pub plan: Plan,
    pub pages: Vec<TilePage>,
}

fn inside(p: [f64; 2], r: RectMm) -> bool {
    p[0] >= r.x && p[0] <= r.x + r.width && p[1] >= r.y && p[1] <= r.y + r.height
}

fn clip(a: [f64; 2], b: [f64; 2], r: RectMm) -> Option<([f64; 2], [f64; 2])> {
    // Parametrický klip úsečky; souřadnice i výsledky jsou stále mm na papíře.
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    let mut low: f64 = 0.0;
    let mut high: f64 = 1.0;
    for (p, q) in [
        (-dx, a[0] - r.x),
        (dx, r.x + r.width - a[0]),
        (-dy, a[1] - r.y),
        (dy, r.y + r.height - a[1]),
    ] {
        if p == 0.0 {
            if q < 0.0 {
                return None;
            }
        } else {
            let t = q / p;
            if p < 0.0 {
                low = low.max(t);
            } else {
                high = high.min(t);
            }
        }
        if low > high {
            return None;
        }
    }
    Some((
        [a[0] + low * dx, a[1] + low * dy],
        [a[0] + high * dx, a[1] + high * dy],
    ))
}

fn move_to_tile(p: [f64; 2], tile: &Tile) -> [f64; 2] {
    [
        p[0] - tile.source_mm.x + tile.content_mm.x,
        p[1] - tile.source_mm.y + tile.content_mm.y,
    ]
}

/// Z jediného hotového A2 listu vytvoří A4 obsah a rozvrh. Řez se sem nepředává:
/// T35 jej vystavuje jako samostatný list a tento adaptér vyžaduje neprázdné
/// ID patra. `source_revision` určuje volající z potvrzeného snímku Editoru.
pub fn compose_a2_on_a4(
    source: Page,
    source_id: &str,
    source_revision: &str,
) -> Result<TiledSet, String> {
    if source.format != "A2"
        || source.width_mm != 594.0
        || source.height_mm != 420.0
        || source.floor_id.is_empty()
    {
        return Err(
            "Dělení vyžaduje samostatný výkres A2 na šířku; řez zůstává samostatný.".into(),
        );
    }
    if source.lines.iter().any(|line| {
        !line.a.into_iter().chain(line.b).all(f64::is_finite) || !line.width_mm.is_finite()
    }) || source
        .labels
        .iter()
        .any(|label| !label.at.into_iter().all(f64::is_finite))
    {
        return Err("Výkres obsahuje neplatné souřadnice papíru.".into());
    }
    let plan = tiling::a2_on_a4(source_id, source_revision).map_err(str::to_owned)?;
    let pages = plan
        .tiles
        .iter()
        .map(|tile| {
            let lines = source
                .lines
                .iter()
                .filter_map(|line| {
                    clip(line.a, line.b, tile.source_mm).map(|(a, b)| Line {
                        a: move_to_tile(a, tile),
                        b: move_to_tile(b, tile),
                        width_mm: line.width_mm,
                        color: line.color.clone(),
                    })
                })
                .collect();
            let labels = source
                .labels
                .iter()
                .filter(|label| inside(label.at, tile.source_mm))
                .map(|label| Label {
                    at: move_to_tile(label.at, tile),
                    text: label.text.clone(),
                    color: label.color.clone(),
                    pinned: label.pinned,
                })
                .collect();
            TilePage {
                tile: tile.clone(),
                width_mm: plan.page_width_mm,
                height_mm: plan.page_height_mm,
                format: "A4",
                lines,
                labels,
            }
        })
        .collect();
    Ok(TiledSet {
        source,
        plan,
        pages,
    })
}
