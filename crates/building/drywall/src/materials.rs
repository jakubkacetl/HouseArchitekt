//! Desky a orientační plošné zatížení D112 podle původního `ceiling-design.js`.

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum BoardKind {
    White,
    Red,
    Blue,
}

#[derive(Clone, Copy, Debug)]
pub struct BoardSpec {
    pub id: &'static str,
    pub name: &'static str,
    pub mass_kg_m2: f64,
}

pub const BOARD_WIDTH_MM: f64 = 1250.0;
pub const BOARD_LENGTH_MM: f64 = 2000.0;
pub const BOARD_THICKNESS_MM: f64 = 12.5;
pub const ACCESSORY_ALLOWANCE_KG_M2: f64 = 1.0;
pub const LOAD_LIMIT_KG_M2: f64 = 50.0;

impl BoardKind {
    pub fn parse(value: &str) -> Option<Self> {
        match value {
            "white" => Some(Self::White),
            "red" => Some(Self::Red),
            "blue" => Some(Self::Blue),
            _ => None,
        }
    }
    pub fn spec(self) -> BoardSpec {
        match self {
            Self::White => BoardSpec {
                id: "white",
                name: "WHITE",
                mass_kg_m2: 8.5,
            },
            Self::Red => BoardSpec {
                id: "red",
                name: "RED PIANO",
                mass_kg_m2: 10.1,
            },
            Self::Blue => BoardSpec {
                id: "blue",
                name: "BLUE AKUSTIK",
                mass_kg_m2: 12.1,
            },
        }
    }
}

pub fn board_mass_kg_m2(board: BoardKind, layers: u32) -> f64 {
    board.spec().mass_kg_m2 * f64::from(layers)
}

pub fn board_count(area_m2: f64, layers: u32, reserve_percent: u32) -> u32 {
    let board_area = BOARD_WIDTH_MM * BOARD_LENGTH_MM / 1_000_000.0;
    ((area_m2 * (1.0 + f64::from(reserve_percent) / 100.0) / board_area - 1e-9).ceil() as u32)
        * layers
}
