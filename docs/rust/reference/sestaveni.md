# T36b-A · příprava čistého sestavení

Původní příprava vyšla z revize `6ec855b5021ad5fc434d3718dfe367244ddbb925`. T36a má uložený build commit `3baf5d809ebd9b6c55baea43512c7f3e7651dc55` a WASM SHA-256 `77860ed30104b16c79fc19d3a83641de01409e5bc5326208f305def1a5ba290b` podle [protokolu](../protokoly/T36a.md). T36b má technicky doložený clean build a uložený balíček popsaný níže; UI a funkční ověření neproběhlo.

## T36b · původní čisté sestavení (archiv)

Zdrojový commit `7b324a6633cefbefc68b1380f96a6ad1adc3718d` byl před sestavením potvrzen na vzdálené větvi a v nové čisté cloudové kopii. Je to existující samostatná revize zdrojů a dokumentace; nevznikl prázdný označovací commit. Podle připraveného postupu byl v této kopii odstraněn pouze `dist/rust/` a jednou spuštěn `./tools/build-rust.sh`.

| Údaj | Zjištěný výsledek |
| --- | --- |
| Rust | `rustc 1.85.1 (4eb161250 2025-03-15)` |
| Cargo | `cargo 1.85.1 (d73d2caf9 2024-12-31)` |
| Cíl | `wasm32-unknown-unknown` instalován přes oficiální rustup |
| wasm-bindgen-cli | `wasm-bindgen 0.2.100` |
| Clean build | `./tools/build-rust.sh` dokončen bez chyby; Cargo `release` sestavil `browser` |
| Commit výstupu | `70721fa1fd571046e90c3c914034fdc1400da8dd` |
| WASM SHA-256 | `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034` (`dist/rust/wasm/browser_bg.wasm`) |

Po buildu se proti zdrojovému commitu změnil jen `dist/rust/wasm/browser_bg.wasm` (3 471 813 → 3 471 941 B); tento soubor byl uložen samostatným commitem výstupu. Odlišný otisk WASM oproti T36a není důkazem funkční změny ani její absence.

## Původní neměnný balíček a obnova

Balíčkem byl přesný Git obsah `dist/rust/` v build commitu `70721fa1fd571046e90c3c914034fdc1400da8dd`. Jeho původní soupis 271 souborů včetně 198 souborů `vendor/pdf/` lze načíst z dokumentačního commitu `63604d62ca17e151311606d28c19bfad2feb6dff` příkazem `git show 63604d62:docs/rust/reference/t36b-files.sha256`; SHA-256 tohoto starého soupisu je `9715c00226e33b645ad7e53a07abc796ef400355677147364b8a897950a34ba2`. Současná cesta `t36b-files.sha256` již obsahuje nový soupis. Git strom původního `dist/rust` má SHA `3ff653b51efdf6662770f17dc885f96050eb1b3d`.

Kanoničnost archivu určuje příkaz s **commit SHA**, formátem tar a cestou `dist/rust`; archiv není duplikován v Gitu. Výsledný proud má 8 929 280 B a SHA-256 **`ed0af5072bee780117990b50385307cb70d59116451d8881d7357db22d7918d6`**. Z kořene čisté Git kopie jej obnovíš přesně takto:

```sh
git archive --format=tar 70721fa1fd571046e90c3c914034fdc1400da8dd dist/rust | tar -xf -
git show 63604d62:docs/rust/reference/t36b-files.sha256 | sha256sum --status -c /dev/stdin
```

Pro ověření tar otisku bez uložení velké kopie: `git archive --format=tar 70721fa1fd571046e90c3c914034fdc1400da8dd dist/rust | sha256sum`. Starý soupis načti z commitu `63604d62`. Při extrakci do samostatného prázdného adresáře zadej `tar -xf - -C CIL`; pak ověř soupis z kořene `CIL`.

Technická obnova byla skutečně provedena: nový vzdálený Git klon se čistě přepnul na `70721fa1fd571046e90c3c914034fdc1400da8dd`; tar otisk byl znovu `ed0af507…d6` a `sha256sum --status -c` uspěl pro všech 271 souborů. Samostatné rozbalení archivu dalo rovněž 271 shodných souborů. Jde o dostupnost a bajtovou shodu artefaktu, nikoli o spuštění `/rust/`, funkční shodu, tisk či review.

