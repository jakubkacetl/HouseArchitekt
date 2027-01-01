//! Úzká hranice pro přílohy v1. Editor vlastní změnu i historii.

use serialization::v1::{
    decode::WorkingProject,
    schema::{self, Field},
};

pub fn underlay_json(project: &WorkingProject, floor_id: &str) -> Result<String, String> {
    let floor = floor(project.source(), floor_id)?;
    serde_json::to_string(&floor.underlay).map_err(|error| error.to_string())
}

pub fn parse_underlay(json: &str) -> Result<Field<schema::Underlay>, String> {
    if json == "null" {
        return Ok(Field::Missing);
    }
    let value: schema::Underlay = serde_json::from_str(json).map_err(|error| error.to_string())?;
    Ok(Field::Value(value))
}

pub fn set_underlay(
    project: &mut schema::Project,
    floor_id: &str,
    value: Field<schema::Underlay>,
) -> Result<(), String> {
    floor_mut(project, floor_id)?.underlay = value;
    Ok(())
}

pub fn route_record_json(
    project: &WorkingProject,
    floor_id: &str,
    route_id: &str,
) -> Result<String, String> {
    let route = route(floor(project.source(), floor_id)?, route_id)?;
    serde_json::to_string(&route.record).map_err(|error| error.to_string())
}

pub fn parse_record(json: &str) -> Result<Field<schema::RouteRecord>, String> {
    if json == "null" {
        return Ok(Field::Missing);
    }
    let value: schema::RouteRecord =
        serde_json::from_str(json).map_err(|error| error.to_string())?;
    Ok(Field::Value(value))
}

pub fn set_route_record(
    project: &mut schema::Project,
    floor_id: &str,
    route_id: &str,
    value: Field<schema::RouteRecord>,
) -> Result<(), String> {
    let floor = floor_mut(project, floor_id)?;
    let Field::Value(routes) = &mut floor.installations else {
        return Err("Podlaží nemá trasy.".into());
    };
    let route = routes
        .iter_mut()
        .find(|item| item.id == route_id && matches!(item.points, Field::Value(_)))
        .ok_or("Trasa nebyla nalezena.")?;
    route.record = value;
    Ok(())
}

fn floor<'a>(project: &'a schema::Project, id: &str) -> Result<&'a schema::Floor, String> {
    project
        .floors
        .iter()
        .find(|floor| floor.id == id)
        .ok_or("Podlaží nebylo nalezeno.".into())
}

fn floor_mut<'a>(
    project: &'a mut schema::Project,
    id: &str,
) -> Result<&'a mut schema::Floor, String> {
    project
        .floors
        .iter_mut()
        .find(|floor| floor.id == id)
        .ok_or("Podlaží nebylo nalezeno.".into())
}

fn route<'a>(floor: &'a schema::Floor, id: &str) -> Result<&'a schema::Installation, String> {
    let Field::Value(routes) = &floor.installations else {
        return Err("Podlaží nemá trasy.".into());
    };
    routes
        .iter()
        .find(|item| item.id == id && matches!(item.points, Field::Value(_)))
        .ok_or("Trasa nebyla nalezena.".into())
}
