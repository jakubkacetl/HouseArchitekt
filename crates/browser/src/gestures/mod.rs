//! Životní cyklus ukazatele pro náhled zdi nad editorem aktivní varianty.
pub mod snapping;
use crate::storage::projects::VariantProject;
use crate::tools::walls;
use wasm_bindgen::prelude::*;

enum Handle {
    EndA,
    EndB,
    Thickness { nx: f64, ny: f64 },
}

/// Jeden aktivní ukazatel. Potvrzení volá společný editor právě jednou.
#[wasm_bindgen]
pub struct WallGesture {
    token: u64,
    pointer_id: i32,
    floor_id: String,
    wall_id: String,
    start_x: f64,
    start_y: f64,
    pixels_per_mm: f64,
    axis_x: f64,
    axis_y: f64,
    length_mm: f64,
    thickness_mm: f64,
    handle: Handle,
    active: bool,
}

#[wasm_bindgen]
impl WallGesture {
    /// `handle` je `end-a`, `end-b` nebo `thickness`; normála je jednotková.
    #[allow(clippy::too_many_arguments)]
    pub fn begin(
        project: &mut VariantProject,
        pointer_id: i32,
        floor_id: &str,
        wall_id: &str,
        handle: &str,
        start_x: f64,
        start_y: f64,
        pixels_per_mm: f64,
        normal_x: f64,
        normal_y: f64,
    ) -> Result<WallGesture, String> {
        if !pixels_per_mm.is_finite() || pixels_per_mm <= 0.0 {
            return Err("Neplatné měřítko plánu.".into());
        }
        let snapshot = project.wall_geometry(floor_id, wall_id)?;
        let ax = snapshot.a.x.value();
        let ay = snapshot.a.y.value();
        let bx = snapshot.b.x.value();
        let by = snapshot.b.y.value();
        let length_mm = snapshot.length.value();
        let thickness_mm = snapshot.thickness.value();
        if length_mm <= 0.0 || !start_x.is_finite() || !start_y.is_finite() {
            return Err("Neplatná geometrie zdi.".into());
        }
        let handle = match handle {
            "end-a" => Handle::EndA,
            "end-b" => Handle::EndB,
            "thickness"
                if normal_x.is_finite()
                    && normal_y.is_finite()
                    && (normal_x.hypot(normal_y) - 1.0).abs() < 1e-6 =>
            {
                Handle::Thickness {
                    nx: normal_x,
                    ny: normal_y,
                }
            }
            _ => return Err("Neznámý úchyt zdi.".into()),
        };
        let token = project
            .begin_wall_pointer_preview()
            .ok_or("Jiné gesto už používá editor.")?;
        Ok(WallGesture {
            token,
            pointer_id,
            floor_id: floor_id.into(),
            wall_id: wall_id.into(),
            start_x,
            start_y,
            pixels_per_mm,
            axis_x: (bx - ax) / length_mm,
            axis_y: (by - ay) / length_mm,
            length_mm,
            thickness_mm,
            handle,
            active: true,
        })
    }

    /// Cizí ukazatel nic nemění. Chybný návrh zneplatní předchozí platný náhled.
    pub fn pointer_move(
        &mut self,
        project: &mut VariantProject,
        pointer_id: i32,
        x: f64,
        y: f64,
    ) -> Result<Option<String>, String> {
        if !self.active || self.pointer_id != pointer_id {
            return Ok(None);
        }
        if !x.is_finite() || !y.is_finite() {
            return Err("Neplatná poloha ukazatele.".into());
        }
        let dx = (x - self.start_x) / self.pixels_per_mm;
        let dy = (y - self.start_y) / self.pixels_per_mm;
        let input = match self.handle {
            Handle::EndA => {
                let delta = (dx * self.axis_x + dy * self.axis_y + 0.5).floor();
                walls::shift_a(delta)
            }
            Handle::EndB => {
                let delta = (dx * self.axis_x + dy * self.axis_y + 0.5).floor();
                walls::change(Some(self.length_mm + delta), None, None)
            }
            Handle::Thickness { nx, ny } => {
                let delta = (2.0 * (dx * nx + dy * ny) + 0.5).floor();
                walls::change(
                    None,
                    Some((self.thickness_mm + delta).clamp(30.0, 5000.0)),
                    None,
                )
            }
        };
        project
            .update_wall_pointer_preview(self.token, &self.floor_id, &self.wall_id, input)
            .map(Some)
    }

    /// Jeden pointerup je nejvýše jeden krok historie; neplatná poloha gesto zahodí.
    pub fn pointer_up(
        &mut self,
        project: &mut VariantProject,
        pointer_id: i32,
        x: f64,
        y: f64,
    ) -> Result<bool, String> {
        if !self.active || self.pointer_id != pointer_id {
            return Ok(false);
        }
        if let Err(error) = self.pointer_move(project, pointer_id, x, y) {
            self.cancel(project, pointer_id);
            return Err(error);
        }
        self.active = false;
        project.commit_wall_pointer_preview(self.token)
    }

    /// Escape, pointercancel a lostpointercapture volají stejnou cestu.
    pub fn cancel(&mut self, project: &mut VariantProject, pointer_id: i32) -> bool {
        if !self.active || self.pointer_id != pointer_id {
            return false;
        }
        self.active = false;
        project.cancel_wall_pointer_preview(self.token)
    }
}
