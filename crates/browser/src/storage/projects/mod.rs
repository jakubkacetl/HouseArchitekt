//! Jediný editor otevřené varianty; náhledy a historie běží nad jejím potvrzeným projektem.

use crate::tools::{
    drywall, electrical, exterior, gas, heating, lintels, openings, plumbing, reports, rooms,
    routes, stairs, structure, walls,
};
use crate::DimensionTool;
use crate::{layers, preview, printing, webgl};
use architecture::dimensions::faces::PlanPoint;
use architecture::openings::resize;
use editor::{Commit, Editor, Gesture};
use serialization::v1::{decode, encode, schema::Field};
use std::sync::atomic::{AtomicU64, Ordering};
use wasm_bindgen::prelude::*;

static POINTER_TOKEN: AtomicU64 = AtomicU64::new(1);

const REFERENCE_PROJECT: &str = include_str!("../../../../../docs/rust/reference/dum-v1.json");

#[derive(Clone, Copy, PartialEq, Eq)]
enum Tool {
    Opening,
    Wall,
    Levels,
    Rooms,
    Routes,
    Electrical,
    Plumbing,
    Gas,
    Heating,
    Stairs,
    Structure,
    Exterior,
    Drywall,
}

#[wasm_bindgen]
pub struct VariantProject {
    editor: Editor,
    gesture: Option<(Tool, Gesture)>,
    pointer_owner: Option<u64>,
}

#[wasm_bindgen]
impl VariantProject {
    /// Podklad a dokumentace skutečného provedení patří do stejné historie varianty.
    pub fn underlay_json(&self, floor_id: &str) -> Result<String, String> {
        crate::assets::underlay_json(self.editor.project(), floor_id)
    }

    pub fn set_underlay(&mut self, floor_id: &str, json: &str) -> Result<(), String> {
        let underlay = crate::assets::parse_underlay(json)?;
        self.edit(|project| crate::assets::set_underlay(project, floor_id, underlay))
    }

    pub fn route_record_json(&self, floor_id: &str, route_id: &str) -> Result<String, String> {
        crate::assets::route_record_json(self.editor.project(), floor_id, route_id)
    }

    pub fn set_route_record(
        &mut self,
        floor_id: &str,
        route_id: &str,
        json: &str,
    ) -> Result<(), String> {
        let record = crate::assets::parse_record(json)?;
        self.edit(|project| crate::assets::set_route_record(project, floor_id, route_id, record))
    }

    /// Čtení geometrie pro gesto bez převodu přes serializovaný snímek plánu.
    pub(crate) fn wall_geometry(
        &self,
        floor_id: &str,
        wall_id: &str,
    ) -> Result<architecture::walls::Snapshot, String> {
        architecture::walls::snapshot(self.editor.project(), &walls::selection(floor_id, wall_id))
            .map_err(|error| error.to_string())
    }

    /// Ukazatel nikdy nenahrazuje náhled formuláře ani jiného nástroje.
    pub(crate) fn begin_wall_pointer_preview(&mut self) -> Option<u64> {
        if self.gesture.is_some() || !self.begin_for(Tool::Wall) {
            return None;
        }
        let token = POINTER_TOKEN.fetch_add(1, Ordering::Relaxed);
        self.pointer_owner = Some(token);
        Some(token)
    }

    pub(crate) fn update_wall_pointer_preview(
        &mut self,
        token: u64,
        floor_id: &str,
        wall_id: &str,
        input: Result<architecture::walls::Change<'_>, architecture::walls::Error>,
    ) -> Result<String, String> {
        if self.pointer_owner != Some(token) {
            return Err("Náhled ukazatele zastaral.".into());
        }
        let gesture = Self::for_tool(&self.gesture, Tool::Wall)?;
        walls::update_preview(
            &mut self.editor,
            gesture,
            &walls::selection(floor_id, wall_id),
            input,
        )
    }

    pub(crate) fn commit_wall_pointer_preview(&mut self, token: u64) -> Result<bool, String> {
        if self.pointer_owner != Some(token) {
            return Err("Náhled ukazatele zastaral.".into());
        }
        self.pointer_owner = None;
        self.commit_for(Tool::Wall)
    }

    pub(crate) fn cancel_wall_pointer_preview(&mut self, token: u64) -> bool {
        if self.pointer_owner != Some(token) {
            return false;
        }
        self.pointer_owner = None;
        self.cancel_for(Tool::Wall)
    }

    pub fn from_reference() -> Result<Self, String> {
        Self::open(REFERENCE_PROJECT)
    }

    pub fn open(json: &str) -> Result<Self, String> {
        decode::from_json(json)
            .map(|project| Self {
                editor: Editor::new(project),
                gesture: None,
                pointer_owner: None,
            })
            .map_err(|error| error.to_string())
    }

    /// Volba vrstev je parametr čtení; nemění v1 projekt ani počty Undo/Redo.
    pub fn layers_scene(&self, floor_id: &str, options_json: &str) -> Result<String, String> {
        layers::scene_json(self.editor.project(), floor_id, options_json)
    }

