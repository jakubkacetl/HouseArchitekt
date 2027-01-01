//! JSON hranice pro editační návrhy tras v jediném Editoru.
use architecture::rooms::Phase;
use routes::edit::Operation;
use serde::Deserialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum Input {
    Create { route: schema::Installation },
    MoveVertex { index: usize, target: schema::Point },
    InsertVertex { index: usize, at: schema::Point },
    MoveSegment { index: usize, dx: f64, dy: f64 },
    MoveEndpoint { index: usize, target: schema::Point },
}

pub fn operation(json: &str) -> Result<Operation, String> {
    match serde_json::from_str::<Input>(json).map_err(|error| error.to_string())? {
        Input::Create { route } => Ok(Operation::Create(route)),
        Input::MoveVertex { index, target } => Ok(Operation::MoveVertex { index, target }),
        Input::InsertVertex { index, at } => Ok(Operation::InsertVertex { index, at }),
        Input::MoveSegment { index, dx, dy } => Ok(Operation::MoveSegment { index, dx, dy }),
        Input::MoveEndpoint { index, target } => Ok(Operation::MoveEndpoint { index, target }),
    }
}

pub fn snapshot_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let routes: Vec<_> = match &floor.installations {
        Field::Value(items) => items
            .iter()
            .filter(|item| matches!(&item.points, Field::Value(_)))
            .collect(),
        _ => Vec::new(),
    };
    serde_json::to_string(&routes).map_err(|error| error.to_string())
}

pub fn scene_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    serde_json::to_string(&views::routes::scene(project, floor_id, Phase::All)?)
        .map_err(|error| error.to_string())
}

pub fn legend_json(project: &WorkingProject, phase: &str) -> Result<String, String> {
    let phase = match phase {
        "all" => Phase::All,
        "before" => Phase::Before,
        "after" => Phase::After,
        "existing" => Phase::Existing,
        "removed" => Phase::Removed,
        "new" => Phase::New,
        _ => return Err("Neznámý filtr fáze legendy tras.".into()),
    };
    serde_json::to_string(&views::routes::legend(project, phase)?)
        .map_err(|error| error.to_string())
}