## Nový kandidát po opravě K5

Zdrojový commit je `abad577975e1763362c940b198976d76fe83df44`; samostatný commit balíčku je `e28b8c8d44d1db11c1276a8a62c02a04918a2895`. Porovnání původního build commitu `70721fa1fd571046e90c3c914034fdc1400da8dd` se zdrojem ukazuje v aplikaci pouze změny `crates/browser/src/storage/indexed_db/variants.js` a `web/ui/projects/projects.js`. `Cargo.lock`, Rust, `tools/build-rust.sh`, PDF.js i ostatní kopírované vstupy se nezměnily. V této cloudové relaci nejsou příkazy `rustc`, `cargo` a `wasm-bindgen` dostupné. Binární Rust součásti se proto znovu nepřekládaly: čistý adresář balíčku vznikl reprodukovatelně z přesného verzovaného starého výstupu a dvou opravených JS zdrojů. Tento postup je platný jen pro uvedený rozdíl vstupů; při změně Rustu nebo build skriptu je nutné běžné čisté release sestavení.

```sh
git checkout --detach abad577975e1763362c940b198976d76fe83df44
test -z "$(git status --porcelain)"
git diff --name-only 70721fa1fd571046e90c3c914034fdc1400da8dd HEAD -- crates web tools Cargo.toml Cargo.lock rust-toolchain.toml dist
# Výstup musí obsahovat jen uvedené dva JS zdroje.
rm -rf -- dist/rust
git archive --format=tar 70721fa1fd571046e90c3c914034fdc1400da8dd dist/rust | tar -xf -
cp -- crates/browser/src/storage/indexed_db/variants.js dist/rust/storage/variants.js
cp -- web/ui/projects/projects.js dist/rust/ui/projects/projects.js
git diff --name-only -- dist/rust
# Výstup musí obsahovat jen tyto dva soubory v dist/rust.
```

Před regenerací byl strom `dist/rust` shodný se starým build commitem (`3ff653b51efdf6662770f17dc885f96050eb1b3d`). Po regeneraci se změnily přesně dva uvedené JS soubory; ostatních 269 souborů včetně WASM a 198 PDF.js souborů zůstalo bajtově shodných. Rust 1.85.1 a wasm-bindgen-cli 0.2.100 jsou verze doložené u původního binárního buildu, nikoli nově spuštěné nástroje. Nový strom `dist/rust` má Git SHA `2300cd1880aa2eed55091a14bf8afa3d70a59fba`; WASM SHA-256 zůstává `22061e757c9ec65d0018e7f5d601e55bd0683266c5a9d9e34eef3fe803506034`.

[Úplný nový soupis SHA-256](t36b-files.sha256) má 271 řádků a vlastní SHA-256 `119ca295bbbc2cd853a6acc0bc167f057afb30ce8c7b2635913fa20271b55992`. Kanonický `git archive --format=tar e28b8c8d44d1db11c1276a8a62c02a04918a2895 dist/rust` má **8 929 280 B** a SHA-256 **`fb09c07240986c23394700345fb0dbe89b71375d4f046a1df615b7928791ce9b`**. Archiv lze z commitu znovu vytvořit, není duplikován v Gitu. V nové vzdálené čisté kopii na build commitu se shodoval Git strom, tar SHA i všech 271 souborů podle soupisu. Samostatně rozbalený archiv v prázdném adresáři měl opět všech 271 shodných souborů.

```sh
git archive --format=tar e28b8c8d44d1db11c1276a8a62c02a04918a2895 dist/rust | sha256sum
sha256sum --status -c docs/rust/reference/t36b-files.sha256
mkdir -p ROZBALENO
git archive --format=tar e28b8c8d44d1db11c1276a8a62c02a04918a2895 dist/rust | tar -xf - -C ROZBALENO
(cd ROZBALENO && sha256sum --status -c ../docs/rust/reference/t36b-files.sha256)
```

V čisté kopii použij soupis z následujícího dokumentačního commitu; build commit jej ještě neobsahuje. Spuštění `/rust/` a návrat na původní JS `/` jsou popsány níže. Jejich skutečné chování, K1–K13 a nezávislá review jsou na novém kandidátu **UNVERIFIED**.

## Obnovený kandidát po zdrojové opravě K12

