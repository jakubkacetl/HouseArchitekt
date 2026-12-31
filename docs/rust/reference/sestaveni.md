# T36b-A · příprava čistého sestavení

Stav k revizi `6ec855b5021ad5fc434d3718dfe367244ddbb925`: pouze zdrojová inventura. T36a má uložený build commit `3baf5d809ebd9b6c55baea43512c7f3e7651dc55` a WASM SHA-256 `77860ed30104b16c79fc19d3a83641de01409e5bc5326208f305def1a5ba290b` podle [protokolu](../protokoly/T36a.md). T36b zde nový build, spuštění ani kontrolu výstupu neprovedl.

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
| `building-options.js` | `crates/building/architecture/src/openings/`, `crates/building/drywall/src/partitions/` |
| `ceiling-design.js` | `crates/building/drywall/src/ceilings/`, `crates/output/views/src/drywall/` |
| `app.js` | `crates/project/{editor,serialization}/src/`, `crates/browser/src/`, `crates/output/views/src/` |

Ověřeno pouze existencí uvedených zdrojových adresářů, pořadím v `dist/index.html` a vstupy `web/index.html` / `web/bootstrap.js`. Přepis má stále podpůrný JavaScript v `web/ui/`, úložišti, vykreslovači a PDF exportu. Tabulka není řádkové přiřazení funkcí a neprokazuje funkční úplnost, obousměrný v1 přenos ani nezávislost na původním `dist/*.js` za běhu; to vyžaduje pozdější doložení.

## Reprodukovatelný postup pro navazující běh

Tento postup je připraven podle `rust-toolchain.toml`, `tools/build-rust.sh`, `tools/README.md` a vstupů webu; v T36b zatím **nebyl vykonán**. Spusť jej v cloudu s dostatečnou kapacitou z kořene ověřené cílové větve. První příkaz zachytí přesný budoucí zdrojový commit, který se uvede v protokolu; čistá kopie zabrání přimíchání lokálních změn. `rm -rf` se týká jen `dist/rust` v právě vytvořené kopii.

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

- Čistý build na samostatném zdrojovém commitu, seznam souborů, verze nástrojů, PDF.js součásti, archiv, jeho otisk a dostupnost po obnovení: **UNVERIFIED**.
- Úplnost převodu všech 14 skriptů na úrovni jednotlivých funkcí, funkční spuštění `/rust/`, návrat k původnímu JS, obousměrný přenos v1 a nezměněnost jeho dat: **UNVERIFIED**.
- K2, K11, K12 včetně řezu po úpravě, tisku a náhradního 3D, i nezávislé T36b-Q: **UNVERIFIED** podle `final_only`.
- Kandidát T36b není zmrazen, T36b-A není plně implementována ani přijata a nasazení nezačalo.
