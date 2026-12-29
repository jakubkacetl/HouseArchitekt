//! Společný kontrakt D112 a ručního podhledu; odvozená geometrie se doplní zvlášť.

use crate::materials::{self, BoardKind};
use serialization::v1::schema::{self, Field};

#[derive(Clone, Copy, Debug)]
pub struct LoadClass {
    pub limit_kg_m2: f64,
    pub main_spacing_mm: f64,
    pub hanger_spacing_mm: f64,
}
pub const LOAD_CLASSES: [LoadClass; 3] = [
    LoadClass {
        limit_kg_m2: 15.0,
        main_spacing_mm: 1000.0,
        hanger_spacing_mm: 950.0,
    },
    LoadClass {
        limit_kg_m2: 30.0,
        main_spacing_mm: 1000.0,
        hanger_spacing_mm: 750.0,
    },
    LoadClass {
        limit_kg_m2: 50.0,
        main_spacing_mm: 800.0,
        hanger_spacing_mm: 700.0,
    },
];
pub const MOUNT_SPACING_MM: f64 = 500.0;

#[derive(Clone, Copy, Debug)]
pub struct Assembly {
    pub board: BoardKind,
    pub layers: u32,
    pub extra_mass_kg_m2: f64,
    pub drop_mm: f64,
    pub reserve_percent: u32,
}

impl Assembly {
    pub fn from_v1(grid: &schema::CeilingGrid) -> Result<Option<Self>, &'static str> {
        if !matches!(&grid.system, Field::Value(system) if system == "d112") {
            return Ok(None);
        }
        let layers = match grid.layers {
            Field::Value(value @ 1..=2) => value,
            _ => return Err("Počet vrstev D112 musí být 1 nebo 2."),
        };
        let board = match &grid.board {
            Field::Value(id) => BoardKind::parse(id).ok_or("Neznámý typ desky D112.")?,
            _ => BoardKind::White,
        };
        let extra_mass_kg_m2 = match grid.extra_mass {
            Field::Value(value) => value,
            _ => 0.0,
        };
        let drop_mm = match grid.drop {
            Field::Value(value) => f64::from(value),
            _ => return Err("Chybí snížení podhledu."),
        };
        let reserve_percent = match grid.reserve {
            Field::Value(value) => value,
            _ => return Err("Chybí rezerva opláštění."),
        };
        let assembly = Self {
            board,
            layers,
            extra_mass_kg_m2,
            drop_mm,
            reserve_percent,
        };
        if !extra_mass_kg_m2.is_finite()
            || !(0.0..=materials::LOAD_LIMIT_KG_M2).contains(&extra_mass_kg_m2)
            || reserve_percent > 30
            || assembly.suspension_mm() < 15.0
        {
            return Err("Skladba nebo zatížení podhledu je neplatné.");
        }
        Ok(Some(assembly))
    }
    pub fn suspension_mm(self) -> f64 {
        self.drop_mm - (54.0 + f64::from(self.layers) * materials::BOARD_THICKNESS_MM)
    }
    pub fn board_mass_kg_m2(self) -> f64 {
        materials::board_mass_kg_m2(self.board, self.layers)
    }
}
