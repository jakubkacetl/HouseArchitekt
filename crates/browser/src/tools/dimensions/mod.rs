//! A a B jsou lokální návrh svázaný s revizí. Teprve třetí bod mění Editor.
use crate::gestures::snapping;
use architecture::dimensions::faces::{exposed, Edge, PlanPoint};
use editor::Revision;
use primitives::Mm;
use serialization::v1::{
    decode::{
        building::{Dimension, Point},
        Floor,
    },
    schema,
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct DimensionTool {
    pub(crate) revision: Revision,
    pub(crate) floor_id: String,
    edges: Vec<Edge>,
    a: Option<PlanPoint>,
    b: Option<PlanPoint>,
}

fn round(x: f64) -> f64 {
    (x + 0.5).floor()
}

fn point(p: PlanPoint) -> Result<Point, String> {
    Ok(Point {
        x: Mm::new(p.0).ok_or("Neplatné X.")?,
        y: Mm::new(p.1).ok_or("Neplatné Y.")?,
    })
}

fn source(p: Point) -> schema::Point {
    schema::Point {
        x: p.x.value() / 1000.,
        y: p.y.value() / 1000.,
        extra: Default::default(),
    }
}

impl DimensionTool {
    pub(crate) fn new(floor: &Floor, revision: &Revision) -> Self {
        Self {
            revision: revision.clone(),
            floor_id: floor.id.clone(),
            edges: exposed(&floor.walls),
            a: None,
            b: None,
        }
    }
}
#[wasm_bindgen]
impl DimensionTool {
    pub fn outline(&self) -> String {
        serde_json::json!(self
            .edges
            .iter()
            .map(|e| [[e.a.0, e.a.1], [e.b.0, e.b.1]])
            .collect::<Vec<_>>())
        .to_string()
    }
}
impl DimensionTool {
    fn proposal(&self, p: PlanPoint) -> Result<Option<Dimension>, String> {
        let Some(a) = self.a else { return Ok(None) };
        let b = self.b.unwrap_or(p);
        let d = a.to(b);
        if d.len() < 9.99 {
            return Ok(None);
        }
        let offset = if self.b.is_some() {
            round(d.unit().cross(a.to(p))).clamp(-50000., 50000.)
        } else {
            0.
        };
        Ok(Some(Dimension {
            id: String::new(),
            a: point(a)?,
            b: point(b)?,
            offset: Mm::new(offset).ok_or("Neplatné odsazení.")?,
        }))
    }

    pub(crate) fn input(
        &mut self,
        floor: &Floor,
        p: PlanPoint,
        scale: f64,
        free: bool,
        id: Option<String>,
    ) -> Result<(String, Option<schema::Dimension>), String> {
        if !scale.is_finite() || scale <= 0. || !p.0.is_finite() || !p.1.is_finite() {
            return Err("Neplatné souřadnice plánu.".into());
        }
        let target = if free || self.b.is_some() {
            None
        } else {
            snapping::target(p, scale, self.a, &self.edges)
        };
        let cursor = target.unwrap_or(PlanPoint(round(p.0), round(p.1)));
        let proposal = self.proposal(if self.b.is_some() { p } else { cursor })?;
        if let Some(id) = id {
            if cursor.0.abs() > 1e6 || cursor.1.abs() > 1e6 {
                return Err("Souřadnice mimo povolený rozsah.".into());
            }
            if self.a.is_none() {
                self.a = Some(cursor)
            } else if self.b.is_none() {
                if proposal.is_none() {
                    return Err("Kóta musí měřit alespoň 10 mm.".into());
                }
                self.b = Some(cursor);
            } else {
                let d = proposal.ok_or("Chybí kóta.")?;
                return Ok((
                    String::new(),
                    Some(schema::Dimension {
                        id,
                        a: source(d.a),
                        b: source(d.b),
                        offset: d.offset.value() / 1000.,
                        system: schema::Field::Missing,
                        extra: Default::default(),
                    }),
                ));
            }
        }
        let line = proposal
            .as_ref()
            .map(|d| views::dimensions::annotation(d, &floor.walls));
        let stage = if self.b.is_some() {
            2
        } else if self.a.is_some() {
            1
        } else {
            0
        };
        let preview = serde_json::json!({
            "stage": stage, "snapped": target.is_some(),
            "cursor": {"x_mm": cursor.0, "y_mm": cursor.1},
            "line": line,
        });
        Ok((preview.to_string(), None))
    }
}