    /// Potvrzená stavební 3D scéna. Volba patra, fází a stropů je pouze čtecí.
    pub fn building_scene(&self, options_json: &str) -> Result<String, String> {
        webgl::building::scene_json(self.editor.project(), options_json)
    }

    /// Samostatný čtecí řez A–A z téže potvrzené revize jako prostorová scéna.
    pub fn section_scene(&self, options_json: &str) -> Result<String, String> {
        printing::section::scene_json(self.editor.project(), options_json)
    }

    /// Čtecí podklady PDF. Souřadnice papíru převádí výhradně printing::scale.
    pub fn pdf_pages(&self, options_json: &str) -> Result<String, String> {
        printing::export::pages_json(self.editor.project(), options_json)
    }

    /// Celá sada A4 dílů vybraného listu vzniká v jediném potvrzeném snímku.
    pub fn pdf_tiled_sheet(
        &self,
        options_json: &str,
        sheet_index: usize,
    ) -> Result<String, String> {
        let revision = self.editor.revision().clone();
        let result =
            printing::tiling::pages_json(self.editor.project(), options_json, sheet_index)?;
        if &revision != self.editor.revision() {
            return Err("Revize projektu se při dělení změnila.".into());
        }
        Ok(result)
    }

    /// Čte vlastníka právě platného náhledu bez založení dalšího Editoru.
    pub fn preview_layers_scene(
        &self,
        floor_id: &str,
        options_json: &str,
    ) -> Result<String, String> {
        let (_, gesture) = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        layers::scene_json(preview, floor_id, options_json)
    }

    pub fn rename(&mut self, name: &str) -> Result<(), String> {
        let name = name.trim();
        if name.is_empty() {
            return Err("Zadejte název varianty.".into());
        }
        self.edit(|source| {
            source.name = name.into();
            Ok::<_, String>(())
        })
    }

    pub fn select_floor(&mut self, id: &str) -> Result<(), String> {
        self.edit(|source| {
            source.active = Field::Value(id.into());
            Ok::<_, String>(())
        })
    }

    pub fn begin_level_preview(&mut self) -> bool {
        self.begin_for(Tool::Levels)
    }

    pub fn new_floor_defaults(&self) -> Result<String, String> {
        let (z, height) = architecture::levels::commands::default_new_floor(self.editor.project())
            .ok_or("Projekt nemá podlaží.")?;
        Ok(serde_json::json!({"zMm": z.value(), "heightMm": height.value()}).to_string())
    }

