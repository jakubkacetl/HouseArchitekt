//! Zachovává v1 `extra` i ID při úpravě. Geometrie se nikdy neukládá do dalšího modelu.
use serialization::v1::schema::{self, Field};

pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    create: bool,
    change: Option<&schema::CeilingGrid>,
) -> Result<(), String> {
    let floor = source
        .floors
        .iter_mut()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let grids = match &mut floor.ceiling_grids {
        Field::Value(grids) => grids,
        field if create => {
            *field = Field::Value(Vec::new());
            let Field::Value(grids) = field else {
                unreachable!()
            };
            grids
        }
        _ => return Err("Rastr podhledu už není dostupný.".into()),
    };
    let existing = grids.iter().position(|grid| grid.id == id);
    if create {
        if id.is_empty() || existing.is_some() || change.is_none() {
            return Err("Nový podhled potřebuje jedinečné ID a skladbu.".into());
        }
        let mut grid = change.expect("ověřený vstup").clone();
        grid.id = id.into();
        grids.push(grid);
    } else {
        let index = existing.ok_or("Rastr podhledu už není dostupný.")?;
        if let Some(change) = change {
            let grid = &mut grids[index];
            grid.room_anchor.x = change.room_anchor.x;
            grid.room_anchor.y = change.room_anchor.y;
            grid.direction = change.direction.clone();
            grid.mount = change.mount.clone();
            grid.main = change.main.clone();
            grid.hanger = change.hanger.clone();
            grid.system = change.system.clone();
            grid.layers = change.layers.clone();
            grid.mass = change.mass.clone();
            grid.board = change.board.clone();
            grid.extra_mass = change.extra_mass.clone();
            grid.drop = change.drop.clone();
            grid.reserve = change.reserve.clone();
            grid.substrate = change.substrate.clone();
        } else {
            grids.remove(index);
        }
    }
    Ok(())
}
