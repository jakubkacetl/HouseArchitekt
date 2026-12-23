//! Jediný editor otevřené varianty; náhledy a historie běží nad jejím potvrzeným projektem.

use crate::preview;
use crate::tools::openings;
use architecture::openings::resize;
use editor::{Commit, Editor, Gesture};
use serialization::v1::{decode, encode, schema::Field};
use wasm_bindgen::prelude::*;

const REFERENCE_PROJECT: &str = include_str!("../../../../../docs/rust/reference/dum-v1.json");

#[wasm_bindgen]
pub struct VariantProject {
    editor: Editor,
    gesture: Option<Gesture>,
}

#[wasm_bindgen]
impl VariantProject {
    pub fn from_reference() -> Result<Self, String> {
        Self::open(REFERENCE_PROJECT)
    }

    pub fn open(json: &str) -> Result<Self, String> {
        decode::from_json(json)
            .map(|project| Self {
                editor: Editor::new(project),
                gesture: None,
            })
            .map_err(|error| error.to_string())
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

    pub fn to_json(&self) -> Result<String, String> {
        encode::to_json(self.editor.project()).map_err(|error| error.to_string())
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
        let gesture = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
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
        let gesture = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
        let project = self.editor.preview(gesture).ok_or("Náhled není platný.")?;
        preview::openings::local_scene_json(project, &selection)
    }

    pub fn begin_opening_preview(&mut self) -> bool {
        let revision = self.editor.revision().clone();
        self.gesture = self.editor.begin_preview(&revision);
        self.gesture.is_some()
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
        let gesture = self.gesture.as_ref().ok_or("Náhled nebyl zahájen.")?;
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
        let gesture = self.gesture.take().ok_or("Náhled nebyl zahájen.")?;
        match self
            .editor
            .commit_preview(&gesture)
            .map_err(|error| error.to_string())?
        {
            Commit::Applied => Ok(true),
            Commit::Unchanged => Ok(false),
            Commit::Stale => Err("Náhled zastaral.".into()),
        }
    }

    pub fn cancel_opening_preview(&mut self) -> bool {
        self.gesture
            .take()
            .is_some_and(|gesture| self.editor.cancel_preview(&gesture))
    }

    pub fn undo(&mut self) -> Result<bool, String> {
        self.gesture = None;
        self.editor.undo().map_err(|error| error.to_string())
    }

    pub fn redo(&mut self) -> Result<bool, String> {
        self.gesture = None;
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
    fn edit(
        &mut self,
        change: impl FnOnce(&mut serialization::v1::schema::Project) -> Result<(), String>,
    ) -> Result<(), String> {
        self.gesture = None;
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