    pub fn update_floor_add_preview(
        &mut self,
        id: &str,
        name: &str,
        z_mm: f64,
        height_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        let proposal = architecture::levels::commands::new_floor(
            self.editor.project(),
            id,
            name,
            z_mm,
            height_mm,
        )
        .map_err(|error| error.to_string());
        match self.editor.update_preview(gesture, |source| {
            architecture::levels::commands::apply_new_floor(source, &proposal?);
            Ok::<_, String>(())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    pub fn update_floor_remove_preview(&mut self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        match self.editor.update_preview(gesture, |source| {
            architecture::levels::commands::remove_floor(source, floor_id)
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    /// Návrh změny jedné vrstvy; potvrzení a Undo obstará stejný Editor jako u zdí.
    pub fn update_level_layer_preview(
        &mut self,
        floor_id: &str,
        base_floor: bool,
        index: usize,
        thickness_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        match self.editor.update_preview(gesture, |source| {
            architecture::levels::apply_layer_thickness(
                source,
                floor_id,
                base_floor,
                index,
                thickness_mm,
            )
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    pub fn update_level_layer_structure_preview(
        &mut self,
        floor_id: &str,
        base_floor: bool,
        action: &str,
        index: usize,
        name: &str,
        thickness_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        let change = match action {
            "add" => Ok(architecture::levels::LayerChange::Add { name, thickness_mm }),
            "rename" => Ok(architecture::levels::LayerChange::Rename { index, name }),
            "remove" => Ok(architecture::levels::LayerChange::Remove { index }),
            _ => Err("Neznámá změna vrstvy.".to_string()),
        };
        match self.editor.update_preview(gesture, |source| {
            architecture::levels::apply_layer_change(source, floor_id, base_floor, change?)
                .map_err(|error| error.to_string())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    pub fn update_foundation_preview(
        &mut self,
        remove: bool,
        bottom_mm: f64,
        top_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        match self.editor.update_preview(gesture, |source| {
            architecture::foundations::apply(source, (!remove).then_some((bottom_mm, top_mm)))
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    /// Samostatné potvrzení přepočtu od kotvy; změna skladby uložená `z` nepřepisuje.
    pub fn update_level_recalculation_preview(
        &mut self,
        anchor_id: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        let proposal = architecture::levels::recalculation(self.editor.project(), anchor_id)
            .map_err(|error| error.to_string());
        match self.editor.update_preview(gesture, |source| {
            let levels = proposal?;
            architecture::levels::apply_recalculation(source, &levels);
            Ok::<_, String>(())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    pub fn update_floor_preview(
        &mut self,
        floor_id: &str,
        name: &str,
        z_mm: f64,
        height_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Levels)?;
        let proposal = architecture::levels::floor_edit(
            self.editor.project(),
            floor_id,
            name,
            z_mm,
            height_mm,
        )
        .map_err(|error| error.to_string());
        match self.editor.update_preview(gesture, |source| {
            architecture::levels::apply_floor_edit(source, &proposal?)
                .map_err(|error| error.to_string())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self
            .editor
            .preview(gesture)
            .unwrap_or_else(|| self.editor.project());
        encode::to_json(preview).map_err(|error| error.to_string())
    }

    pub fn commit_level_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Levels)
    }

    pub fn cancel_level_preview(&mut self) -> bool {
        self.cancel_for(Tool::Levels)
    }

    pub fn to_json(&self) -> Result<String, String> {
        encode::to_json(self.editor.project()).map_err(|error| error.to_string())
    }

    /// Odvozené obrysy vždy vycházejí z potvrzeného projektu stejného editoru.
    pub fn room_layout(&self, floor_id: &str, before: bool) -> Result<String, String> {
        rooms::layout_json(self.editor.project(), floor_id, before)
    }

    pub fn preview_room_layout(&self, floor_id: &str, before: bool) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Rooms)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        rooms::layout_json(preview, floor_id, before)
    }

    pub fn begin_room_preview(&mut self) -> bool {
        self.begin_for(Tool::Rooms)
    }

    pub fn update_room_label_preview(
        &mut self,
        floor_id: &str,
        before: bool,
        room_index: usize,
        new_id: &str,
        name: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Rooms)?;
        let project = self.editor.project();
        let floor = project
            .building()
            .floors
            .iter()
            .find(|floor| floor.id == floor_id)
            .ok_or("Chybí podlaží.")?;
        let phase = if before {
            architecture::rooms::Phase::Before
        } else {
            architecture::rooms::Phase::After
        };
        let room = architecture::rooms::derive(project, floor, phase)
            .into_iter()
            .nth(room_index)
            .ok_or("Místnost už není dostupná.")?;
        let existing_id = project
            .source()
            .floors
            .iter()
            .find(|floor| floor.id == floor_id)
            .and_then(|floor| match &floor.room_labels {
                Field::Value(labels) => labels.iter().find(|label| {
                    architecture::rooms::inside(
                        PlanPoint(label.p.x * 1000.0, label.p.y * 1000.0),
                        &room.outline,
                    )
                }),
                _ => None,
            })
            .map(|label| label.id.clone());
        match self.editor.update_preview(gesture, |source| {
            architecture::rooms::set_label(
                source,
                floor_id,
                existing_id.as_deref(),
                new_id,
                name,
                room.anchor,
            )
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        rooms::layout_json(preview, floor_id, before)
    }

    pub fn commit_room_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Rooms)
    }

    pub fn cancel_room_preview(&mut self) -> bool {
        self.cancel_for(Tool::Rooms)
    }

    pub fn stair_layout(&self, floor_id: &str) -> Result<String, String> {
        stairs::layout_json(self.editor.project(), floor_id)
    }

    /// T18: pouze odvozené trámové úseky potvrzené revize stejného Editoru.
    pub fn beam_layout(&self, floor_id: &str, before: bool) -> Result<String, String> {
        structure::beam_layout_json(self.editor.project(), floor_id, before)
    }

    pub fn preview_beam_layout(&self, floor_id: &str, before: bool) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        structure::beam_layout_json(preview, floor_id, before)
    }

    pub fn update_beam_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        create: bool,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let change = structure::beam_change(input_json)?;
        match self.editor.update_preview(gesture, |source| {
            ::structure::beams::commands::apply(source, floor_id, id, create, Some(&change))
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let before = change.phase == "removed";
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        let phase = if before {
            architecture::rooms::Phase::Before
        } else {
            architecture::rooms::Phase::After
        };
        let layouts = ::structure::beams::layouts(preview, floor_id, phase)?;
        let beam = layouts
            .iter()
            .find(|beam| beam.id == id)
            .ok_or("Trám v náhledu chybí.")?;
        if let Some(error) = beam.error {
            return Err(error.into());
        }
        self.preview_beam_layout(floor_id, before)
    }

    pub fn update_beam_remove_preview(
        &mut self,
        floor_id: &str,
        id: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        match self.editor.update_preview(gesture, |source| {
            ::structure::beams::commands::apply(source, floor_id, id, false, None)
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_beam_layout(floor_id, false)
    }

    pub fn chimney_scene(&self, floor_id: &str) -> Result<String, String> {
        structure::chimney_scene_json(self.editor.project(), floor_id)
    }

    pub fn coupling_layout(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        lintels::coupling_json(self.editor.project(), floor_id, wall_id, opening_id)
    }

    pub fn begin_structure_preview(&mut self) -> bool {
        self.begin_for(Tool::Structure)
    }

    pub fn preview_chimney_scene(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        structure::chimney_scene_json(preview, floor_id)
    }

    pub fn preview_coupling_layout(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        lintels::coupling_json(preview, floor_id, wall_id, opening_id)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn update_chimney_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        create: bool,
        ax_mm: f64,
        ay_mm: f64,
        bx_mm: f64,
        by_mm: f64,
        flues: u32,
        height_mm: Option<f64>,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let change = ::structure::chimneys::Change {
            a: PlanPoint(ax_mm, ay_mm),
            b: PlanPoint(bx_mm, by_mm),
            flues,
            height_mm,
        };
        match self.editor.update_preview(gesture, |source| {
            ::structure::chimneys::apply(source, floor_id, id, create, Some(&change))
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_chimney_scene(floor_id)
    }

    pub fn update_chimney_remove_preview(
        &mut self,
        floor_id: &str,
        id: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        match self.editor.update_preview(gesture, |source| {
            ::structure::chimneys::apply(source, floor_id, id, false, None)
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_chimney_scene(floor_id)
    }

    pub fn update_coupling_preview(
        &mut self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
        groups_json: &str,
        notes_json: &str,
        rods_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Structure)?;
        let groups: Vec<Option<u32>> =
            serde_json::from_str(groups_json).map_err(|error| error.to_string())?;
        let notes: std::collections::BTreeMap<String, String> =
            serde_json::from_str(notes_json).map_err(|error| error.to_string())?;
        let rods: std::collections::BTreeMap<String, u32> =
            serde_json::from_str(rods_json).map_err(|error| error.to_string())?;
        match self.editor.update_preview(gesture, |source| {
            let opening = source
                .floors
                .iter_mut()
                .find(|floor| floor.id == floor_id)
                .and_then(|floor| floor.walls.iter_mut().find(|wall| wall.id == wall_id))
                .and_then(|wall| {
                    wall.openings
                        .iter_mut()
                        .find(|opening| opening.id == opening_id)
                })
                .ok_or("Otvor už není dostupný.")?;
            ::lintels::coupling::apply(opening, &groups, &notes, &rods)
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_coupling_layout(floor_id, wall_id, opening_id)
    }

    pub fn commit_structure_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Structure)
    }
    pub fn cancel_structure_preview(&mut self) -> bool {
        self.cancel_for(Tool::Structure)
    }

    pub fn exterior_snapshot(&self, floor_id: &str) -> Result<String, String> {
        exterior::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn route_snapshot(&self, floor_id: &str) -> Result<String, String> {
        routes::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn route_scene(&self, floor_id: &str) -> Result<String, String> {
        routes::scene_json(self.editor.project(), floor_id)
    }

    pub fn route_legend(&self, phase: &str) -> Result<String, String> {
        routes::legend_json(self.editor.project(), phase)
    }

    /// Výkaz i CSV vznikají v jednom čtení potvrzené revize jediného Editoru.
    pub fn material_report(&self, phase: &str) -> Result<String, String> {
        reports::snapshot_json(self.editor.project(), phase)
    }

    /// Přehled a CSV ze stejného filtrovaného soupisu potvrzené varianty.
    pub fn network_overview(&self, phase: &str, systems: &str) -> Result<String, String> {
        crate::network_overview::snapshot_json(self.editor.project(), phase, systems)
    }

    pub fn begin_route_preview(&mut self) -> bool {
        self.begin_for(Tool::Routes)
    }

    pub fn preview_route_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Routes)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        routes::snapshot_json(preview, floor_id)
    }

    pub fn preview_route_scene(&self, floor_id: &str) -> Result<String, String> {
        let (_, gesture) = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        routes::scene_json(preview, floor_id)
    }

    pub fn preview_route_legend(&self, phase: &str) -> Result<String, String> {
        let (_, gesture) = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        routes::legend_json(preview, phase)
    }

    pub fn update_route_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Routes)?;
        let operation = routes::operation(input_json)?;
        match self.editor.update_preview(gesture, |source| {
            ::routes::edit::apply(source, floor_id, id, operation)
        }) {
            Ok(true) => self.preview_route_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_route_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Routes)
    }

    pub fn cancel_route_preview(&mut self) -> bool {
        self.cancel_for(Tool::Routes)
    }

    pub fn electrical_snapshot(&self, floor_id: &str) -> Result<String, String> {
        electrical::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn electrical_pointer_position(
        &self,
        floor_id: &str,
        fence_id: &str,
        x_mm: f64,
        y_mm: f64,
    ) -> Result<String, String> {
        electrical::pointer_position_json(self.editor.project(), floor_id, fence_id, x_mm, y_mm)
    }

    pub fn electrical_quarter_turn(&self, angle: f64) -> Result<f64, String> {
        ::electrical::geometry::quarter_turn(angle).ok_or("Neplatné natočení zařízení.".into())
    }

    pub fn electrical_dragged_angle(
        &self,
        dx: f64,
        dy: f64,
        shift: bool,
        free: bool,
        previous: f64,
    ) -> Result<f64, String> {
        ::electrical::geometry::dragged_angle(dx, dy, shift, free, previous)
            .ok_or("Neplatný úhel ukazatele.".into())
    }

    pub fn electrical_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        electrical::scene_json(self.editor.project(), floor_id, phase)
    }

    pub fn preview_electrical_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Electrical)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        electrical::scene_json(preview, floor_id, phase)
    }

    pub fn begin_electrical_preview(&mut self) -> bool {
        self.begin_for(Tool::Electrical)
    }

    pub fn preview_electrical_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Electrical)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        electrical::snapshot_json(preview, floor_id)
    }

    pub fn update_electrical_preview(
        &mut self,
        floor_id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Electrical)?;
        let operation = electrical::operation(input_json);
        match self.editor.update_preview(gesture, |source| {
            ::electrical::commands::apply(source, floor_id, operation?)
        }) {
            Ok(true) => self.preview_electrical_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_electrical_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Electrical)
    }

    pub fn cancel_electrical_preview(&mut self) -> bool {
        self.cancel_for(Tool::Electrical)
    }

    pub fn plumbing_snapshot(&self, floor_id: &str) -> Result<String, String> {
        plumbing::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn plumbing_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        plumbing::scene_json(self.editor.project(), floor_id, phase)
    }

    pub fn plumbing_target_compatible(
        &self,
        floor_id: &str,
        system: &str,
        device_id: &str,
    ) -> Result<bool, String> {
        plumbing::target_compatible(self.editor.project(), floor_id, system, device_id)
    }

    pub fn preview_plumbing_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Plumbing)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        plumbing::scene_json(preview, floor_id, phase)
    }

    pub fn begin_plumbing_preview(&mut self) -> bool {
        self.begin_for(Tool::Plumbing)
    }

    pub fn preview_plumbing_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Plumbing)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        plumbing::snapshot_json(preview, floor_id)
    }

    pub fn update_plumbing_preview(
        &mut self,
        floor_id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Plumbing)?;
        let operation = plumbing::operation(input_json);
        match self.editor.update_preview(gesture, |source| {
            ::plumbing::commands::apply(source, floor_id, operation?)
        }) {
            Ok(true) => self.preview_plumbing_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_plumbing_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Plumbing)
    }

    pub fn cancel_plumbing_preview(&mut self) -> bool {
        self.cancel_for(Tool::Plumbing)
    }

    pub fn gas_snapshot(&self, floor_id: &str) -> Result<String, String> {
        gas::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn gas_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        gas::scene_json(self.editor.project(), floor_id, phase)
    }

    pub fn preview_gas_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Gas)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        gas::scene_json(preview, floor_id, phase)
    }

    pub fn gas_target_compatible(&self, floor_id: &str, device_id: &str) -> Result<bool, String> {
        gas::target_compatible(self.editor.project(), floor_id, "gas", device_id)
    }

    pub fn begin_gas_preview(&mut self) -> bool {
        self.begin_for(Tool::Gas)
    }

    pub fn preview_gas_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Gas)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        gas::snapshot_json(preview, floor_id)
    }

    pub fn update_gas_preview(
        &mut self,
        floor_id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Gas)?;
        let operation = gas::operation(input_json);
        match self.editor.update_preview(gesture, |source| {
            ::gas::commands::apply(source, floor_id, operation?)
        }) {
            Ok(true) => self.preview_gas_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_gas_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Gas)
    }

    pub fn cancel_gas_preview(&mut self) -> bool {
        self.cancel_for(Tool::Gas)
    }

    pub fn radiator_snapshot(&self, floor_id: &str) -> Result<String, String> {
        heating::radiators::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn radiator_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        heating::radiators::scene_json(self.editor.project(), floor_id, phase)
    }

    pub fn preview_radiator_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        heating::radiators::scene_json(preview, floor_id, phase)
    }

    pub fn radiator_target_compatible(
        &self,
        floor_id: &str,
        device_id: &str,
    ) -> Result<bool, String> {
        heating::radiators::target_compatible(
            self.editor.project(),
            floor_id,
            "radiator",
            device_id,
        )
    }

    pub fn radiator_quarter_turn(&self, angle: f64) -> Result<f64, String> {
        ::heating::radiators::normal_angle(angle + 90.0)
            .ok_or("Neplatné natočení radiátoru.".into())
    }

    pub fn radiator_dragged_angle(
        &self,
        dx: f64,
        dy: f64,
        shift: bool,
        free: bool,
        previous: f64,
    ) -> Result<f64, String> {
        ::heating::radiators::dragged_angle(dx, dy, shift, free, previous)
            .ok_or("Neplatný úhel ukazatele.".into())
    }

    pub fn begin_heating_preview(&mut self) -> bool {
        self.begin_for(Tool::Heating)
    }

    pub fn preview_radiator_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        heating::radiators::snapshot_json(preview, floor_id)
    }

