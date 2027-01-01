//! Samostatný řez A–A. Netvoří položku základní sady `sheets` a neřeší PDF ani dělení.
use primitives::Mm;
use serde::{Deserialize, Serialize};
use serialization::v1::decode::WorkingProject;
use std::num::NonZeroU32;
use views::section;

use crate::paper_length;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    #[serde(flatten)]
    pub section: section::Request,
    pub scale_denominator: NonZeroU32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Drawing {
    #[serde(flatten)]
    pub section: section::Section,
    pub scale_denominator: u32,
    pub scale_label: String,
    pub paper_width_mm: f64,
    pub paper_height_mm: f64,
}

impl Drawing {
    pub fn paper_length(&self, model: Mm) -> Option<Mm> {
        paper_length(model, NonZeroU32::new(self.scale_denominator)?)
    }
}

pub fn assemble(project: &WorkingProject, request: &Request) -> Result<Drawing, String> {
    let section = section::derive(project, &request.section)?;
    let coordinates: Vec<_> = section
        .segments
        .iter()
        .flat_map(|segment| [segment.a_mm, segment.b_mm])
        .collect();
    let extent = |index: usize| -> f64 {
        let low = coordinates
            .iter()
            .map(|point| point[index])
            .fold(f64::INFINITY, f64::min);
        let high = coordinates
            .iter()
            .map(|point| point[index])
            .fold(f64::NEG_INFINITY, f64::max);
        if low.is_finite() && high.is_finite() {
            high - low
        } else {
            0.0
        }
    };
    let paper = |model: f64| -> Result<f64, String> {
        let length = Mm::new(model).ok_or("Neplatný rozměr řezu.")?;
        paper_length(length, request.scale_denominator)
            .map(Mm::value)
            .ok_or_else(|| "Neplatné měřítko řezu.".into())
    };
    Ok(Drawing {
        section,
        scale_denominator: request.scale_denominator.get(),
        scale_label: format!("1 : {}", request.scale_denominator),
        paper_width_mm: paper(extent(0))?,
        paper_height_mm: paper(extent(1))?,
    })
}
