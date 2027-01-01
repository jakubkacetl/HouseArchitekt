//! Spřažení a příčný/podélný popis vybraného otvoru z jedné revize.
use serde::Serialize;
use serialization::v1::decode::WorkingProject;

#[derive(Serialize)]
pub struct Part {
    pub id: String,
    pub coupling: Option<u32>,
    pub start_mm: f64,
    pub end_mm: f64,
    pub transverse_mm: f64,
    pub width_mm: f64,
}
#[derive(Serialize)]
pub struct Group {
    pub number: u32,
    pub member_ids: Vec<String>,
    pub common_start_mm: f64,
    pub common_end_mm: f64,
    pub note: String,
    pub rod_count: Option<u32>,
    pub rod_offsets_mm: Vec<f64>,
}
#[derive(Serialize)]
pub struct Layout {
    pub floor_id: String,
    pub wall_id: String,
    pub opening_id: String,
    pub parts: Vec<Part>,
    pub groups: Vec<Group>,
    pub unconnected: usize,
    pub unrecorded: usize,
}

pub fn coupling(
    project: &WorkingProject,
    floor_id: &str,
    wall_id: &str,
    opening_id: &str,
) -> Result<Layout, String> {
    let opening = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .and_then(|floor| floor.walls.iter().find(|wall| wall.id == wall_id))
        .and_then(|wall| {
            wall.openings
                .iter()
                .find(|opening| opening.id == opening_id)
        })
        .ok_or("Otvor už není dostupný.")?;
    let data = lintels::coupling::layout(opening);
    Ok(Layout {
        floor_id: floor_id.into(),
        wall_id: wall_id.into(),
        opening_id: opening_id.into(),
        parts: data
            .parts
            .into_iter()
            .map(|part| Part {
                id: part.id,
                coupling: part.coupling,
                start_mm: part.start_mm,
                end_mm: part.end_mm,
                transverse_mm: part.transverse_mm,
                width_mm: part.width_mm,
            })
            .collect(),
        groups: data
            .groups
            .into_iter()
            .map(|group| Group {
                number: group.number,
                member_ids: group.member_ids,
                common_start_mm: group.common_start_mm,
                common_end_mm: group.common_end_mm,
                note: group.note,
                rod_count: group.rod_count,
                rod_offsets_mm: group.rod_offsets_mm,
            })
            .collect(),
        unconnected: data.unconnected,
        unrecorded: data.unrecorded,
    })
}
