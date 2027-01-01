//! Elektro-specifická kolize se stavebním otvorem a uchycení na plot.
//! Obecné v1 limity znovu ověřuje `mapping::edit` ve sdíleném Editoru.
use crate::{geometry, model};
use exterior::fences::{self, Point};
use serialization::v1::schema::{self, Field};

pub fn placement(item: &schema::Installation, floor: &schema::Floor) -> Result<(), String> {
    if item.system != "electricity" {
        return Err("Prvek nepatří k elektroinstalaci.".into());
    }
    let kind = model::kind(&item.kind).ok_or("Neznámý typ elektroprvku.")?;
    if kind.shape != model::Shape::Device {
        return Err("Očekává se bodový elektroprvek.".into());
    }
    let Field::Value(p) = &item.p else {
        return Err("Chybí poloha elektroprvku.".into());
    };
    if !p.x.is_finite() || !p.y.is_finite() {
        return Err("Poloha elektroprvku není konečná.".into());
    }
    let (width, depth, _) = geometry::size(item).ok_or("Neplatný počet v elektro skupině.")?;
    if let Field::Value(fence_id) = &item.fence_id {
        if !kind.fence_mountable {
            return Err("Tento typ zařízení se na plot nemontuje.".into());
        }
        let fences = match &floor.fences {
            Field::Value(items) => items.as_slice(),
            _ => &[],
        };
        let fence = fences
            .iter()
            .find(|fence| &fence.id == fence_id)
            .ok_or("Chybí plot zařízení.")?;
        let proposal = fences::propose_reposition_with_routes(
            floor,
            fence,
            Point::from(&fence.a),
            Point::from(&fence.b),
        )
        .map_err(|error| format!("Uchycení na plot odmítnuto: {error:?}"))?;
        if !proposal.devices.iter().any(|device| device.id == item.id) {
            return Err("Zařízení není připojené k vybranému plotu.".into());
        }
    }
    if !kind.wall_mounted {
        return Ok(());
    }
    let angle = geometry::angle(item).to_radians();
    let local_x = (angle.cos(), angle.sin());
    let local_y = (-angle.sin(), angle.cos());
    for wall in &floor.walls {
        let dx = wall.b.x - wall.a.x;
        let dy = wall.b.y - wall.a.y;
        let length = dx.hypot(dy);
        if length <= 0.0 {
            continue;
        }
        let axis = (dx / length, dy / length);
        let from_a = (p.x - wall.a.x, p.y - wall.a.y);
        let across = (from_a.1 * axis.0 - from_a.0 * axis.1).abs();
        if across > wall.thickness / 2.0 + 1e-8 {
            continue;
        }
        let offset = from_a.0 * axis.0 + from_a.1 * axis.1;
        let half_span = width / 2.0 * (local_x.0 * axis.0 + local_x.1 * axis.1).abs()
            + depth / 2.0 * (local_y.0 * axis.0 + local_y.1 * axis.1).abs();
        if wall.openings.iter().any(|opening| {
            let start = opening.offset - opening.width / 2.0;
            let end = opening.offset + opening.width / 2.0;
            offset + half_span >= start - 1e-8 && offset - half_span <= end + 1e-8
        }) {
            return Err("Elektroprvek zasahuje do otvoru okna nebo dveří.".into());
        }
    }
    Ok(())
}