Zdrojová oprava `7d0165dc10afe3b2b5d66d856b54c7f57db407dd` mění Rustové dělení listu a zobrazení chyby v JS. Základ čistého checkoutu a vzdálený HEAD před sestavením byly `14d27ae717c6adecd971ec0b2014b763db1d46e9`. Před jediným spuštěním `./tools/build-rust.sh` byl odstraněn pouze `dist/rust/`. Oficiální rustup poskytl `rustc 1.85.1 (4eb161250 2025-03-15)`, `cargo 1.85.1`, cíl `wasm32-unknown-unknown`; projektovým příkazem `cargo install --locked wasm-bindgen-cli --version 0.2.100` vznikl `wasm-bindgen 0.2.100`. Čistý release build prošel. Proti základu se ve výstupu změnily pouze `dist/rust/wasm/browser_bg.wasm` a `dist/rust/ui/printing/export/export.js`; ostatní soubory včetně PDF.js zůstaly bajtově shodné. Technická shoda neprokazuje funkčnost opravy K12.

Samostatný build commit je `ca8522fa975387ad79ac2f3c1605176d2715546a`; strom `dist/rust` má Git SHA `21a4cc6e61d336d3233507b7b12b9dc9d1f9440c`. WASM `dist/rust/wasm/browser_bg.wasm` má SHA-256 `ddd8aab58fa68f9674d25aa40d67b3348998a543f97e986909bc4ef5ca3be75d`. [Soupis](t36b-files.sha256) zahrnuje **271 skutečných souborů**, z toho **198 v `vendor/pdf/`**; SHA-256 soupisu je `57e31436740c0ee867e4786fb47f714235747c75eb3241fc90470ba427d52012`. Soupis je uložen v samostatném dokumentačním commitu `816637a9ef002b8a9556341739e1da91f8eb6023`; načti jej z tohoto commitu, nikoli z build commitu.

Kanonický archiv vytvoří `git archive --format=tar ca8522fa975387ad79ac2f3c1605176d2715546a dist/rust`. Má **8 929 280 B**, SHA-256 **`f16f6783d4afedd63630e0cfa70ebce5f772dfba0fae54ca0bbdb3577e3f83b6`** a není duplikován v Gitu. Ověření ze samostatného čistého klonu po dokončení dokumentačního commitu:

```sh
git checkout --detach ca8522fa975387ad79ac2f3c1605176d2715546a
test -z "$(git status --porcelain)"
git rev-parse HEAD:dist/rust
git archive --format=tar HEAD dist/rust | sha256sum
git show 816637a9ef002b8a9556341739e1da91f8eb6023:docs/rust/reference/t36b-files.sha256 | sha256sum
git show 816637a9ef002b8a9556341739e1da91f8eb6023:docs/rust/reference/t36b-files.sha256 | sha256sum --status -c /dev/stdin
mkdir -p ROZBALENO
git archive --format=tar HEAD dist/rust | tar -xf - -C ROZBALENO
(cd ROZBALENO && git -C .. show 816637a9ef002b8a9556341739e1da91f8eb6023:docs/rust/reference/t36b-files.sha256 | sha256sum --status -c /dev/stdin)
```

Spuštění `/rust/` a návrat na původní `/` jsou popsány v [nástrojovém návodu](../../../tools/README.md). K1–K13 a odložené scénáře na tomto kandidátu zůstávají **UNVERIFIED**; K12 FAIL starého buildu je zachován v protokolu.

## Inventura čtrnácti původních skriptů

`dist/index.html` načítá následujících 14 klasických skriptů. Tabulka ukazuje existující zdrojové oblasti Rustu, které odpovídají jejich hlavním odpovědnostem; nejde o tvrzení, že všechny větve chování skriptu mají shodu. Podrobnější plán je v [mapě modulů](../MODULY.md).

