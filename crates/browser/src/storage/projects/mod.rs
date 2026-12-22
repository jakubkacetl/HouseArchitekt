//! Zkušební varianty ukládané jako samostatné projekty v1.

use serialization::v1::{decode, encode, mapping, schema::Field};
use wasm_bindgen::prelude::*;

const REFERENCE_PROJECT: &str = include_str!("../../../../../docs/rust/reference/dum-v1.json");

#[wasm_bindgen]
pub struct VariantProject(decode::WorkingProject);

#[wasm_bindgen]
impl VariantProject {
    pub fn from_reference() -> Result<Self, String> {
        Self::open(REFERENCE_PROJECT)
    }

    pub fn open(json: &str) -> Result<Self, String> {
        decode::from_json(json)
            .map(Self)
            .map_err(|error| error.to_string())
    }

    pub fn rename(&mut self, name: &str) -> Result<(), String> {
        let name = name.trim();
        if name.is_empty() {
            return Err("Zadejte název varianty.".into());
        }
        self.edit(|source| source.name = name.into())
    }

    pub fn select_floor(&mut self, id: &str) -> Result<(), String> {
        self.edit(|source| source.active = Field::Value(id.into()))
    }

    pub fn to_json(&self) -> Result<String, String> {
        encode::to_json(&self.0).map_err(|error| error.to_string())
    }
}

impl VariantProject {
    fn edit(
        &mut self,
        change: impl FnOnce(&mut serialization::v1::schema::Project),
    ) -> Result<(), String> {
        let edited = mapping::edit(&self.0, |source| {
            change(source);
            Ok::<_, std::convert::Infallible>(())
        })
        .map_err(|error| error.to_string())?;
        if let Some(edited) = edited {
            self.0 = edited;
        }
        Ok(())
    }
}
