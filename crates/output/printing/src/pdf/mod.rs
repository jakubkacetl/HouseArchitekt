//! Listy v reálných milimetrech papíru.
mod tiling;
use crate::{paper_length, section, sheets};
use primitives::Mm;
use serde::Serialize;
use std::num::NonZeroU32;
pub use tiling::{compose_a2_on_a4, TilePage, TiledSet};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Line {
    pub a: [f64; 2],
    pub b: [f64; 2],
    pub width_mm: f64,
    pub color: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Label {
    pub at: [f64; 2],
    pub text: String,
    pub color: String,
    pub pinned: bool,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub width_mm: f64,
    pub height_mm: f64,
    pub format: &'static str,
    pub title: String,
    pub floor_id: String,
    pub scale_denominator: u32,
    pub lines: Vec<Line>,
    pub labels: Vec<Label>,
    pub legend: Option<sheets::Legend>,
}

struct Geometry {
    lines: Vec<([f64; 2], [f64; 2], f64, String)>,
    labels: Vec<([f64; 2], String, String, bool)>,
    min: [f64; 2],
    max: [f64; 2],
}
impl Geometry {
    fn new() -> Self {
        Self {
            lines: vec![],
            labels: vec![],
            min: [f64::INFINITY; 2],
            max: [f64::NEG_INFINITY; 2],
        }
    }
    fn point(&mut self, p: [f64; 2]) {
        for (i, value) in p.into_iter().enumerate() {
            self.min[i] = self.min[i].min(value);
            self.max[i] = self.max[i].max(value);
        }
    }
    fn line(&mut self, a: [f64; 2], b: [f64; 2], width: f64, color: &str) {
        self.point(a);
        self.point(b);
        self.lines.push((a, b, width, color.into()));
    }
    fn label(&mut self, at: [f64; 2], text: String, color: &str, pinned: bool) {
        self.point(at);
        self.labels.push((at, text, color.into(), pinned));
    }
    fn page(
        self,
        title: String,
        floor_id: String,
        denominator: NonZeroU32,
        legend: Option<sheets::Legend>,
    ) -> Result<Page, String> {
        let length = |model: f64| -> Result<f64, String> {
            paper_length(
                Mm::new(model.max(0.0)).ok_or("Neplatná geometrie PDF.")?,
                denominator,
            )
            .map(Mm::value)
            .ok_or_else(|| "Neplatné měřítko PDF.".into())
        };
        let span_x = if self.min[0].is_finite() {
            self.max[0] - self.min[0]
        } else {
            0.0
        };
        let span_y = if self.min[1].is_finite() {
            self.max[1] - self.min[1]
        } else {
            0.0
        };
        let sidebar = if legend.is_some() { 100.0 } else { 0.0 };
        let legend_height = legend.as_ref().map_or(0.0, |legend| {
            22.0 + legend
                .network
                .floors
                .iter()
                .filter(|floor| !floor.routes.is_empty())
                .map(|floor| 5.0 + floor.routes.len() as f64 * 4.0)
                .sum::<f64>()
                + legend.network.circuits.len() as f64 * 4.0
                + legend.symbols.len() as f64 * 4.0
        });
        let formats = [
            ("A4", 297.0, 210.0),
            ("A3", 420.0, 297.0),
            ("A2", 594.0, 420.0),
            ("A1", 841.0, 594.0),
            ("A0", 1189.0, 841.0),
        ];
        // 12 mm okraj, 8 mm odstup a 52 mm dolní popisové pole.
        let (format, width_mm, height_mm) = formats
            .into_iter()
            .find(|(_, w, h)| {
                length(span_x).is_ok_and(|x| x + sidebar + 40.0 <= *w)
                    && length(span_y).is_ok_and(|y| y + 76.0 <= *h)
                    && legend_height + 64.0 <= *h
            })
            .ok_or("Výkres se ve zvoleném měřítku nevejde na A0; dělení řeší T36a.")?;
        let min = self.min;
        let pos = |p: [f64; 2]| -> Result<[f64; 2], String> {
            Ok([12.0 + length(p[0] - min[0])?, 12.0 + length(p[1] - min[1])?])
        };
        let lines = self
            .lines
            .into_iter()
            .map(|(a, b, width, color)| {
                Ok(Line {
                    a: pos(a)?,
                    b: pos(b)?,
                    width_mm: width.max(0.15),
                    color,
                })
            })
            .collect::<Result<Vec<_>, String>>()?;
        let labels = self
            .labels
            .into_iter()
            .map(|(at, text, color, pinned)| {
                Ok(Label {
                    at: pos(at)?,
                    text,
                    color,
                    pinned,
                })
            })
            .collect::<Result<Vec<_>, String>>()?;
        Ok(Page {
            width_mm,
            height_mm,
            format,
            title,
            floor_id,
            scale_denominator: denominator.get(),
            lines,
            labels,
            legend,
        })
    }
}

pub fn sheet(sheet: sheets::Sheet<'_>, denominator: NonZeroU32) -> Result<Page, String> {
    let mut g = Geometry::new();
    for wall in &sheet.walls {
        let wall_width = paper_length(
            Mm::new(wall.thickness_mm).ok_or("Neplatná tloušťka zdi.")?,
            denominator,
        )
        .ok_or("Neplatná tloušťka zdi na papíře.")?
        .value();
        let a = [wall.a.x_mm, wall.a.y_mm];
        let b = [wall.b.x_mm, wall.b.y_mm];
        let dx = b[0] - a[0];
        let dy = b[1] - a[1];
        let distance = dx.hypot(dy);
        if distance <= 0.0 {
            continue;
        }
        let mut openings: Vec<_> = wall
            .openings
            .iter()
            .map(|o| {
                (
                    o.offset_mm.max(0.0).min(distance),
                    (o.offset_mm + o.width_mm).max(0.0).min(distance),
                    o,
                )
            })
            .collect();
        openings.sort_by(|x, y| x.0.total_cmp(&y.0));
        let at = |d: f64| [a[0] + dx * d / distance, a[1] + dy * d / distance];
        let mut cursor = 0.0;
        for (start, end, opening) in openings {
            if start > cursor {
                g.line(at(cursor), at(start), wall_width, "#344b45");
            }
            if end > start {
                g.line(at(start), at(end), 0.18, "#93a8a0");
            }
            g.label(
                at((start + end) / 2.0),
                format!("{} {} mm", opening.kind, opening.width_mm.round()),
                "#344b45",
                false,
            );
            cursor = cursor.max(end);
        }
        if cursor < distance {
            g.line(at(cursor), b, wall_width, "#344b45");
        }
    }
    for slice in &sheet.drawing.slices {
        for lintel in &slice.lintels {
            g.line(
                [lintel.a.x_mm, lintel.a.y_mm],
                [lintel.b.x_mm, lintel.b.y_mm],
                0.35,
                "#587894",
            );
        }
        for beam in &slice.beams {
            for segment in &beam.segments {
                g.line(
                    [segment.a.x_mm, segment.a.y_mm],
                    [segment.b.x_mm, segment.b.y_mm],
                    0.5,
                    "#986e49",
                );
            }
        }
        if let Some(drywall) = &slice.drywall {
            for partition in &drywall.partitions {
                g.line(
                    [partition.a.x_mm, partition.a.y_mm],
                    [partition.b.x_mm, partition.b.y_mm],
                    0.3,
                    "#8c7188",
                );
            }
        }
        for label in &slice.labels {
            g.label(
                [label.at.x_mm, label.at.y_mm],
                label.text.clone(),
                "#344b45",
                false,
            );
        }
    }
    if let Some(exterior) = &sheet.drawing.exterior {
        for fence in &exterior.fences {
            g.line(
                [fence.a.x_mm, fence.a.y_mm],
                [fence.b.x_mm, fence.b.y_mm],
                0.3,
                "#587260",
            );
        }
        for surface in &exterior.surfaces {
            for pair in surface.points.windows(2) {
                g.line(
                    [pair[0].x_mm, pair[0].y_mm],
                    [pair[1].x_mm, pair[1].y_mm],
                    0.2,
                    surface.edge,
                );
            }
            if let (Some(a), Some(b)) = (surface.points.last(), surface.points.first()) {
                g.line([a.x_mm, a.y_mm], [b.x_mm, b.y_mm], 0.2, surface.edge);
            }
        }
    }
    for label in &sheet.drawing.exterior_labels {
        g.label(
            [label.at.x_mm, label.at.y_mm],
            label.text.clone(),
            "#344b45",
            false,
        );
    }
    for dimension in &sheet.dimensions {
        // Annotation is serialized by the existing view module; keep the exact derived endpoints.
        let value = serde_json::to_value(dimension).map_err(|e| e.to_string())?;
        let pair = |key: &str| -> Result<[[f64; 2]; 2], String> {
            let points = value[key].as_array().ok_or("Neplatná kóta.")?;
            let p = |i: usize| -> Result<[f64; 2], String> {
                Ok([
                    points[i]["x_mm"].as_f64().ok_or("Neplatná kóta X.")?,
                    points[i]["y_mm"].as_f64().ok_or("Neplatná kóta Y.")?,
                ])
            };
            Ok([p(0)?, p(1)?])
        };
        let anchors = pair("anchors")?;
        let ends = pair("ends")?;
        g.line(ends[0], ends[1], 0.18, "#657b74");
        for i in 0..2 {
            g.line(anchors[i], ends[i], 0.15, "#657b74");
        }
        g.label(
            [
                (ends[0][0] + ends[1][0]) / 2.0,
                (ends[0][1] + ends[1][1]) / 2.0,
            ],
            format!("{:.0} mm", value["length_mm"].as_f64().unwrap_or(0.0)),
            "#344b45",
            false,
        );
    }
    if let Some(routes) = &sheet.drawing.routes {
        for route in &routes.routes {
            let color = route.color.as_deref().unwrap_or("#1466ae");
            for pair in route.points.windows(2) {
                g.line(
                    [pair[0].x_mm, pair[0].y_mm],
                    [pair[1].x_mm, pair[1].y_mm],
                    0.45,
                    color,
                );
            }
            let anchor = route
                .label_position
                .as_ref()
                .or_else(|| route.points.get(route.points.len() / 2));
            if let Some(p) = anchor {
                g.label(
                    [p.x_mm, p.y_mm],
                    format!("{} {}", route.code, route.name),
                    color,
                    route.label_position.is_some(),
                );
            }
        }
        for target in &routes.targets {
            g.label(
                [target.x_mm, target.y_mm],
                format!("{} {}", target.system, target.kind),
                "#344b45",
                false,
            );
        }
    }
    if let Some(electrical) = &sheet.drawing.electrical {
        for device in &electrical.devices {
            g.label(
                [device.rendered_x_mm, device.rendered_y_mm],
                format!("E · {}", device.kind),
                device.circuit_color.as_deref().unwrap_or("#1466ae"),
                false,
            );
        }
    }
    if let Some(gas) = &sheet.drawing.gas {
        for device in &gas.devices {
            g.label(
                [device.rendered_x_mm, device.rendered_y_mm],
                format!("P · {}", device.name),
                "#b49020",
                false,
            );
        }
    }
    if let Some(radiators) = &sheet.drawing.radiators {
        for device in &radiators.devices {
            g.label(
                [device.x_mm, device.y_mm],
                format!("T · {}", device.name),
                "#ae5d45",
                false,
            );
        }
    }
    if let Some(underfloor) = &sheet.drawing.underfloor {
        for zone in &underfloor.zones {
            if let Some(layout) = &zone.layout {
                for row in &layout.row_geometry {
                    g.line(
                        [row.from.x_mm, row.from.y_mm],
                        [row.to.x_mm, row.to.y_mm],
                        0.18,
                        "#bd684a",
                    );
                }
            }
        }
    }
    let kind = match sheet.kind {
        sheets::Kind::FloorPlan => "Půdorys",
        sheets::Kind::Structure => "Konstrukce",
        sheets::Kind::Professions => "Profese",
    };
    g.page(
        format!("{} · {}", kind, sheet.floor_name),
        sheet.floor_id.into(),
        denominator,
        sheet.legend,
    )
}

pub fn section(drawing: section::Drawing, denominator: NonZeroU32) -> Result<Page, String> {
    let mut g = Geometry::new();
    for segment in &drawing.section.segments {
        g.line(segment.a_mm, segment.b_mm, 0.35, "#344b45");
    }
    for label in &drawing.section.labels {
        g.label(
            label.at_mm,
            format!("{} · {}", label.floor_id, label.text),
            "#344b45",
            false,
        );
    }
    g.page(
        format!("{} · samostatný řez", drawing.section.name),
        String::new(),
        denominator,
        None,
    )
}