| Skript | Existující zdrojové oblasti přepisu |
| --- | --- |
| `installations.js` | `crates/systems/{routes,electrical,plumbing,gas,heating}/src/`, `crates/browser/src/tools/{routes,electrical,plumbing,gas,heating}/` |
| `installation-model.js` | `crates/systems/routes/src/`, `crates/output/views/src/scene/networks/` |
| `architecture.js` | `crates/building/architecture/src/{walls,openings,rooms,stairs,levels}/`, `crates/building/structure/src/chimneys/` |
| `print.js` | `crates/output/printing/src/{sheets,tiling,pdf}/`, `crates/browser/src/printing/export/` |
| `print-section.js` | `crates/output/views/src/section/`, `crates/output/printing/src/section/` |
| `planning.js` | `crates/output/views/src/layers/`, `crates/building/architecture/src/rooms/`, `crates/systems/heating/src/underfloor/loops/rooms/` |
| `project-tools.js` | `crates/project/serialization/src/v1/`, `crates/browser/src/storage/{projects,indexed_db,recovery}/`, `crates/browser/src/assets/` |
| `network-review.js` | `crates/output/reports/src/{networks,quantities,csv}/`, `crates/browser/src/downloads/csv/` |
| `fences.js` | `crates/building/exterior/src/fences/`, `crates/browser/src/tools/exterior/` |
| `outdoor.js` | `crates/building/exterior/src/surfaces/`, `crates/output/views/src/exterior/` |
| `structure.js` | `crates/building/lintels/src/`, `crates/building/structure/src/{beams,chimneys}/` |
| `building-options.js` | `crates/building/architecture/src/openings/`, `crates/building/drywall/src/{partitions,ceilings}/` |
| `ceiling-design.js` | `crates/building/drywall/src/ceilings/`, `crates/output/views/src/drywall/` |
| `app.js` | `crates/project/{editor,serialization}/src/`, `crates/browser/src/`, `crates/output/views/src/` |

Základní tabulka je ověřena existencí uvedených zdrojových adresářů, pořadím v `dist/index.html` a vstupy `web/index.html` / `web/bootstrap.js`; všech 14 řádků má níže dílčí funkční inventuru. Přepis má stále podpůrný JavaScript v `web/ui/`, úložišti, vykreslovači a PDF exportu. Tabulka neprokazuje funkční úplnost, obousměrný v1 přenos ani nezávislost na původním `dist/*.js` za běhu; to vyžaduje pozdější doložení.

### Funkční vazby: prvních sedm skriptů (dílčí checkpoint)

Následující vazby jsou vyčtené z definic v původních skriptech a ze zdrojových vstupů přepisu na revizi `607f0fc1329c07dfba0df8bf3a6f60252fac0a97`. Uvedená mezera znamená **nepotvrzenou shodu**, nikoli prokázanou chybu. Ostatních sedm skriptů čeká na stejně podrobnou inventuru.

