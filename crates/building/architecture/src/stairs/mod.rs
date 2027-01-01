//! Schodiště v1, odvozené rameno a otvor v navazujících deskách.
use crate::dimensions::faces::PlanPoint;
use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

#[derive(Clone, Debug)]
pub struct Flight {
    pub id: String,
    pub from_floor_id: String,
    pub to_floor_id: String,
    pub to_floor_name: String,
    pub a: PlanPoint,
    pub b: PlanPoint,
    pub width_mm: f64,
    pub rises: u32,
    pub rise_mm: f64,
    pub riser_mm: f64,
    pub tread_mm: f64,
    pub angle_degrees: f64,
    pub cutout: [PlanPoint; 4],
}

#[derive(Clone, Debug)]
pub struct Layout {
    pub floor_id: String,
    pub z_mm: f64,
    /// Ramena začínající v tomto podlaží; stejný půdorys vyřízne jeho strop.
    pub outgoing: Vec<Flight>,
    /// Půdorysy příchozích ramen vyříznou základní desku tohoto podlaží.
    pub floor_cutouts: Vec<[PlanPoint; 4]>,
}

pub fn corners(a: PlanPoint, b: PlanPoint, width_mm: f64) -> [PlanPoint; 4] {
    let axis = a.to(b).unit();
    let normal = PlanPoint(-axis.1, axis.0);
    let half = width_mm / 2.0;
    [
        a.step(normal, -half),
        b.step(normal, -half),
        b.step(normal, half),
        a.step(normal, half),
    ]
}