    pub fn update_radiator_preview(
        &mut self,
        floor_id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let operation = heating::radiators::operation(input_json);
        match self.editor.update_preview(gesture, |source| {
            ::heating::commands::apply(source, floor_id, operation?)
        }) {
            Ok(true) => self.preview_radiator_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_heating_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Heating)
    }

    pub fn cancel_heating_preview(&mut self) -> bool {
        self.cancel_for(Tool::Heating)
    }

    pub fn underfloor_snapshot(&self, floor_id: &str) -> Result<String, String> {
        heating::underfloor::snapshot_json(self.editor.project(), floor_id)
    }

    pub fn underfloor_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        heating::underfloor::scene_json(self.editor.project(), floor_id, phase)
    }

    pub fn preview_underfloor_scene(&self, floor_id: &str, phase: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        heating::underfloor::scene_json(preview, floor_id, phase)
    }

    pub fn preview_underfloor_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        heating::underfloor::snapshot_json(preview, floor_id)
    }

    pub fn update_underfloor_preview(
        &mut self,
        floor_id: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Heating)?;
        let operation = heating::underfloor::operation(input_json);
        match self.editor.update_preview(gesture, |source| {
            ::heating::underfloor::commands::apply(source, floor_id, operation?)
        }) {
            Ok(true) => self.preview_underfloor_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn exterior_scene(&self, floor_id: &str) -> Result<String, String> {
        exterior::scene_json(self.editor.project(), floor_id)
    }

    pub fn begin_exterior_preview(&mut self) -> bool {
        self.begin_for(Tool::Exterior)
    }

    pub fn preview_exterior_snapshot(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Exterior)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        exterior::snapshot_json(preview, floor_id)
    }

    pub fn preview_exterior_scene(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Exterior)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        exterior::scene_json(preview, floor_id)
    }

    pub fn update_fence_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        operation: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Exterior)?;
        let (create, input) =
            exterior::change::<serialization::v1::schema::Fence>(operation, input_json)?;
        match self.editor.update_preview(gesture, |source| {
            if !create {
                if let Some(input) = input.as_ref() {
                    return editor::changes::fence_routes::reposition(source, floor_id, id, input);
                }
            }
            ::exterior::fences::commands::fence(source, floor_id, id, create, input.as_ref())
        }) {
            Ok(true) => self.preview_exterior_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn update_gate_preview(
        &mut self,
        floor_id: &str,
        fence_id: &str,
        id: &str,
        operation: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Exterior)?;
        let (create, input) =
            exterior::change::<serialization::v1::schema::Gate>(operation, input_json)?;
        match self.editor.update_preview(gesture, |source| {
            ::exterior::fences::commands::gate(
                source,
                floor_id,
                fence_id,
                id,
                create,
                input.as_ref(),
            )
        }) {
            Ok(true) => self.preview_exterior_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn update_surface_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        operation: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Exterior)?;
        let (create, input) =
            exterior::change::<serialization::v1::schema::Outdoor>(operation, input_json)?;
        match self.editor.update_preview(gesture, |source| {
            ::exterior::surfaces::commands::apply(source, floor_id, id, create, input.as_ref())
        }) {
            Ok(true) => self.preview_exterior_snapshot(floor_id),
            Ok(false) => Err("Náhled zastaral.".into()),
            Err(error) => Err(error.to_string()),
        }
    }

    pub fn commit_exterior_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Exterior)
    }

    pub fn cancel_exterior_preview(&mut self) -> bool {
        self.cancel_for(Tool::Exterior)
    }

    pub fn drywall_scene(&self, floor_id: &str, before: bool) -> Result<String, String> {
        drywall::scene_json(self.editor.project(), floor_id, before)
    }

    pub fn begin_drywall_preview(&mut self) -> bool {
        self.begin_for(Tool::Drywall)
    }

    pub fn preview_drywall_scene(&self, floor_id: &str, before: bool) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Drywall)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        drywall::scene_json(preview, floor_id, before)
    }

    pub fn update_partition_grid_preview(
        &mut self,
        floor_id: &str,
        wall_id: &str,
        operation: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Drywall)?;
        let input = drywall::partition_input(operation, input_json)?;
        let check = input.is_some();
        match self.editor.update_preview(gesture, |source| {
            ::drywall::partitions::commands::apply(source, floor_id, wall_id, input.as_ref())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        if check {
            let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
            if let Err(error) = drywall::validate_partition(preview, floor_id, wall_id) {
                self.cancel_for(Tool::Drywall);
                return Err(error);
            }
        }
        self.preview_drywall_scene(floor_id, false)
    }

    pub fn update_ceiling_grid_preview(
        &mut self,
        floor_id: &str,
        id: &str,
        operation: &str,
        input_json: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Drywall)?;
        let (create, input) = drywall::ceiling_input(operation, input_json)?;
        let check = input.is_some();
        match self.editor.update_preview(gesture, |source| {
            ::drywall::ceilings::commands::apply(source, floor_id, id, create, input.as_ref())
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        if check {
            let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
            if let Err(error) = drywall::validate_ceiling(preview, floor_id, id) {
                self.cancel_for(Tool::Drywall);
                return Err(error);
            }
        }
        self.preview_drywall_scene(floor_id, false)
    }

    pub fn commit_drywall_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Drywall)
    }

    pub fn cancel_drywall_preview(&mut self) -> bool {
        self.cancel_for(Tool::Drywall)
    }

    pub fn preview_stair_layout(&self, floor_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Stairs)?;
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        stairs::layout_json(preview, floor_id)
    }

    pub fn begin_stair_preview(&mut self) -> bool {
        self.begin_for(Tool::Stairs)
    }

    pub fn stair_defaults(&self, floor_id: &str) -> Result<String, String> {
        let (to_floor_id, rise_mm, rises) =
            architecture::stairs::default_upper(self.editor.project(), floor_id)
                .ok_or("Nejdřív přidejte vyšší podlaží.")?;
        Ok(serde_json::json!({"to_floor_id":to_floor_id,"rise_mm":rise_mm,"rises":rises,"width_mm":950}).to_string())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn update_stair_preview(
        &mut self,
        floor_id: &str,
        stair_id: &str,
        create: bool,
        ax_mm: f64,
        ay_mm: f64,
        bx_mm: f64,
        by_mm: f64,
        width_mm: f64,
        rises: u32,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Stairs)?;
        let change = architecture::stairs::Change {
            a: PlanPoint(ax_mm, ay_mm),
            b: PlanPoint(bx_mm, by_mm),
            width_mm,
            rises,
        };
        match self.editor.update_preview(gesture, |source| {
            architecture::stairs::apply(source, floor_id, stair_id, create, Some(&change))
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_stair_layout(floor_id)
    }

    pub fn update_stair_remove_preview(
        &mut self,
        floor_id: &str,
        stair_id: &str,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Stairs)?;
        match self.editor.update_preview(gesture, |source| {
            architecture::stairs::apply(source, floor_id, stair_id, false, None)
        }) {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        self.preview_stair_layout(floor_id)
    }

    pub fn commit_stair_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Stairs)
    }

    pub fn cancel_stair_preview(&mut self) -> bool {
        self.cancel_for(Tool::Stairs)
    }

    pub fn opening_snapshot(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let selection = openings::selection(floor_id, wall_id, opening_id);
        openings::snapshot_json(self.editor.project(), &selection)
    }

    pub fn opening_plan(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let selection = openings::selection(floor_id, wall_id, opening_id);
        preview::openings::scene_json(self.editor.project(), &selection)
    }

    pub fn preview_opening_plan(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let selection = openings::selection(floor_id, wall_id, opening_id);
        let gesture = Self::for_tool(&self.gesture, Tool::Opening)?;
        let project = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        preview::openings::scene_json(project, &selection)
    }

    /// Místní 3D geometrie a řez z potvrzené varianty.
    pub fn opening_local_scene(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let selection = openings::selection(floor_id, wall_id, opening_id);
        preview::openings::local_scene_json(self.editor.project(), &selection)
    }

    /// Stejné scény z platného gesta téhož editoru.
    pub fn preview_opening_local_scene(
        &self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
    ) -> Result<String, String> {
        let selection = openings::selection(floor_id, wall_id, opening_id);
        let gesture = Self::for_tool(&self.gesture, Tool::Opening)?;
        let project = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        preview::openings::local_scene_json(project, &selection)
    }

    pub fn begin_opening_preview(&mut self) -> bool {
        self.begin_for(Tool::Opening)
    }

    pub fn update_opening_preview(
        &mut self,
        floor_id: &str,
        wall_id: &str,
        opening_id: &str,
        field: &str,
        lintel_id: &str,
        value_mm: f64,
    ) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Opening)?;
        let selection = openings::selection(floor_id, wall_id, opening_id);
        let change = openings::change(field, lintel_id, value_mm)?;
        match self
            .editor
            .update_preview(gesture, |source| resize::apply(source, &selection, change))
        {
            Ok(true) => {}
            Ok(false) => return Err("Náhled zastaral.".into()),
            Err(error) => return Err(error.to_string()),
        }
        let preview = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        openings::snapshot_json(preview, &selection)
    }

    pub fn commit_opening_preview(&mut self) -> Result<bool, String> {
        self.commit_for(Tool::Opening)
    }

    pub fn cancel_opening_preview(&mut self) -> bool {
        self.cancel_for(Tool::Opening)
    }

    pub fn dimension_tool(&self, floor_id: &str) -> Result<DimensionTool, String> {
        if self.gesture.is_some() {
            return Err("Nejprve ukončete náhled.".into());
        }
        let floor = self
            .editor
            .project()
            .building()
            .floors
            .iter()
            .find(|f| f.id == floor_id)
            .ok_or("Chybí podlaží.")?;
        Ok(DimensionTool::new(floor, self.editor.revision()))
    }

    #[allow(clippy::too_many_arguments)]
    pub fn dimension_input(
        &mut self,
        tool: &mut DimensionTool,
        x: f64,
        y: f64,
        scale: f64,
        free: bool,
        id: Option<String>,
    ) -> Result<String, String> {
        if self.gesture.is_some() || &tool.revision != self.editor.revision() {
            return Err("Návrh kóty už není aktuální.".into());
        }
        let floor = self
            .editor
            .project()
            .building()
            .floors
            .iter()
            .find(|f| f.id == tool.floor_id)
            .ok_or("Chybí podlaží.")?;
        let (preview, change) = tool.input(floor, PlanPoint(x, y), scale, free, id)?;
        if let Some(d) = change {
            self.edit(|source| {
                let floor = source
                    .floors
                    .iter_mut()
                    .find(|f| f.id == tool.floor_id)
                    .ok_or("Chybí podlaží.")?;
                floor.dimensions.push(d);
                Ok(())
            })?;
        }
        Ok(preview)
    }

    pub fn wall_snapshot(&self, floor_id: &str, wall_id: &str) -> Result<String, String> {
        walls::snapshot_json(self.editor.project(), &walls::selection(floor_id, wall_id))
    }

    pub fn preview_wall_snapshot(&self, floor_id: &str, wall_id: &str) -> Result<String, String> {
        let gesture = Self::for_tool(&self.gesture, Tool::Wall)?;
        let project = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        walls::snapshot_json(project, &walls::selection(floor_id, wall_id))
    }

    pub fn begin_wall_preview(&mut self) -> bool {
        self.begin_for(Tool::Wall)
    }

    pub fn update_wall_preview(
        &mut self,
        floor_id: &str,
        wall_id: &str,
        length_mm: Option<f64>,
        thickness_mm: Option<f64>,
        material: Option<String>,
    ) -> Result<String, String> {
        if self.pointer_owner.is_some() {
            return Err("Náhled patří ukazateli.".into());
        }
        let gesture = Self::for_tool(&self.gesture, Tool::Wall)?;
        walls::update_preview(
            &mut self.editor,
            gesture,
            &walls::selection(floor_id, wall_id),
            walls::change(length_mm, thickness_mm, material.as_deref()),
        )
    }

    pub fn update_wall_split_preview(
        &mut self,
        floor_id: &str,
        wall_id: &str,
        offset_mm: f64,
        new_wall_id: &str,
    ) -> Result<String, String> {
        if self.pointer_owner.is_some() {
            return Err("Náhled patří ukazateli.".into());
        }
        let gesture = Self::for_tool(&self.gesture, Tool::Wall)?;
        walls::update_split_preview(
            &mut self.editor,
            gesture,
            &walls::selection(floor_id, wall_id),
            offset_mm,
            new_wall_id,
        )
    }

    pub fn commit_wall_preview(&mut self) -> Result<bool, String> {
        if self.pointer_owner.is_some() {
            return Err("Náhled patří ukazateli.".into());
        }
        self.commit_for(Tool::Wall)
    }

    pub fn cancel_wall_preview(&mut self) -> bool {
        if self.pointer_owner.is_some() {
            return false;
        }
        self.cancel_for(Tool::Wall)
    }

    pub fn undo(&mut self) -> Result<bool, String> {
        self.gesture = None;
        self.pointer_owner = None;
        self.editor.undo().map_err(|error| error.to_string())
    }

    pub fn redo(&mut self) -> Result<bool, String> {
        self.gesture = None;
        self.pointer_owner = None;
        self.editor.redo().map_err(|error| error.to_string())
    }

    pub fn undo_count(&self) -> usize {
        self.editor.undo_usage().entries
    }
    pub fn redo_count(&self) -> usize {
        self.editor.redo_usage().entries
    }
}

