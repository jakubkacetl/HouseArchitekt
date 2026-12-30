# Webové rozhraní

Při vývoji Rustové verze sem patří zdroje formulářů, rozložení a stylů. Název oblasti se shoduje v rozhraní, ovládání prohlížeče i zobrazení. Podadresáře zakládej s prací na příslušném nástroji.

| Funkce | Vzhled a formuláře | Ovládání v prohlížeči | Zobrazení |
| --- | --- | --- | --- |
| Elektro | `web/ui/electrical/` | `crates/browser/src/tools/electrical/` | `crates/output/views/src/electrical/` |
| Voda a odpady | `web/ui/plumbing/` | `crates/browser/src/tools/plumbing/` | `crates/output/views/src/plumbing/` |
| Výkaz sítí a CSV | `web/ui/reports/` | `crates/browser/src/downloads/csv/` | `crates/output/reports/src/` |
| Podlahové vytápění | `web/ui/heating/underfloor/` | `crates/browser/src/tools/heating/underfloor/` | `crates/output/views/src/heating/underfloor/` |

Obsluhu událostí a odeslání příkazu řeší nástroj v `crates/browser/`. Doménový balíček vlastní pravidla, validaci a výpočty. Balíček `views` připravuje geometrii pro zobrazení. Změnu vzhledu řeš v příslušné složce tohoto adresáře. Sdílené ikony a další statické prvky spravuj v [assets/](../../assets/README.md). Podrobnosti k balíčkům nabízí [mapa modulů](../../docs/rust/MODULY.md).