| Původní funkční oblast | Rust a webový vstup | Karty a otevřená mezera |
| --- | --- | --- |
| `installations.js`: editace bodů a úseků trasy (`editedRoutePoints`, `finishInstallationRoute`), volba profese, prvků a okruhů | `crates/browser/src/tools/routes/mod.rs` (`operation`, `snapshot_json`), `crates/systems/routes/src/edit/`, profesní `crates/browser/src/tools/{electrical,plumbing,gas,heating}/`, `web/ui/routes/routes.js` (`startRoutes`) a profesní `web/ui/` | [T22](../bloky/T22.yaml), [T24](../bloky/T24.yaml), [T25](../bloky/T25.yaml), [T26](../bloky/T26.yaml), [T27b](../bloky/T27b.yaml). **Nezjištěno:** úplné přiřazení formulářových větví, gest a fází původního skriptu. |
| `installation-model.js`: prostorová cesta, prostup a síťová tělesa (`installationRoutePath`, `linkedRoutePath`, `installationMesh`) | `crates/systems/routes/src/path.rs` (`route_path`, `floor_link`), `crates/systems/routes/src/links/mod.rs` (`resolve`), `crates/output/views/src/scene/networks/mod.rs` (`scene`), `crates/browser/src/webgl/networks/` a `crates/browser/src/webgl/building/building.js` | [T23](../bloky/T23.yaml), [T31b](../bloky/T31b.yaml), [T34](../bloky/T34.yaml). **Nezjištěno:** úplná shoda tvarů a vykreslení každé profese i náhradního pohledu. |
| `architecture.js`: změna otvoru, dělení zdi, schody, komín a popisek místnosti (`resizeOpening`, `splitWall`, `stairHandleDrag`, `chimneyMesh`, `addRoomLabel`) | `crates/building/architecture/src/{openings,walls,stairs,rooms}/`, `crates/building/structure/src/chimneys/`, `crates/browser/src/tools/{openings,walls,stairs,structure,rooms}/`, `web/ui/{openings,walls,stairs,structure,rooms}/` | [T11](../bloky/T11.yaml), [T14](../bloky/T14.yaml), [T17](../bloky/T17.yaml), [T18](../bloky/T18.yaml). **Nezjištěno:** parita všech úchytů, variant otvorů a kreslicích detailů. |
| `print.js`: sestava listů, měřítko, legenda, dělení a PDF (`makePrintSheet`, `completeDrawingSheets`, `printablePages`, `createPdfWriter`) | `crates/output/printing/src/{sheets,tiling,pdf}/`, `crates/browser/src/printing/{export,tiling}/`, `VariantProject::pdf_pages`/`pdf_tiled_sheet` v `crates/browser/src/storage/projects/mod.rs`, `web/ui/printing/{export,tiling}/` | [T32](../bloky/T32.yaml), [T35](../bloky/T35.yaml), [T36a](../bloky/T36a.yaml). **Nezjištěno:** shoda všech listů, popisků, měřítka a fyzického tisku; původní i nový PDF writer jsou odlišné implementace. |
| `print-section.js`: osa řezu, náhled, geometrie a samostatný list (`paperSectionLine`, `collectSection`, `makeSectionSheet`) | `crates/output/views/src/section/mod.rs` (`derive`), `crates/output/printing/src/section/mod.rs` (`assemble`), `crates/browser/src/printing/section/mod.rs` (`scene_json`), `web/ui/printing/section/section.js` (`startSection`) | [T33](../bloky/T33.yaml), [T35](../bloky/T35.yaml). **Nezjištěno:** úplná shoda řezu po změnách stavby, popisu a výsledného PDF. |
| `planning.js`: viditelnost fází, odvozené místnosti, místnostní smyčky a řez modelu (`phaseVisible`, `detectedRooms`, `calculateHeatingRoom`, `modelSection`) | `crates/output/views/src/layers/mod.rs` (`scene`), `crates/building/architecture/src/rooms/mod.rs` (`derive`), `crates/systems/heating/src/underfloor/loops/rooms/mod.rs` (`derive`), `web/ui/layers/layers.js` (`startLayers`), `web/ui/rooms/rooms.js` (`startRooms`), `web/ui/heating/underfloor/plan.js` (`drawUnderfloor`) | [T17](../bloky/T17.yaml), [T21](../bloky/T21.yaml), [T27b](../bloky/T27b.yaml), [T34](../bloky/T34.yaml). **Nezjištěno:** shoda kombinací fází, výluk smyček a řezu ve 3D. |
| `project-tools.js`: varianty, úložiště, podklady a záznamy trasy (`projectRecords`, `initWorkspaceStorage`, `importRaster`, `routeRecordDialog`) | `VariantProject::{open,to_json,set_underlay,set_route_record}` v `crates/browser/src/storage/projects/mod.rs`, `crates/project/serialization/src/v1/`, `crates/browser/src/storage/indexed_db/variants.js` (`openVariantStorage`), `web/ui/projects/projects.js` (`startProjects`), `web/ui/underlay/import.js` (`importRaster`), `web/ui/route_records/route_records.js` (`startRouteRecords`) | [T10b](../bloky/T10b.yaml), [T28](../bloky/T28.yaml). **Nezjištěno:** chování všech záloh, konfliktů, příloh a obousměrného JSON v1 proti původnímu skriptu. |

Žádná z těchto vazeb nebyla v tomto checkpointu spuštěna ani porovnána v UI.

### Funkční vazby: zbývajících sedm skriptů (dílčí checkpoint)

Vazby níže vycházejí z definic původních skriptů a zdrojových vstupů přepisu na revizi `fa4999be573ade829a91433cd7e863bdc7b32643`. Výběr funkcí není vyčerpávající. Každá uvedená mezera je **nepotvrzená shoda**, nikoli prokázaná chyba.