impl VariantProject {
    fn for_tool(active: &Option<(Tool, Gesture)>, tool: Tool) -> Result<&Gesture, String> {
        match active {
            Some((owner, gesture)) if *owner == tool => Ok(gesture),
            Some(_) => Err("Náhled patří jinému nástroji.".into()),
            None => Err("Náhled nebyl zahájen.".into()),
        }
    }

    fn begin_for(&mut self, tool: Tool) -> bool {
        if self.pointer_owner.is_some() {
            return false;
        }
        if self
            .gesture
            .as_ref()
            .is_some_and(|(owner, _)| *owner != tool)
        {
            return false;
        }
        let revision = self.editor.revision().clone();
        self.gesture = self.editor.begin_preview(&revision).map(|g| (tool, g));
        self.gesture.is_some()
    }

    fn commit_for(&mut self, tool: Tool) -> Result<bool, String> {
        let gesture = Self::for_tool(&self.gesture, tool)?;
        let result = self
            .editor
            .commit_preview(gesture)
            .map_err(|error| error.to_string())?;
        self.gesture = None;
        match result {
            Commit::Applied => Ok(true),
            Commit::Unchanged => Ok(false),
            Commit::Stale => Err("Náhled zastaral.".into()),
        }
    }

    fn cancel_for(&mut self, tool: Tool) -> bool {
        let Ok(gesture) = Self::for_tool(&self.gesture, tool) else {
            return false;
        };
        let cancelled = self.editor.cancel_preview(gesture);
        self.gesture = None;
        cancelled
    }

    fn edit(
        &mut self,
        change: impl FnOnce(&mut serialization::v1::schema::Project) -> Result<(), String>,
    ) -> Result<(), String> {
        self.gesture = None;
        self.pointer_owner = None;
        let revision = self.editor.revision().clone();
        let gesture = self
            .editor
            .begin_preview(&revision)
            .ok_or("Revize se změnila.")?;
        self.editor
            .update_preview(&gesture, change)
            .map_err(|error| error.to_string())?;
        self.editor
            .commit_preview(&gesture)
            .map_err(|error| error.to_string())?;
        Ok(())
    }
}
