//! Typy z původních `electricalGroups` a rozměry z `installation-model.js`.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Shape {
    Device,
    Route,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Group {
    Power,
    Lighting,
    Data,
    Controls,
}

/// Volby formuláře používají stejný typový kontrakt jako doménová validace.
pub const DEVICE_KINDS: &[&str] = &[
    "panel",
    "junction",
    "socket",
    "socketGroup",
    "socketUsb",
    "socketThreePhase",
    "wallbox",
    "meterCabinet",
    "hds",
    "switch",
    "switchSeries",
    "switchTwoWay",
    "switchCross",
    "switchTwoWayDouble",
    "pushButton",
    "dimmer",
    "blindSwitch",
    "light",
    "data",
    "dataDouble",
    "tv",
    "wifi",
    "camera",
    "intercom",
    "motion",
    "smoke",
    "thermostat",
    "smartPanel",
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Type {
    pub kind: &'static str,
    pub shape: Shape,
    pub group: Group,
    pub wall_mounted: bool,
    pub fence_mountable: bool,
    pub width_m: f64,
    pub depth_m: f64,
    pub height_m: f64,
}

fn device(
    kind: &'static str,
    group: Group,
    wall_mounted: bool,
    fence_mountable: bool,
    size: (f64, f64, f64),
) -> Type {
    Type {
        kind,
        shape: Shape::Device,
        group,
        wall_mounted,
        fence_mountable,
        width_m: size.0,
        depth_m: size.1,
        height_m: size.2,
    }
}

fn route(kind: &'static str, group: Group) -> Type {
    Type {
        kind,
        shape: Shape::Route,
        group,
        wall_mounted: false,
        fence_mountable: false,
        width_m: 0.0,
        depth_m: 0.0,
        height_m: 0.0,
    }
}

pub fn kind(name: &str) -> Option<Type> {
    use Group::*;
    let small = (0.086, 0.045, 0.086);
    Some(match name {
        "cable" => route("cable", Power),
        "panel" => device("panel", Power, false, false, (0.36, 0.12, 0.48)),
        "junction" => device("junction", Power, false, false, (0.086, 0.055, 0.086)),
        "socket" => device("socket", Power, true, false, small),
        "socketGroup" => device("socketGroup", Power, true, false, small),
        "socketUsb" => device("socketUsb", Power, true, false, small),
        "socketThreePhase" => device("socketThreePhase", Power, true, false, small),
        "wallbox" => device("wallbox", Power, false, false, (0.25, 0.15, 0.4)),
        "meterCabinet" => device("meterCabinet", Power, false, true, (0.55, 0.20, 0.65)),
        "hds" => device("hds", Power, false, true, (0.38, 0.19, 0.36)),
        "switch" => device("switch", Lighting, true, false, small),
        "switchSeries" => device("switchSeries", Lighting, true, false, small),
        "switchTwoWay" => device("switchTwoWay", Lighting, true, false, small),
        "switchCross" => device("switchCross", Lighting, true, false, small),
        "switchTwoWayDouble" => device("switchTwoWayDouble", Lighting, true, false, small),
        "pushButton" => device("pushButton", Lighting, true, false, small),
        "dimmer" => device("dimmer", Lighting, true, false, small),
        "blindSwitch" => device("blindSwitch", Lighting, true, false, small),
        "light" => device("light", Lighting, false, false, (0.24, 0.24, 0.08)),
        "ledStrip" => route("ledStrip", Lighting),
        "dataCable" => route("dataCable", Data),
        "data" => device("data", Data, true, false, small),
        "dataDouble" => device("dataDouble", Data, true, false, small),
        "tv" => device("tv", Data, true, false, small),
        "wifi" => device("wifi", Data, false, false, small),
        "camera" => device("camera", Data, false, false, small),
        "intercom" => device("intercom", Data, true, false, small),
        "motion" => device("motion", Controls, false, false, small),
        "smoke" => device("smoke", Controls, false, false, small),
        "thermostat" => device("thermostat", Controls, true, false, small),
        "smartPanel" => device("smartPanel", Controls, true, false, small),
        _ => return None,
    })
}