| Původní funkční oblast | Rust a webový vstup | Karty a otevřená mezera |
| --- | --- | --- |
| `network-review.js`: nálezy sítí, okruhy a materiál (`reviewNetworks`, `circuitOverview`, `materialRows`) | `crates/output/reports/src/networks/mod.rs` (`inspect_filtered`), `crates/output/reports/src/quantities/mod.rs` (`summarize_filtered`), `crates/output/reports/src/csv/mod.rs` (`serialize`), `VariantProject::network_overview`/`material_report` v `crates/browser/src/storage/projects/mod.rs`, `web/ui/network_overview/network_overview.js` (`startNetworkOverview`), `web/ui/reports/material.js` (`renderMaterialReport`) | [T29](../bloky/T29.yaml), [T30](../bloky/T30.yaml). **Nezjištěno:** úplná shoda všech nálezů, filtrů, délek a exportovaného CSV s původním skriptem. |
| `fences.js`: změna plotu, brány a připojeného zařízení (`fenceChange`, `gateProblem`, `fenceDevicePlacement`, `fenceMesh`) | `crates/building/exterior/src/fences/mod.rs` (`propose_reposition_with_routes`), `crates/browser/src/tools/exterior/`, `crates/output/views/src/exterior/`, `web/ui/exterior/exterior.js` (`startExterior`), `web/ui/exterior/plan.js` (`drawExterior`) | [T19](../bloky/T19.yaml), [T24](../bloky/T24.yaml), [T31a](../bloky/T31a.yaml). **Nezjištěno:** všechny kolize brány, vazby zařízení a kresba plotu v 2D/3D. |
| `outdoor.js`: plocha, povrch, body a 3D těleso (`validOutdoor`, `outdoorParts`, `outdoorDrag`, `outdoorMesh`) | `crates/building/exterior/src/surfaces/mod.rs` (`describe`, `style`), `crates/browser/src/tools/exterior/`, `crates/output/views/src/exterior/`, `web/ui/exterior/exterior.js` (`startExterior`), `web/ui/exterior/plan.js` (`drawExterior`) | [T19](../bloky/T19.yaml), [T31a](../bloky/T31a.yaml). **Nezjištěno:** shoda všech tvarů, rastrů, fáze a zobrazení v modelu. |
| `structure.js`: rozsah překladu, spřažení, kolize a trámy (`lintelSpan`, `lintelCouplingProblem`, `lintelsOverlap`, `beamLayout`) | `crates/building/lintels/src/{span.rs,collision.rs,coupling/}`, `crates/building/structure/src/beams/`, `crates/browser/src/tools/{lintels,structure}/`, `web/ui/{lintels,structure}/` (`startStructure` v `structure.js`) | [T12](../bloky/T12.yaml), [T18](../bloky/T18.yaml), [T31a](../bloky/T31a.yaml). **Nezjištěno:** úplná shoda všech variant uložení, kolizí, popisků a 3D geometrie. |
| `building-options.js`: kategorie dveří, pouzdro a rastry stěn/stropů (`doorDimensions`, `pocketOpeningParts`, `ceilingGridLayout`, `wallGridLayout`) | `crates/building/architecture/src/openings/`, `crates/building/drywall/src/{partitions,ceilings}/`, `crates/browser/src/tools/{openings,drywall}/`, `web/ui/openings/`, `web/ui/drywall/drywall.js` (`startDrywall`) | [T11](../bloky/T11.yaml), [T20](../bloky/T20.yaml). **Nezjištěno:** shoda všech nabídek, materiálů, dveřních variant a rastrů. |
| `ceiling-design.js`: návrh podhledu, výluky, profily a soupis (`ceilingProfileRuns`, `designedCeilingLayout`, `ceilingDesignSummary`) | `crates/building/drywall/src/ceilings/geometry.rs` (`derive`), `crates/building/drywall/src/ceilings/`, `crates/output/views/src/drywall/` (`scene`), `crates/browser/src/tools/drywall/` (`validate_ceiling`), `web/ui/drywall/{drywall.js,plan.js}` | [T20](../bloky/T20.yaml), [T29](../bloky/T29.yaml). **Nezjištěno:** shoda všech řezů profilů, výluk a materiálových množství. |
| `app.js`: načtení/validace v1, společná historie, vrstvy, půdorys a 3D (`validProject`, `commit`, `pushHistory`, `drawPlan`, `findSelection`, `setView`) | `crates/project/serialization/src/v1/`, `crates/project/editor/src/project/mod.rs` (`Editor::commit_preview`, `undo`, `redo`), `crates/browser/src/storage/projects/mod.rs` (`VariantProject`), `crates/output/views/src/`, `web/bootstrap.js`, `web/ui/plan.js` (`planTransform`), `crates/browser/src/webgl/building/building.js` (`startBuilding3d`) | [T07](../bloky/T07.yaml), [T08](../bloky/T08.yaml), [T09](../bloky/T09.yaml), [T15](../bloky/T15.yaml), [T31a](../bloky/T31a.yaml). **Nezjištěno:** úplné přiřazení rozsáhlé obsluhy vstupů, kresby, historie a chybových větví; bez UI nelze tvrdit funkční shodu. |

