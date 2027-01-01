//! Půdorys, průduchy a prostupy komínů v milimetrech.
use architecture::dimensions::faces::PlanPoint;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Clone, Debug)]
pub struct Flue {
    pub center: PlanPoint,
    pub radius_mm: f64,
}
#[derive(Clone, Debug)]
pub struct Chimney {
    pub id: String,
    pub floor_id: String,
    pub outline: [PlanPoint; 4],
    pub flues: Vec<Flue>,
    pub bottom_mm: f64,
    pub top_mm: f64,
}
#[derive(Clone, Debug)]
pub struct Cutout {
    pub chimney_id: String,
    pub outline: [PlanPoint; 4],
}

fn geometry(floor: &schema::Floor, chimney: &schema::Chimney) -> Chimney {
    let x = chimney.a.x.min(chimney.b.x) * 1000.0;
    let y = chimney.a.y.min(chimney.b.y) * 1000.0;
    let x2 = chimney.a.x.max(chimney.b.x) * 1000.0;
    let y2 = chimney.a.y.max(chimney.b.y) * 1000.0;
    let width = x2 - x;
    let height = y2 - y;
    let along_x = width >= height;
    let step = if along_x { width } else { height } / f64::from(chimney.flues);
    let radius_mm = step.min(if along_x { height } else { width }) * 0.32;
    let flues = (0..chimney.flues)
        .map(|index| {
            let along = step * (f64::from(index) + 0.5);
            Flue {
                center: if along_x {
                    PlanPoint(x + along, y + height / 2.0)
                } else {
                    PlanPoint(x + width / 2.0, y + along)
                },
                radius_mm,
            }
        })
        .collect();
    Chimney {
        id: chimney.id.clone(),
        floor_id: floor.id.clone(),
        outline: [
            PlanPoint(x, y),
            PlanPoint(x2, y),
            PlanPoint(x2, y2),
            PlanPoint(x, y2),
        ],
        flues,
        bottom_mm: floor.z * 1000.0,
        top_mm: (floor.z
            + match &chimney.height {
                Field::Value(height) => *height,
                _ => floor.height,
            })
            * 1000.0,
    }
}

pub fn on_floor(project: &WorkingProject, floor_id: &str) -> Result<Vec<Chimney>, String> {
    let floor = project
        .source()
        .floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    Ok(match &floor.chimneys {
        Field::Value(chimneys) => chimneys
            .iter()
            .map(|chimney| geometry(floor, chimney))
            .collect(),
        _ => Vec::new(),
    })
}

/// Otvory v desce pro každý komín, jehož svislý rozsah desku skutečně protíná.
pub fn cutouts(project: &WorkingProject, bottom_mm: f64, top_mm: f64) -> Vec<Cutout> {
    project
        .source()
        .floors
        .iter()
        .flat_map(|floor| match &floor.chimneys {
            Field::Value(chimneys) => chimneys
                .iter()
                .map(|chimney| geometry(floor, chimney))
                .collect::<Vec<_>>(),
            _ => Vec::new(),
        })
        .filter(|chimney| {
            chimney.bottom_mm < top_mm - 0.00001 && chimney.top_mm > bottom_mm + 0.00001
        })
        .map(|chimney| Cutout {
            chimney_id: chimney.id,
            outline: chimney.outline,
        })
        .collect()
}

pub struct Change {
    pub a: PlanPoint,
    pub b: PlanPoint,
    pub flues: u32,
    pub height_mm: Option<f64>,
}
impl Change {
    fn validate(&self) -> Result<(), String> {
        let coordinate =
            |value: f64| value.is_finite() && (-1_000_000.0..=1_000_000.0).contains(&value);
        let width = (self.a.0 - self.b.0).abs();
        let depth = (self.a.1 - self.b.1).abs();
        if ![self.a.0, self.a.1, self.b.0, self.b.1]
            .into_iter()
            .all(coordinate)
            || !(99.999..=20_000.001).contains(&width)
            || !(99.999..=20_000.001).contains(&depth)
            || !(1..=4).contains(&self.flues)
            || self
                .height_mm
                .is_some_and(|height| !height.is_finite() || !(100.0..=50_000.0).contains(&height))
        {
            return Err("Neplatný půdorys, počet průduchů nebo výška komína.".into());
        }
        Ok(())
    }
}
fn point(p: PlanPoint) -> schema::Point {
    schema::Point {
        x: p.0 / 1000.0,
        y: p.1 / 1000.0,
        extra: Default::default(),
    }
}

/// Mutuje jen vybraný komín. Validátor Editoru znovu ověří celý v1 projekt.
pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    id: &str,
    create: bool,
    change: Option<&Change>,
) -> Result<(), String> {
    if create && change.is_none() {
        return Err("Nový komín potřebuje rozměry.".into());
    }
    let floor_index = source
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let existing = match &source.floors[floor_index].chimneys {
        Field::Value(items) => items.iter().position(|item| item.id == id),
        _ => None,
    };
    if create
        && (id.is_empty()
            || existing.is_some()
            || source.floors.iter().any(|floor| match &floor.chimneys {
                Field::Value(items) => items.iter().any(|item| item.id == id),
                _ => false,
            }))
    {
        return Err("ID komína není jedinečné.".into());
    }
    if !create && existing.is_none() {
        return Err("Komín už neexistuje.".into());
    }
    if let Some(change) = change {
        change.validate()?;
        if let Some(index) = existing {
            let Field::Value(items) = &mut source.floors[floor_index].chimneys else {
                unreachable!()
            };
            let item = &mut items[index];
            item.a.x = change.a.0 / 1000.0;
            item.a.y = change.a.1 / 1000.0;
            item.b.x = change.b.0 / 1000.0;
            item.b.y = change.b.1 / 1000.0;
            item.flues = change.flues;
            item.height = change
                .height_mm
                .map_or(Field::Missing, |height| Field::Value(height / 1000.0));
        } else {
            let items = match &mut source.floors[floor_index].chimneys {
                Field::Value(items) => items,
                field => {
                    *field = Field::Value(Vec::new());
                    let Field::Value(items) = field else {
                        unreachable!()
                    };
                    items
                }
            };
            items.push(schema::Chimney {
                id: id.into(),
                a: point(change.a),
                b: point(change.b),
                flues: change.flues,
                height: change
                    .height_mm
                    .map_or(Field::Missing, |height| Field::Value(height / 1000.0)),
                extra: Default::default(),
            });
        }
    } else {
        let Field::Value(items) = &mut source.floors[floor_index].chimneys else {
            unreachable!()
        };
        items.remove(existing.expect("ověřený komín"));
    }
    Ok(())
}
