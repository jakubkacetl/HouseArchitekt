#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

if [[ "$(wasm-bindgen --version)" != "wasm-bindgen 0.2.100" ]]; then
    printf '%s\n' 'Vyžaduje se wasm-bindgen-cli 0.2.100 (postup je v tools/README.md).' >&2
    exit 1
fi

build_dir="$(mktemp -d)"
trap 'rm -rf -- "$build_dir"' EXIT

cargo build --locked --release --package browser --target wasm32-unknown-unknown \
    --target-dir "$build_dir/target"
wasm-bindgen --target web --no-typescript --out-dir "$build_dir/wasm" \
    "$build_dir/target/wasm32-unknown-unknown/release/browser.wasm"

mkdir -p dist/rust/{wasm,pilot,storage,ui/projects,ui/openings,ui/walls,ui/dimensions,ui/levels,ui/rooms,ui/stairs,ui/structure,ui/lintels,ui/exterior,ui/routes,ui/reports,ui/network_overview,downloads/csv,ui/drywall,ui/layers,ui/electrical,ui/plumbing,ui/gas,ui/heating/radiators,ui/heating/underfloor,ui/underlay,ui/route_records,ui/printing/section,ui/printing/export,ui/printing/tiling}
mkdir -p dist/rust/webgl/building
mkdir -p dist/rust/webgl/networks
mkdir -p dist/rust/{camera,canvas,fallback}
mkdir -p dist/rust/vendor
cp -a -- dist/vendor/pdf dist/rust/vendor/
cp -- web/index.html web/bootstrap.js dist/rust/
cp -- crates/browser/src/webgl/building/building.js crates/browser/src/webgl/building/building.css dist/rust/webgl/building/
cp -- crates/browser/src/webgl/networks/networks.js dist/rust/webgl/networks/
cp -- crates/browser/src/camera/camera.js dist/rust/camera/
cp -- crates/browser/src/canvas/canvas.js dist/rust/canvas/
cp -- crates/browser/src/fallback/fallback.js dist/rust/fallback/
cp -- web/pilot/lintels.js web/pilot/lintels.css dist/rust/pilot/
cp -- crates/browser/src/storage/indexed_db/variants.js dist/rust/storage/
cp -- crates/browser/src/storage/recovery/variants.js dist/rust/storage/recovery.js
cp -- crates/browser/src/storage/projects/drafts.js dist/rust/storage/
cp -- web/ui/projects/projects.js web/ui/projects/projects.css dist/rust/ui/projects/
cp -- web/ui/printing/section/section.js web/ui/printing/section/section.css dist/rust/ui/printing/section/
cp -- web/ui/printing/export/export.js web/ui/printing/export/export.css dist/rust/ui/printing/export/
cp -- web/ui/printing/tiling/tiling.js dist/rust/ui/printing/tiling/
cp -- web/ui/dimensions/plan.js web/ui/dimensions/tool.js dist/rust/ui/dimensions/
cp -- web/ui/levels/levels.js web/ui/levels/levels.css dist/rust/ui/levels/
cp -- web/ui/rooms/rooms.js web/ui/rooms/rooms.css dist/rust/ui/rooms/
cp -- web/ui/stairs/stairs.js web/ui/stairs/stairs.css dist/rust/ui/stairs/
cp -- web/ui/structure/structure.js web/ui/structure/structure.css dist/rust/ui/structure/
cp -- web/ui/lintels/coupling.js web/ui/lintels/coupling.css dist/rust/ui/lintels/
cp -- web/ui/exterior/exterior.js web/ui/exterior/plan.js web/ui/exterior/exterior.css dist/rust/ui/exterior/
cp -- web/ui/routes/routes.js web/ui/routes/routes.css dist/rust/ui/routes/
cp -- web/ui/reports/material.js web/ui/reports/material.css dist/rust/ui/reports/
cp -- web/ui/network_overview/network_overview.js web/ui/network_overview/network_overview.css dist/rust/ui/network_overview/
cp -- crates/browser/src/downloads/csv/download.js dist/rust/downloads/csv/
cp -- web/ui/drywall/drywall.js web/ui/drywall/plan.js web/ui/drywall/drywall.css dist/rust/ui/drywall/
cp -- web/ui/layers/layers.js web/ui/layers/layers.css dist/rust/ui/layers/
cp -- web/ui/electrical/electrical.js web/ui/electrical/electrical.css web/ui/electrical/plan.js dist/rust/ui/electrical/
cp -- web/ui/plumbing/plumbing.js web/ui/plumbing/plumbing.css dist/rust/ui/plumbing/
cp -- web/ui/gas/gas.js web/ui/gas/gas.css web/ui/gas/plan.js dist/rust/ui/gas/
cp -- web/ui/heating/radiators/radiators.js web/ui/heating/radiators/radiators.css web/ui/heating/radiators/plan.js dist/rust/ui/heating/radiators/
cp -- web/ui/heating/underfloor/plan.js dist/rust/ui/heating/underfloor/
cp -- web/ui/underlay/underlay.js web/ui/underlay/import.js web/ui/underlay/underlay.css dist/rust/ui/underlay/
cp -- web/ui/route_records/route_records.js dist/rust/ui/route_records/
cp -- web/ui/plan.js dist/rust/ui/
cp -- web/ui/walls/walls.js web/ui/walls/plan.js web/ui/walls/walls.css dist/rust/ui/walls/
cp -- web/ui/openings/openings.js web/ui/openings/openings.css dist/rust/ui/openings/
cp -- web/ui/openings/plan.js dist/rust/ui/openings/
cp -- web/ui/openings/local.js dist/rust/ui/openings/
cp -- "$build_dir/wasm/browser.js" "$build_dir/wasm/browser_bg.wasm" dist/rust/wasm/
