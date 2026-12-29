//! Společný kontrakt D112 a ručního podhledu nad odvozeným obrysem místnosti.

pub mod commands;
mod geometry;
pub use geometry::{derive, Layout, MaterialQuantities, Segment};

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
    /// Starší v1 záznam bez `board` uchovává ručně zadanou celkovou hmotnost.
    pub legacy_total_mass_kg_m2: Option<f64>,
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
        let (board, legacy_total_mass_kg_m2) = match &grid.board {
            Field::Value(id) => (BoardKind::parse(id).ok_or("Neznámý typ desky D112.")?, None),
            _ => (
                BoardKind::White,
                match grid.mass {
                    Field::Value(mass) => Some(mass),
                    _ => return Err("Chybí hmotnost staršího podhledu."),
                },
            ),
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
            legacy_total_mass_kg_m2,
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
    pub fn direct_hanger(self) -> bool {
        self.suspension_mm() <= 180.0
    }

    /// Vstupní délky dodá odvozený rastr; třída zatížení může změnit nosné rozteče.
    pub fn estimate(
        self,
        area_m2: f64,
        main_length_mm: f64,
        mount_length_mm: f64,
        perimeter_mm: f64,
    ) -> Result<MassEstimate, &'static str> {
        if !area_m2.is_finite()
            || area_m2 <= 0.0
            || [main_length_mm, mount_length_mm, perimeter_mm]
                .iter()
                .any(|value| !value.is_finite() || *value < 0.0)
        {
            return Err("Neplatná plocha nebo délka profilů.");
        }
        let profile_mass_kg_m2 =
            (0.55 * (main_length_mm + mount_length_mm) + 0.37 * perimeter_mm) / 1000.0 / area_m2;
        let board_mass_kg_m2 = self.board_mass_kg_m2();
        let basic_mass_kg_m2 = board_mass_kg_m2 + profile_mass_kg_m2;
        let total_kg_m2 = self.legacy_total_mass_kg_m2.unwrap_or_else(|| {
            ((basic_mass_kg_m2 + materials::ACCESSORY_ALLOWANCE_KG_M2 + self.extra_mass_kg_m2)
                * 10.0
                - 1e-8)
                .ceil()
                / 10.0
        });
        if total_kg_m2 < basic_mass_kg_m2 - 1e-8 {
            return Err("Starší ručně zadaná hmotnost je nižší než hmotnost desek a profilů.");
        }
        let class = LOAD_CLASSES
            .iter()
            .copied()
            .find(|class| total_kg_m2 <= class.limit_kg_m2)
            .ok_or("Plošná hmotnost překračuje 50 kg/m².")?;
        Ok(MassEstimate {
            board_mass_kg_m2,
            profile_mass_kg_m2,
            basic_mass_kg_m2,
            total_kg_m2,
            class,
        })
    }
}

#[derive(Clone, Copy, Debug)]
pub struct MassEstimate {
    pub board_mass_kg_m2: f64,
    pub profile_mass_kg_m2: f64,
    pub basic_mass_kg_m2: f64,
    pub total_kg_m2: f64,
    pub class: LoadClass,
}
