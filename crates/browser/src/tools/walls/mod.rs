//! Převod hodnot formuláře a snímku zdi na rozhraní webu.
use architecture::walls::{self, Change, Error, Selection};
use primitives::Mm;
use serialization::v1::decode::WorkingProject;

pub fn selection(floor_id: &str, wall_id: &str) -> Selection {
    Selection {
        floor_id: floor_id.into(),
        wall_id: wall_id.into(),
    }
}

pub fn change(
    length_mm: Option<f64>,
    thickness_mm: Option<f64>,
    material: Option<&str>,
) -> Result<Change<'_>, Error> {
    Ok(Change {
        length: length_mm
            .map(|v| Mm::new(v).ok_or(Error::InvalidLength))
            .transpose()?,
        thickness: thickness_mm
            .map(|v| Mm::new(v).ok_or(Error::InvalidThickness))
            .transpose()?,
        material,
        ..Change::default()
    })
}

pub fn shift_a(shift_mm: f64) -> Result<Change<'static>, Error> {
    Ok(Change {
        a_shift: Some(Mm::new(shift_mm).ok_or(Error::InvalidLength)?),
        ..Change::default()
    })
}

pub fn snapshot_json(project: &WorkingProject, selection: &Selection) -> Result<String, String> {
    let plan = views::walls::plan(project, selection).map_err(|error| error.to_string())?;
    serde_json::to_string(&plan).map_err(|error| error.to_string())
}

/// Editor vždy zneplatní předchozí návrh i při chybě převodu vstupu.
/// Do kopie v1 promítáme jen ověřené zdi dotčeného podlaží.
pub fn update_preview(
    editor: &mut editor::Editor,
    gesture: &editor::Gesture,
    selection: &Selection,
    input: Result<Change<'_>, Error>,
) -> Result<String, String> {
    let proposal = input.map_err(|error| error.to_string()).and_then(|change| {
        walls::propose(editor.project(), selection, change).map_err(|error| error.to_string())
    });
    let current = editor
        .update_preview(gesture, |source| {
            if let Some(candidate) = proposal? {
                let changed = candidate
                    .source()
                    .floors
                    .iter()
                    .find(|floor| floor.id == selection.floor_id)
                    .ok_or_else(|| Error::FloorNotFound.to_string())?;
                let floor = source
                    .floors
                    .iter_mut()
                    .find(|floor| floor.id == selection.floor_id)
                    .ok_or_else(|| Error::FloorNotFound.to_string())?;
                floor.walls.clone_from(&changed.walls);
            }
            Ok::<_, String>(())
        })
        .map_err(|error| error.to_string())?;
    if !current {
        return Err("Náhled zastaral.".into());
    }
    snapshot_json(
        editor.preview(gesture).unwrap_or_else(|| editor.project()),
        selection,
    )
}
