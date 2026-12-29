//! Úzký veřejný pohled na uložené v1 rastry a jejich odvozené množství.
use architecture::rooms::Phase;
use drywall::{ceilings, partitions};
use serde::Serialize;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Point {
    pub x_mm: f64,
    pub y_mm: f64,
}
impl From<architecture::dimensions::faces::PlanPoint> for Point {
    fn from(p: architecture::dimensions::faces::PlanPoint) -> Self {
        Self {
            x_mm: p.0,
            y_mm: p.1,
        }
    }
}
#[derive(Serialize)]
pub struct Segment {
    pub a: Point,
    pub b: Point,
}
impl From<ceilings::Segment> for Segment {
    fn from(s: ceilings::Segment) -> Self {
        Self {
            a: s.a.into(),
            b: s.b.into(),
        }
    }
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Stud {
    pub x_mm: f64,
    pub low_mm: f64,
    pub top_mm: f64,
    pub kind: &'static str,
    pub plan: Point,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Rail {
    pub left_mm: f64,
    pub right_mm: f64,
    pub z_mm: f64,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Opening {
    pub left_mm: f64,
    pub right_mm: f64,
    pub low_mm: f64,
    pub top_mm: f64,
    pub plan_a: Point,
    pub plan_b: Point,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Partition<'a> {
    pub wall_id: &'a str,
    pub grid: &'a schema::WallGrid,
    pub a: Point,
    pub b: Point,
    pub length_mm: f64,
    pub height_mm: f64,
    pub studs: Vec<Stud>,
    pub rails: Vec<Rail>,
    pub openings: Vec<Opening>,
    pub cw_length_mm: f64,
    pub ua_length_mm: f64,
    pub uw_length_mm: f64,
    pub error: Option<String>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Mass {
    pub board_kg_m2: f64,
    pub profile_kg_m2: f64,
    pub basic_kg_m2: f64,
    pub total_kg_m2: f64,
    pub class_limit_kg_m2: f64,
    pub main_spacing_mm: f64,
    pub mount_spacing_mm: f64,
    pub hanger_spacing_mm: f64,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Materials {
    pub boards: u32,
    pub cd_stock: u32,
    pub ud_stock: u32,
    pub cd_splices: u32,
    pub ud_fixings: u32,
    pub screws_per_layer: u32,
    pub filler_kg: f64,
    pub joint_tape_mm: f64,
    pub separation_tape_mm: f64,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ceiling<'a> {
    pub id: &'a str,
    pub grid: &'a schema::CeilingGrid,
    pub room_index: Option<usize>,
    pub room_outline: Vec<Point>,
    pub main: Vec<Segment>,
    pub mount: Vec<Segment>,
    pub ud: Vec<Segment>,
    pub cut_edges: Vec<Segment>,
    pub hangers: Vec<Point>,
    pub connectors: u32,
    pub isolated_runs: u32,
    pub area_m2: f64,
    pub main_length_mm: f64,
    pub mount_length_mm: f64,
    pub perimeter_mm: f64,
    pub complex: bool,
    pub mass: Option<Mass>,
    pub materials: Option<Materials>,
    pub error: Option<String>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Scene<'a> {
    pub floor_id: &'a str,
    pub before: bool,
    pub partitions: Vec<Partition<'a>>,
    pub ceilings: Vec<Ceiling<'a>>,
}

pub fn scene<'a>(
    project: &'a WorkingProject,
    floor_id: &'a str,
    phase: Phase,
) -> Result<Scene<'a>, String> {
    let source_floor = project
        .source()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let mut partitions = Vec::new();
    for wall in &source_floor.walls {
        let Field::Value(grid) = &wall.sdk_grid else {
            continue;
        };
        if !phase.includes(&wall.phase) {
            continue;
        }
        let wall_a =
            architecture::dimensions::faces::PlanPoint(wall.a.x * 1000.0, wall.a.y * 1000.0);
        let wall_b =
            architecture::dimensions::faces::PlanPoint(wall.b.x * 1000.0, wall.b.y * 1000.0);
        let mut item = Partition {
            wall_id: &wall.id,
            grid,
            a: wall_a.into(),
            b: wall_b.into(),
            length_mm: 0.0,
            height_mm: 0.0,
            studs: Vec::new(),
            rails: Vec::new(),
            openings: Vec::new(),
            cw_length_mm: 0.0,
            ua_length_mm: 0.0,
            uw_length_mm: 0.0,
            error: None,
        };
        match partitions::layout(project, floor_id, &wall.id, phase) {
            Ok(layout) => {
                let axis = wall_a.to(wall_b).unit();
                item.length_mm = layout.length_mm;
                item.height_mm = layout.height_mm;
                item.studs = layout
                    .studs
                    .into_iter()
                    .map(|s| Stud {
                        x_mm: s.x_mm,
                        low_mm: s.low_mm,
                        top_mm: s.top_mm,
                        kind: match s.kind {
                            partitions::StudKind::Cw => "cw",
                            partitions::StudKind::Ua => "ua",
                        },
                        plan: wall_a.step(axis, s.x_mm).into(),
                    })
                    .collect();
                item.rails = layout
                    .rails
                    .into_iter()
                    .map(|r| Rail {
                        left_mm: r.left_mm,
                        right_mm: r.right_mm,
                        z_mm: r.z_mm,
                    })
                    .collect();
                item.openings = layout
                    .openings
                    .into_iter()
                    .map(|o| Opening {
                        left_mm: o.left_mm,
                        right_mm: o.right_mm,
                        low_mm: o.low_mm,
                        top_mm: o.top_mm,
                        plan_a: wall_a.step(axis, o.left_mm).into(),
                        plan_b: wall_a.step(axis, o.right_mm).into(),
                    })
                    .collect();
                item.cw_length_mm = layout.cw_length_mm;
                item.ua_length_mm = layout.ua_length_mm;
                item.uw_length_mm = layout.uw_length_mm;
            }
            Err(error) => item.error = Some(error),
        }
        partitions.push(item);
    }
    let mut ceilings = Vec::new();
    let room_outlines = project
        .building()
        .floors
        .iter()
        .find(|f| f.id == floor_id)
        .map(|floor| architecture::rooms::derive(project, floor, Phase::After))
        .unwrap_or_default();
    if phase == Phase::After {
        if let Field::Value(grids) = &source_floor.ceiling_grids {
            for grid in grids {
                let anchor = architecture::dimensions::faces::PlanPoint(
                    grid.room_anchor.x * 1000.0,
                    grid.room_anchor.y * 1000.0,
                );
                let mut item = Ceiling {
                    id: &grid.id,
                    grid,
                    room_index: room_outlines
                        .iter()
                        .position(|room| architecture::rooms::inside(anchor, &room.outline)),
                    room_outline: Vec::new(),
                    main: Vec::new(),
                    mount: Vec::new(),
                    ud: Vec::new(),
                    cut_edges: Vec::new(),
                    hangers: Vec::new(),
                    connectors: 0,
                    isolated_runs: 0,
                    area_m2: 0.0,
                    main_length_mm: 0.0,
                    mount_length_mm: 0.0,
                    perimeter_mm: 0.0,
                    complex: false,
                    mass: None,
                    materials: None,
                    error: None,
                };
                match ceilings::derive(project, floor_id, grid) {
                    Ok(layout) => {
                        item.room_outline =
                            layout.room_outline.into_iter().map(Into::into).collect();
                        item.main = layout.main.into_iter().map(Into::into).collect();
                        item.mount = layout.mount.into_iter().map(Into::into).collect();
                        item.ud = layout.ud.into_iter().map(Into::into).collect();
                        item.cut_edges = layout.cut_edges.into_iter().map(Into::into).collect();
                        item.hangers = layout.hangers.into_iter().map(Into::into).collect();
                        item.connectors = layout.connectors;
                        item.isolated_runs = layout.isolated_runs;
                        item.area_m2 = layout.area_m2;
                        item.main_length_mm = layout.main_length_mm;
                        item.mount_length_mm = layout.mount_length_mm;
                        item.perimeter_mm = layout.perimeter_mm;
                        item.complex = layout.complex;
                        item.mass = layout.mass.map(|m| Mass {
                            board_kg_m2: m.board_mass_kg_m2,
                            profile_kg_m2: m.profile_mass_kg_m2,
                            basic_kg_m2: m.basic_mass_kg_m2,
                            total_kg_m2: m.total_kg_m2,
                            class_limit_kg_m2: m.class.limit_kg_m2,
                            main_spacing_mm: m.class.main_spacing_mm,
                            mount_spacing_mm: ceilings::MOUNT_SPACING_MM,
                            hanger_spacing_mm: m.class.hanger_spacing_mm,
                        });
                        item.materials = layout.materials.map(|m| Materials {
                            boards: m.board_count,
                            cd_stock: m.cd_stock_count,
                            ud_stock: m.ud_stock_count,
                            cd_splices: m.cd_splices,
                            ud_fixings: m.ud_fixings,
                            screws_per_layer: m.screws_per_layer,
                            filler_kg: m.filler_kg,
                            joint_tape_mm: m.joint_tape_mm,
                            separation_tape_mm: m.separation_tape_mm,
                        });
                    }
                    Err(error) => item.error = Some(error),
                }
                ceilings.push(item);
            }
        }
    }
    Ok(Scene {
        floor_id,
        before: phase == Phase::Before,
        partitions,
        ceilings,
    })
}
