# HouseArchitekt v Rustu

**Návrh pro větev `feauture/HouseArchitekt-Rust` · 21. 12. 2026 · verze plánu 4**

[Mapa zdrojů](MODULY.md) · [Architektura](ARCHITEKTURA.md) · [46 pracovních bloků](BLOKY.md) · [Jak pokračovat](START.md) · [Aktuální stav](stav.yaml) · [13 kontrol](KONTROLY.md)

Doporučuji zachovat český webový editor a převádět jeho funkce do Rustu po jednotlivých operacích. První ucelenou ukázkou bude rozšíření dveří se dvěma překlady. Na jedné změně půjde ověřit, že formulář, půdorys, 3D, řez, historie i uložený soubor souhlasí. Do té doby zůstane současný editor dostupný ve stejné podobě.

## Proč začít rozdělením odpovědností

Na [výchozí revizi 7d51580](https://github.com/jakubkacetl/HouseArchitekt/tree/7d51580902f8415e259e5449b5a6b9addac84a23) je 14 vlastních souborů JavaScriptu s 8 901 řádky včetně komentářů a prázdných řádků. Knihovny v `dist/vendor/` do počtu nevstupují. Dva největší soubory mají dohromady 4 292 řádků, tedy 48,2 %.

| Místo | Co se dnes potkává | Jak omezit dopad opravy |
| --- | --- | --- |
| [app.js](../../dist/app.js) · 2 787 řádků | Načtení projektu, gesta, historie, formuláře, 2D i 3D | Oddělit životní cyklus změny, jednotlivé nástroje a kreslení. |
| [installations.js](../../dist/installations.js) · 1 505 řádků | Změny tras, formuláře profesí, topné smyčky, značky a legenda | Jedna geometrie trasy pro všechny profese. Každá profese má vlastní výpočty a nástroje. |
| [commit(change)](../../dist/app.js#L226-L234) · 51 volání v 9 skriptech | Záznam historie, změna projektu, zneplatnění geometrie, uložení a obnova obrazovky | Nástroj navrhne změnu, editor ji jednou potvrdí. Úložiště a zobrazení pracují s konkrétní revizí. |
| [Výkres PDF](../../dist/print.js#L326-L336) | Tisk dočasně přepíná společný kreslicí kontext `ctx` a vrací jej v `finally` | Obrazovka i tisk dostanou vlastní kontext a společnou geometrii bez zásahů do otevřeného pohledu. |

**Praktická hranice změny.** Úprava vzhledu formuláře dveří patří do `web/ui/openings/`. Úprava výpočtu délky překladu patří do `crates/building/lintels/src/span.rs`. Při změně vzorce se ověří i rozdělení zdi, protože závisí na uložení překladu. Modul elektroinstalace kvůli tomu nemusí nikdo přepisovat.

## Kam patří nový kód

| Cesta v repozitáři | Balíčky Cargo | Odpovědnost |
| --- | --- | --- |
| `crates/project/` | `primitives`, `serialization`, `editor` | Společné jednotky a ID, formát souborů, potvrzený projekt a historie |
| `crates/building/` | `architecture`, `lintels`, `structure`, `exterior`, `drywall` | Pravidla stavebních nástrojů, konstrukcí a exteriéru |
| `crates/systems/` | `routes`, `electrical`, `plumbing`, `gas`, `heating` | Trasy, vazby mezi patry a pravidla jednotlivých profesí |
| `crates/output/` | `views`, `reports`, `printing` | Pohledy, výkazy, CSV, výkresy a PDF |
| `crates/browser/` | `browser` | Události, úložiště, vykreslení a vazby WebAssembly |
| [`web/ui/`](../../web/ui/README.md) | | HTML, CSS a vzhled jednotlivých nástrojů |
| [`assets/`](../../assets/README.md) | | Vlastní sdílené ikony, symboly a textury |
| [`tools/`](../../tools/README.md) | | Vývojové a sestavovací nástroje |
| `dist/rust/` | | Vygenerovaný web s WebAssembly |
| `docs/rust/` | | Návrh, karty bloků, kontrolní případy a stav pro další relaci |

Název [balíčku Cargo](../../crates/README.md) odpovídá poslední složce jeho cesty. Plán počítá se 17 balíčky. Každý vznikne s první funkcí ve své oblasti. Samostatný `drywall` přibude v T20. [Mapa modulů](MODULY.md) přiřazuje původním skriptům konkrétní cílová místa.

### Co se stane po změně šířky dveří

```mermaid
flowchart TD
    A["Formulář nebo tažení"] --> B["Náhled otvoru a překladů"]
    B --> C{"Platná změna?"}
    C -->|Ne| D["Vysvětlení bez zápisu"]
    C -->|Ano| E["Potvrzení a jeden krok historie"]
    E --> F["Uložení varianty"]
    E --> G["Společná geometrie revize"]
    G --> H["Půdorys a 3D"]
    G --> I["Řez a výkresy"]
```

U [referenčního domu](reference/dum-v1.json) se dveře rozšíří z 1 000 na 1 100 mm. Oba překlady se prodlouží z 1 300 na 1 400 mm. Dělení zdi ve vzdálenosti 2 325 mm začne zasahovat do uložení překladu. Editor ho má odmítnout. Po vrácení změny musí být znovu možné. Podrobný postup uvádí [T14](bloky/T14.yaml).

## Rozsah a pořadí

Jeden orchestrátor **GPT-6.3 Astra · medium** určuje rozhraní, přiděluje cesty a rozhoduje o převzetí. **GPT-6.2 Sol · medium** provádí změny včetně integrace. Kontrolu dostává další instance Sol, která kontrolovanou část nepsala. Migrace se spouští na pokyn podle [START.md](START.md) a [stav.yaml](stav.yaml). Běžná oprava začíná u dotčeného modulu a nevyžaduje spuštění migračního bloku.

| Oblast | Zbývající bloky | Výsledek na konci oblasti |
| --- | ---: | --- |
| T02 | 1 | Změřené chování původního editoru v prohlížeči |
| T03a–T04 | 3 | Pět ověřených základních knihoven a výpočet překladů ve webovém náhledu |
| T05–T08 | 5 | Obousměrný přenos JSON v1 i s přílohami |
| T09–T12 | 5 | Úprava dveří, Zpět a Znovu, uložení a otevření v původní verzi |
| T13a–T17 | 6 | Zdi, otvory, kóty, podlaží, místnosti a schody |
| T18–T21 | 4 | Trámy, překlady, SDK, exteriér, vrstvy a fáze |
| T22–T30 | 10 | Sítě včetně prostupů, vytápění, příloh, legend a výkazů |
| T31a–T36b | 8 | 3D, řez, výkresy, dělení PDF a společné sestavení |
| T37–T40 | 4 | Všech 13 kontrol na témže sestavení a doložený návrat |
| **Celkem** | **46** | **Jeden samostatně obnovitelný blok na jeden běh** |

Časový plán počítá s okny 5 nebo 6 hodin. Každá karta má vlastní výsledek, omezený rozsah zápisu a přímého předchůdce. **Nový běh zvládne pokračovat bez předchozího chatu.** Při přerušení naváže prvním neověřeným krokem ve stejném bloku. Počet bloků je plán rozsahu, skutečná spotřeba kapacity se změří při práci. Po prvních třech bězích se znovu posoudí velikost zbývajících úloh.

## Z čeho lze pokračovat

Dřívější [plán](https://github.com/jakubkacetl/HouseArchitekt/commit/f8fa25dac917ca520d24c77519f059c7c48da58e) a [pět základních knihoven](https://github.com/jakubkacetl/HouseArchitekt/commit/4e151ea207fa3794ae68211b813299d2eaed397c) nejsou ve výchozí historii této nově založené větve. Adresář `dist/` v obou porovnaných verzích má shodný Git strom. [Měření T01](reference/T01.md) proto slouží jako reference pro JavaScript. V T03a se převezmou jen vybrané zdroje knihoven. Aktuální plán a práce na větvi zůstanou zachované.

**Další krok při schválené realizaci** je [T02](bloky/T02.yaml). Přesné zadání pro novou relaci je v [START.md](START.md). Uložení návrhu samo nezahajuje vývoj, nasazení ani navazující SolidCraft.