Zdrojová inventura nyní pokrývá vybrané funkční oblasti všech 14 skriptů. Nejde o úplný soupis funkcí ani o akceptační porovnání.

## Reprodukovatelný postup pro navazující běh

Tento postup vychází z `rust-toolchain.toml`, `tools/build-rust.sh`, `tools/README.md` a vstupů webu; jeho část po výpočet otisku WASM byla v T36b vykonána jednou na zdrojové revizi uvedené výše. Při dalším běhu nevytvářej nový build jen kvůli inventáři: pokračuj z uloženého commitu výstupu a ověř jeho obsah. Příkazy níže dokumentují reprodukci build kroku, pokud bude nový build skutečně nutný. `rm -rf` se týká jen `dist/rust` v právě vytvořené kopii.

```sh
SOURCE_SHA=$(git rev-parse HEAD)
BUILD_ROOT=$(mktemp -d)
git clone --branch feauture/HouseArchitekt-Rust https://github.com/jakubkacetl/HouseArchitekt.git "$BUILD_ROOT/HouseArchitekt"
cd "$BUILD_ROOT/HouseArchitekt"
git checkout --detach "$SOURCE_SHA"
test "$(git rev-parse HEAD)" = "$SOURCE_SHA"
test -z "$(git status --porcelain)"
rustc --version
cargo --version
wasm-bindgen --version
rm -rf -- dist/rust
./tools/build-rust.sh
find dist/rust -type f -print | LC_ALL=C sort > "$BUILD_ROOT/files.txt"
sha256sum dist/rust/wasm/browser_bg.wasm
```

Po sestavení zaznamenej verze nástrojů, `SOURCE_SHA`, úplný `files.txt`, otisky všech souborů včetně `dist/rust/vendor/pdf/` a výsledný archiv se SHA-256. `tools/build-rust.sh` vyžaduje `wasm-bindgen 0.2.100`, sestavuje `browser` pro `wasm32-unknown-unknown` přes `cargo build --locked --release`, generuje `browser.js` / `browser_bg.wasm` a kopíruje `dist/vendor/pdf` i webové zdroje do `dist/rust/`. Po archivačním commitu ověř dostupnost z nové čisté kopie a shodu po opětovném načtení. Dřívější otisk T36a nenahrazuje otisk kandidáta T36b.

Pro místní spuštění v kořeni této kopie použij `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`, potom otevři `http://127.0.0.1:8000/rust/`. Návrat k původnímu editoru vede na `http://127.0.0.1:8000/` (odkaz `../` ve `web/index.html`); server zastav `Ctrl+C`. `web/bootstrap.js` načítá `./wasm/browser.js`, zatímco `web/ui/underlay/import.js` odvozuje místní PDF.js z `../../vendor/pdf/`. Tato URL a importy jsou zdrojově zjištěné, dostupnost po novém buildu a načtení zůstává nepotvrzená. Obě stránky pod stejným originem mohou sdílet prohlížečové úložiště; obsah originálu a chování při návratu vyžadují závěrečné ověření.

## Otevřené podmínky

- Čistý build na zdrojovém commitu `7b324a6`, verze nástrojů, úplný soupis, PDF.js součásti, tar SHA-256 a shoda po technické obnově z nové kopie jsou doloženy výše. Chování po otevření v prohlížeči: **UNVERIFIED**.
- Úplnost převodu všech 14 skriptů na úrovni jednotlivých funkcí, funkční spuštění `/rust/`, návrat k původnímu JS, obousměrný přenos v1 a nezměněnost jeho dat: **UNVERIFIED**.
- K2, K11, K12 včetně řezu po úpravě, tisku a náhradního 3D, i nezávislé T36b-Q: **UNVERIFIED** podle `final_only`.
- T36b-A je technicky implementována; nový kandidát je zmrazen na build commitu `e28b8c8`. Původní `70721fa` zůstává historickým kandidátem s K5 FAIL. T36b jako celek není přijat a nasazení nezačalo.
