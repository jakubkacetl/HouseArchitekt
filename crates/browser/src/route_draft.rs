//! Krátkodobý Rust draft; uložená trasa vzniká až v jediném Editoru.

use routes::edit::{snapped_point, Draft};
use serialization::v1::schema::{self, Point};
use wasm_bindgen::prelude::*;

fn point(x_mm: f64, y_mm: f64) -> Point {
    Point {
        x: x_mm / 1000.0,
        y: y_mm / 1000.0,
        extra: Default::default(),
    }
}

#[wasm_bindgen]
pub struct RouteDraft {
    draft: Draft,
}

#[wasm_bindgen]
impl RouteDraft {
    pub fn start(x_mm: f64, y_mm: f64) -> Result<RouteDraft, String> {
        let first = snapped_point(None, point(x_mm, y_mm), false);
        Ok(Self {
            draft: Draft::start(first)
                .map_err(|error| format!("Neplatný začátek trasy: {error:?}"))?,
        })
    }

    /// Začátek na již uloženém prvku používá přesnou polohu bez mřížky.
    pub fn start_at(x_mm: f64, y_mm: f64) -> Result<RouteDraft, String> {
        Ok(Self {
            draft: Draft::start(point(x_mm, y_mm))
                .map_err(|error| format!("Neplatný začátek trasy: {error:?}"))?,
        })
    }

    /// Shift dovoluje volné napojení bez osového vedení.
    pub fn append(&mut self, x_mm: f64, y_mm: f64, free: bool) -> Result<usize, String> {
        let target = snapped_point(self.draft.points.last(), point(x_mm, y_mm), free);
        self.draft = self
            .draft
            .append(target, false, free)
            .map_err(|error| format!("Bod trasy odmítnut: {error:?}"))?;
        Ok(self.draft.points.len())
    }

    /// Kliknutí na cizí prvek může přidat pravoúhlý roh a přesný koncový bod.
    pub fn append_to(&mut self, x_mm: f64, y_mm: f64, free: bool) -> Result<usize, String> {
        self.draft = self
            .draft
            .append(point(x_mm, y_mm), true, free)
            .map_err(|error| format!("Napojení trasy odmítnuto: {error:?}"))?;
        Ok(self.draft.points.len())
    }

    pub fn points_json(&self) -> Result<String, String> {
        serde_json::to_string(&self.draft.points).map_err(|error| error.to_string())
    }

    pub fn create_input(
        &self,
        id: &str,
        system: &str,
        kind: &str,
        phase: &str,
    ) -> Result<String, String> {
        let mut value = serde_json::json!({
            "id": id, "system": system, "type": kind, "name": "",
            "points": self.draft.points,
        });
        if phase != "existing" {
            value["phase"] = phase.into();
        }
        if system == "drain" {
            value["slope"] = 0.into();
        }
        let seed: schema::Installation =
            serde_json::from_value(value).map_err(|error| error.to_string())?;
        let route = self
            .draft
            .finish(&seed)
            .map_err(|error| format!("Trasu nelze dokončit: {error:?}"))?;
        serde_json::to_string(&serde_json::json!({"kind": "create", "route": route}))
            .map_err(|error| error.to_string())
    }
}
