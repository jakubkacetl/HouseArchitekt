//! Změna pouze uloženého `sdkGrid` vybrané v1 zdi. Ostatní pole patří původnímu projektu.
use serialization::v1::schema::{self, Field};

pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    wall_id: &str,
    change: Option<&schema::WallGrid>,
) -> Result<(), String> {
    let wall = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?
        .walls
        .iter_mut()
        .find(|wall| wall.id == wall_id)
        .ok_or("Chybí zeď.")?;
    if let Some(change) = change {
        if !(100..=625).contains(&change.spacing) || !matches!(change.jambs.as_str(), "cw" | "ua") {
            return Err("Neplatná rozteč nebo profil ostění SDK.".into());
        }
        match &mut wall.sdk_grid {
            Field::Value(grid) => {
                grid.spacing = change.spacing;
                grid.jambs = change.jambs.clone();
            }
            field => *field = Field::Value(change.clone()),
        }
    } else if matches!(&wall.sdk_grid, Field::Value(_)) {
        wall.sdk_grid = Field::Missing;
    } else {
        return Err("Rastr SDK už není dostupný.".into());
    }
    Ok(())
}