pub fn layout(project: &WorkingProject, floor_id: &str) -> Result<Layout, String> {
    let floors = &project.building().floors;
    let floor = floors
        .iter()
        .find(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let flights: Vec<_> = floors
        .iter()
        .flat_map(|from| match &from.stairs {
            Field::Value(stairs) => stairs
                .iter()
                .map(|stair| {
                    let to = floors
                        .iter()
                        .find(|to| to.id == stair.to_floor_id)
                        .expect("validovaný odkaz schodiště");
                    let a = PlanPoint(stair.a.x.value(), stair.a.y.value());
                    let b = PlanPoint(stair.b.x.value(), stair.b.y.value());
                    let rise = to.z.value() - from.z.value();
                    let tread = a.to(b).len() / f64::from(stair.rises - 1);
                    Flight {
                        id: stair.id.clone(),
                        from_floor_id: from.id.clone(),
                        to_floor_id: to.id.clone(),
                        to_floor_name: project
                            .source()
                            .floors
                            .iter()
                            .find(|item| item.id == to.id)
                            .map_or("", |item| item.name.as_str())
                            .into(),
                        a,
                        b,
                        width_mm: stair.width.value(),
                        rises: stair.rises,
                        rise_mm: rise,
                        riser_mm: rise / f64::from(stair.rises),
                        tread_mm: tread,
                        angle_degrees: (rise / f64::from(stair.rises)).atan2(tread).to_degrees(),
                        cutout: corners(a, b, stair.width.value()),
                    }
                })
                .collect::<Vec<_>>(),
            _ => Vec::new(),
        })
        .collect();
    let floor_cutouts = flights
        .iter()
        .filter(|flight| flight.to_floor_id == floor_id)
        .map(|flight| flight.cutout)
        .collect();
    let outgoing = flights
        .into_iter()
        .filter(|flight| flight.from_floor_id == floor_id)
        .collect();
    Ok(Layout {
        floor_id: floor_id.into(),
        z_mm: floor.z.value(),
        outgoing,
        floor_cutouts,
    })
}

pub struct Change {
    pub a: PlanPoint,
    pub b: PlanPoint,
    pub width_mm: f64,
    pub rises: u32,
}

impl Change {
    pub fn validate(&self) -> Result<(), String> {
        let coordinate = |v: f64| v.is_finite() && (-1_000_000.0..=1_000_000.0).contains(&v);
        if ![self.a.0, self.a.1, self.b.0, self.b.1]
            .into_iter()
            .all(coordinate)
            || self.a.to(self.b).len() < 99.99
            || !self.width_mm.is_finite()
            || !(100.0..=20_000.0).contains(&self.width_mm)
            || !(2..=200).contains(&self.rises)
        {
            return Err("Neplatné souřadnice, délka, šířka nebo počet stupňů schodiště.".into());
        }
        Ok(())
    }
}

fn point(point: PlanPoint) -> schema::Point {
    schema::Point {
        x: point.0 / 1000.0,
        y: point.1 / 1000.0,
        extra: Default::default(),
    }
}

pub fn default_upper(project: &WorkingProject, floor_id: &str) -> Option<(String, f64, u32)> {
    let floors = &project.building().floors;
    let from = floors.iter().find(|floor| floor.id == floor_id)?;
    let upper = floors
        .iter()
        .filter(|floor| floor.z.value() > from.z.value())
        .min_by(|a, b| a.z.value().total_cmp(&b.z.value()))?;
    let rise = upper.z.value() - from.z.value();
    let rises = (rise / 180.0 - 1e-9).ceil().clamp(2.0, 200.0) as u32;
    Some((upper.id.clone(), rise, rises))
}

/// Validace v1 proběhne znovu v náhledu Editoru; již uložená extra pole zůstávají.
pub fn apply(
    source: &mut schema::Project,
    floor_id: &str,
    stair_id: &str,
    create: bool,
    change: Option<&Change>,
) -> Result<(), String> {
    let floor_index = source
        .floors
        .iter()
        .position(|floor| floor.id == floor_id)
        .ok_or("Chybí podlaží.")?;
    let existing = match &source.floors[floor_index].stairs {
        Field::Value(stairs) => stairs.iter().position(|stair| stair.id == stair_id),
        _ => None,
    };
    if let Some(change) = change {
        change.validate()?;
        if create && existing.is_some() {
            return Err("ID schodiště není jedinečné.".into());
        }
        if !create && existing.is_none() {
            return Err("Schodiště už neexistuje.".into());
        }
        if let Some(index) = existing {
            let Field::Value(stairs) = &mut source.floors[floor_index].stairs else {
                unreachable!()
            };
            let stair = &mut stairs[index];
            stair.a.x = change.a.0 / 1000.0;
            stair.a.y = change.a.1 / 1000.0;
            stair.b.x = change.b.0 / 1000.0;
            stair.b.y = change.b.1 / 1000.0;
            stair.width = change.width_mm / 1000.0;
            stair.rises = change.rises;
        } else {
            if stair_id.is_empty()
                || source.floors.iter().any(|floor| match &floor.stairs {
                    Field::Value(stairs) => stairs.iter().any(|stair| stair.id == stair_id),
                    _ => false,
                })
            {
                return Err("ID schodiště není jedinečné.".into());
            }
            let from_z = source.floors[floor_index].z;
            let upper = source
                .floors
                .iter()
                .filter(|floor| floor.z > from_z)
                .min_by(|a, b| a.z.total_cmp(&b.z))
                .ok_or("Nejdřív přidejte vyšší podlaží.")?
                .id
                .clone();
            let stairs = match &mut source.floors[floor_index].stairs {
                Field::Value(stairs) => stairs,
                field => {
                    *field = Field::Value(Vec::new());
                    let Field::Value(stairs) = field else {
                        unreachable!()
                    };
                    stairs
                }
            };
            stairs.push(schema::Stair {
                id: stair_id.into(),
                a: point(change.a),
                b: point(change.b),
                width: change.width_mm / 1000.0,
                rises: change.rises,
                to_floor_id: upper,
                extra: Default::default(),
            });
        }
    } else {
        let Some(index) = existing else {
            return Err("Schodiště už neexistuje.".into());
        };
        let Field::Value(stairs) = &mut source.floors[floor_index].stairs else {
            unreachable!()
        };
        stairs.remove(index);
    }
    Ok(())
}
