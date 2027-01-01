# HouseArchitekt | Mapa modulů

Při změně pravidla začni v modulu, který vlastní výpočet nebo úpravu projektu. Překlad odvozuje rozměry z otvoru a přesahů. Půdorys, 3D a řez přebírají jeho geometrii ze stejné revize projektu. Tisk k ní přidává měřítko, popisy a rozvržení listu.

## Výchozí zdroje a cílové cesty

Výchozí větev obsluhuje editor přímo z `dist/`. Jeho HTML načítá 14 klasických skriptů v pevném pořadí a `app.js` spouští editor. Rust patří do `crates/`, vzhled nástrojů do `web/ui/`, vlastní sdílené ikony, symboly a textury do `assets/` a vývojové nástroje do `tools/`. Sestavení zapisuje pouze do `dist/rust/`. Zachovej původní vstup a přibalené PDF.js. Pro nový vstup nastav umístění PDF.js výslovně, protože import podkladu odvozuje cestu k modulu, workeru, WASM, mapám znaků a písmům od adresy dokumentu. [Pořadí skriptů](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/index.html#L8-L22) · [Načtení PDF podkladu](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/project-tools.js#L189-L197)

V T03a se převezme pět knihoven z [dřívější revize](https://github.com/jakubkacetl/HouseArchitekt/tree/4e151ea207fa3794ae68211b813299d2eaed397c), která má shodné `dist/`. Pod `crates/` začni u `project/primitives/src/units.rs` pro typ `Mm`, `project/serialization/src/v1/units.rs` pro převody formátu v1, `building/lintels/src/span.rs` pro rozsah překladu, `systems/routes/src/path.rs` pro prostorovou délku a `output/printing/src/scale.rs` pro měřítko. T03b použije převzatý výpočet na vstupu s dveřmi a T04 jej zpřístupní v samostatném pilotu.

| Původní skript a řešená oblast | Navržené cesty pod `crates/` |
| --- | --- |
| [app.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/app.js#L222-L246) · formát, potvrzení změn, historie, kóty, 2D a 3D | `project/serialization/src/v1/decode/project/`, `project/editor/src/history/`, `building/architecture/src/dimensions/`, `output/views/src/scene/`, `browser/src/tools/` |
| [architecture.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/architecture.js#L217-L245) · stěny, otvory, názvy místností, schody a komíny | `building/architecture/src/{walls,openings,rooms,stairs,levels}/`, `building/structure/src/chimneys/` |
| [building-options.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/building-options.js#L28-L73) · dveřní pouzdra, materiály a rastry | `building/architecture/src/openings/`, `building/drywall/src/partitions/` |
| [ceiling-design.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/ceiling-design.js#L124-L185) · návrh a výkaz podhledu | `building/drywall/src/ceilings/` |
| [fences.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/fences.js#L61-L98) · plot, brány a montáž zařízení | `building/exterior/src/fences/` |
| [installation-model.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/installation-model.js#L37-L73) · prostorová trasa a geometrie sítě | `systems/routes/src/path.rs`, `output/views/src/scene/networks/` |
| [installations.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/installations.js#L98-L123) · editace tras, prvky a pravidla profesí | `systems/routes/src/edit/`, `systems/electrical/src/`, `systems/plumbing/src/`, `systems/gas/src/`, `systems/heating/src/` |
| [network-review.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/network-review.js#L214-L233) · kontroly sítí a výkazy | `output/reports/src/{networks,quantities,csv}/`, `browser/src/downloads/csv/`, `web/ui/reports/` |
| [outdoor.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/outdoor.js#L86-L112) · venkovní plochy a povrchy | `building/exterior/src/surfaces/` |
| [planning.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/planning.js#L53-L75) · fáze, místnosti a vytápění | `output/views/src/layers/`, `building/architecture/src/rooms/`, `systems/heating/src/underfloor/loops/rooms/` |
| [print.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/print.js#L380-L399) · listy, měřítko, dělení a PDF | `output/printing/src/scale.rs`, `output/printing/src/{sheets,tiling,pdf}/` |
| [print-section.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/print-section.js#L151-L215) · geometrie řezu a jeho výkres | `output/views/src/section/`, `output/printing/src/section/` |
| [project-tools.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/project-tools.js#L89-L149) · varianty, úložiště, podklady a přílohy | `browser/src/storage/projects/`, `browser/src/storage/indexed_db/`, `browser/src/storage/recovery/`, `web/ui/projects/`, `browser/src/assets/`, `web/ui/underlay/`, `web/ui/route_records/`, `web/ui/layers/` |
| [structure.js](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/structure.js#L63-L110) · překlady, spřažení a trámy | `building/lintels/src/span.rs`, `building/lintels/src/collision.rs`, `building/lintels/src/coupling/`, `building/structure/src/beams/` |

Složené závorky zkracují seznam samostatných adresářů. Přejmenování zdrojových cest zachovává klíče JSON v1 a názvy původních skriptů. Přesné cesty jednotlivých úloh vymezují [karty bloků](BLOKY.md).

### Příklad elektroinstalace v T24

- `crates/systems/electrical/src/circuits.rs` řeší okruhy, `devices.rs` prvky a `connections.rs` jejich napojení. Podle potřeby přidej `model.rs`, `commands.rs`, `validation.rs` nebo `geometry.rs`. Společný `lib.rs` upravuje Sol pověřený integrací.
- `crates/browser/src/tools/electrical/` zpracuje ovládání a potvrzení příkazů. `crates/output/views/src/electrical/` připraví kresbu ze stejné revize. Formulář a jeho vzhled patří do `web/ui/electrical/`.

Odkryté líce poskytuje `building/architecture/src/dimensions/faces.rs`, bod vybírá `browser/src/gestures/snapping/`. Návrh A/B a odsazení spravuje `browser/src/tools/dimensions/` pro `web/ui/dimensions/tool.js`. Uložené kóty počítá `building/architecture/src/dimensions/`. Modul `output/views/src/dimensions/` připraví data pro plán zdi. Kresba `web/ui/dimensions/plan.js` a úchyty zdí sdílejí převod souřadnic `web/ui/plan.js`.

Pro stěny, otvory, místnosti, kóty, schody a podlaží používej shodné názvy `walls`, `openings`, `rooms`, `dimensions`, `stairs` a `levels` v `architecture`, nástrojích prohlížeče, `views` a `web/ui/`. V T18 mají trámy a komíny vlastní `structure` a překlady `lintels` také v nástrojích, pohledech a formulářích.

Stavební 3D scénu T31a odvozuje `crates/output/views/src/scene/building/` z jediného `WorkingProject`; vektorové trojúhelníky předává `crates/browser/src/webgl/building/` potvrzenému `VariantProject`. `webgl/building/building.js` vykresluje stejná tělesa přes WebGL nebo náhradní Canvas 2D. Volba patra, šesti fází, stavebních vrstev a stropů zůstává čtecí a mimo v1 projekt.

T34 drží ovládání pohledu v `crates/browser/src/camera/`, kreslení náhradního plátna v `crates/browser/src/canvas/` a přepnutí po nedostupném či ztraceném WebGL v `crates/browser/src/fallback/`. Jediný `webgl/building/building.js` jim předává potvrzenou T31b scénu, projekci a čtecí filtry; žádný z těchto modulů nevlastní projektová data.

T31b skládá v `crates/output/views/src/scene/networks/` osy tras a prostupy z `systems/routes`, zařízení z existujících profesních pohledů a smyčky T27. `crates/browser/src/webgl/networks/` převádí tento čtecí výstup na zobrazovací úsečky a značky pro tutéž WebGL/Canvas scénu T31a. Délky a vazby zůstávají vlastnictvím T23/T27; filtr sítí je mimo v1 projekt.

## Pravidla změn

- Moduly nástrojů vlastní příkazy a jejich validaci. `editor` potvrzuje změny společně, eviduje revize a historii. Náhled při tažení pracuje s návrhem změny, potvrzené gesto vytváří jediný záznam. Zrušení zahodí návrh. [Potvrzení tažení](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/app.js#L1985-L1998)
- Rozhraní používej s konkrétními typy a jednotkami. Obsluha dveří patří do `crates/browser/src/tools/openings/`. Formulář a jeho vzhled patří do `web/ui/openings/`. Export dostane neměnnou revizi i nastavení vrstev a fází. Při změně výšky podlaží prověř schody, mezilehlé spoje sítí i horní hrany překladů. [Kontrola podlaží](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/app.js#L620-L647) · [Revize při PDF exportu](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/print.js#L562-L599)
- Pilot zavádí vlastní vstup a pracuje s kopií po výslovném importu. Dvě cesty pod stejným originem sdílejí úložiště. Původní editor při otevření nastavuje aktivní projekt a zapisuje do IndexedDB nebo zálohy. Samostatný origin oddělí data prohlížeče. Správce zkušebních variant používá databázi `HouseArchitektRust` a vlastní klíč aktivní varianty. T10b řadí zápisy podle ID projektu. Před zápisem nebo odstraněním v jedné transakci porovná obsah a revizi s posledním potvrzeným stavem. Při výpadku databáze nebo konfliktu ukládá návrhy pod samostatné klíče lokálních záloh a umožní stažení i import JSON v1. [Start úložiště](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/project-tools.js#L89-L124)
- Astra určí veřejné rozhraní a očekávaný výsledek. Každou změnu kódu včetně integrace provede Sol. Běžná oprava začíná u vlastníka pravidla a ověřuje dotčené chování. Při změně jednotek, významu nebo chyb zkontroluj všechny odběratele. Sol předá soubory a doklady, Astra výsledek převezme. T36b uzamkne kandidáta pro T37–T40.

## Kde začít při běžné opravě

| Zadání | První místo změny | Co při kontrole hlídat |
| --- | --- | --- |
| Změnit délku navázaného překladu | `crates/building/lintels/src/span.rs` | Šířka dveří, uložení, dělení stěny, půdorys, 3D a řez. |
| Opravit posun svislého úseku kabelu | `crates/systems/routes/src/edit/` | Pevné konce, počet bodů, prostup a délka ve výkazu. |
| Změnit výpočet topné smyčky | `crates/systems/heating/src/underfloor/loops/` | Výluka, přívody, 3D a soupis. Výpočet si znovu nepíše tisk ani 3D. |
| Upravit měřítko výkresu | `crates/output/printing/src/scale.rs` | Rozměr na výstupu, dělení a čitelnost. Rozměry stavby v JSON se nemění. |
| Změnit vzhled pole šířky dveří | `web/ui/openings/` | Vzhled formuláře, ovladatelnost a stejné hodnoty odeslané nástroji. |

Po převzetí knihoven lze pro konkrétní opravu použít například `cargo check --locked -p lintels` a pro dohledání odběratelů `cargo tree --locked -i lintels`. Při změně významu hodnoty prověř i odběratele se stejnou signaturou. V přehledu změn zdůvodni každý další dotčený modul. Znovusestavení závislé knihovny samo o sobě nevyžaduje zásah do jejího kódu.

## Dva příklady změn

**Dveře a dělení zdi.** Dveře mají střed 3 000 mm, šířku 1 000 mm a dva překlady s přesahy po 150 mm. V T12 ověř, že zvýšení druhého překladu ze 160 na 180 mm zachová spodní hranu 2 050 mm a nastaví horní hranu druhého dílu na 2 230 mm. Po rozšíření dveří na 1 100 mm se rozsah obou překladů změní z 2 350–3 650 na 2 300–3 700 mm. V T14 ověř dělení ve 2 325 mm ve dvou samostatných variantách. Před rozšířením projde a druhý úsek zachová ID otvoru i překladů s novým středem 675 mm. Po rozšíření dělení zasáhne uložení překladu a editor je odmítne bez zápisu do historie. Jedním krokem Zpět se dveře vrátí na původní šířku a dělení bude opět možné. [Výpočet rozsahu](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/structure.js#L63-L84) · [Dělení stěny](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/architecture.js#L223-L245)

**Elektrický kabel mezi podlažími.** Posun prostředního úseku `cable-g` o 200 mm zachová konce a vazbu ze sklepa. Délka se skládá z 2 000 mm ve sklepě, 2 600 mm svisle, 300 mm vodorovně od prostupu v přízemí a 4 700 mm v přízemí. Očekávaných 9 600 mm ověř v prostorové scéně i ve výkazu po potvrzení změny. Při neexistujícím cíli import zachová odkaz a výkaz výslovně označí neúplnost. [Napojení trasy](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/installations.js#L98-L123) · [Geometrie prostupu](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/installation-model.js#L57-L73) · [Délky ve výkazu](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/network-review.js#L214-L233)

### Rozhraní T11-v1 (příprava)

`architecture::openings::resize` bere výběr podlaží, stěny a dveří podle stabilních ID. Z potvrzeného `WorkingProject` vrací snímek otvoru a dílů v mm včetně ID, odvozených rozsahů z `lintels`, S1, poznámek a počtu tyčí. Příkaz `apply` upraví pouze cílové pole zdroje v1; `crates/browser/src/tools/openings/` jej předává do `Editor::update_preview`, takže nepotvrzená či neplatná úprava nemění projekt ani historii. `VariantProject` drží jediný `Editor` otevřené varianty. `web/ui/openings/` vybírá otvor a díl ze skutečného JSON této varianty a umožňuje náhled, potvrzení, zrušení, Zpět a Znovu. `views::openings::scene` připravuje z téže revize stěny podlaží, oba díly a jeden společný popisek; `crates/browser/src/preview/openings/` ji vrací pro potvrzený stav i platné gesto. Půdorys vykresluje `web/ui/openings/plan.js` v souřadnicích vybrané stěny. Pravý okraj dveří lze táhnout pro náhled šířky a zrušit Esc bez zápisu. Historický `position` s rozšířením se čte pro zobrazení, jeho editace se odmítá bez změny JSON. Referenční kalkulačka zůstává samostatným vzorkem, nikoli zdrojem stavu.
