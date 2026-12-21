# Plánované balíčky Rustu

Každý ze 17 balíčků dostane manifest a zdroje při první implementaci podle své karty. Jméno balíčku Cargo odpovídá poslední složce cesty. Níže jsou uvedené odpovědnosti, hranice a příklady, které pomohou najít místo běžné opravy.

| Skupina | Balíčky | Odpovědnost |
| --- | --- | --- |
| `project/` | [`primitives`](project/primitives/README.md), [`serialization`](project/serialization/README.md), [`editor`](project/editor/README.md) | Jednotky, přenos souborů a životní cyklus projektu |
| `building/` | [`architecture`](building/architecture/README.md), [`lintels`](building/lintels/README.md), [`structure`](building/structure/README.md), [`exterior`](building/exterior/README.md), [`drywall`](building/drywall/README.md) | Architektura, překlady, konstrukce, exteriér a SDK |
| `systems/` | [`routes`](systems/routes/README.md), [`electrical`](systems/electrical/README.md), [`plumbing`](systems/plumbing/README.md), [`gas`](systems/gas/README.md), [`heating`](systems/heating/README.md) | Trasy, elektro, voda a kanalizace, plyn a vytápění |
| `output/` | [`views`](output/views/README.md), [`reports`](output/reports/README.md), [`printing`](output/printing/README.md) | Pohledy, kontroly a výkazy, tisk a PDF |
| `browser/` | [`browser`](browser/README.md) | Spuštění WASM, ovládání, kreslení a úložiště prohlížeče |

Převod původních skriptů popisuje [mapa modulů](../docs/rust/MODULY.md). Pro zahájení migračního bloku použij [START.md](../docs/rust/START.md) a [stav.yaml](../docs/rust/stav.yaml).
