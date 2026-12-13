# HouseArchitekt 2.0 – plán migrace backendu do Rustu

Stav: **Návrh ke schválení; implementace nezahájena.**
Výchozí stav: develop, commit `73a944c88a130c4800d4399f3fa23d71fc5dbf6a`.
Podklady: [technická dokumentace](technicka-dokumentace.md), [AGENTS.md](../AGENTS.md), předběžná inspekce dist/app.js, architecture.js a installation-model.js. Nejde o kompletní audit všech funkcí ani výkonnostní benchmark.

## 1. Cíl a rozsah

Vydání 2.0.0 znamená úplný převod doménového backendu do Rustu, nikoli přepis UI. Současná aplikace je statický web bez serverového API; backend zde znamená lokální aplikační jádro. Rust se kompiluje do WASM a běží v prohlížeči. Bez nového serveru, účtů či databáze. Zachovat HTML/CSS/JS, Canvas 2D, WebGL včetně Canvas fallbacku, ovládání, symboly, PDF.js a rastrový tisk/PDF. Zachovat současné funkce a formáty; nové funkce mimo migraci odložit. SolidCore, egui, wgpu, Tauri a nový CAD formát nejsou závislostmi vydání 2.0.0. Tauri a SolidCore lze později samostatně vyhodnotit.

## 2. Rozhodnutí architektury

- ADR-01: Rust je jediný autoritativní vlastník projektového modelu, mutací, validace, historie, odvozených geometrických dat a výpočtů. JS vlastní dočasný stav UI (kamera, kurzor, výběr, náhled tažení) a prohlížečové I/O.
- ADR-02: zachovat současný renderer. Přenášet jeho vstupní data, nikoli měnit vykreslovací algoritmy zároveň s migrací. Doménová geometrie (profily stěn, průniky, trasy, řezy) patří do Rustu, projekce na obrazovku, kreslení a GPU buffery do JS.
- ADR-03: Cargo workspace, serde/serde_json a wasm-bindgen; konkrétní verze závislostí a Rust toolchain uzamknout po prototypu. Žádné závislosti na SolidCore; rozhraní geometrie navrhnout podle reálných potřeb, ne podle neověřeného budoucího API.
- ADR-04: oddělit doménu od WASM a browser API; čisté Rust moduly bez DOM. Nativní použití možné později.
- ADR-05: žádné automatizované testování v celém projektu podle aktuálního AGENTS.md; pouze ruční ověření a revize. Nové automatické testy/infrastruktura pouze po výslovném souhlasu vlastníka.
- ADR-06: postupné nahrazování modulů za adaptérem. Každá operace má právě jednoho vlastníka. Dočasný režim legacy pro izolované vývojové ověření; žádný trvalý dvojí zápis ani tiché přepnutí na JS při chybě Rustu.

```mermaid
flowchart TD
 UI[HTML CSS JS: UI a interakce] --> A[JS adaptér]
 A --> W[WASM API]
 W --> C[Rust Core: model, příkazy, historie]
 C --> G[Geometrie a výpočty]
 C --> N[Sítě a validace]
 C --> D[Data výkresů]
 C --> S[JSON serializace a migrace]
 A --> R[Canvas 2D a WebGL renderer]
 A --> I[IndexedDB a localStorage]
 A --> P[PDF export a PDF.js]
```

## 3. Navržená struktura

```text
Cargo.toml                 # workspace
Cargo.lock
rust-toolchain.toml
crates/
  housearchitekt-core/     # projekt, příkazy, historie, validace
  housearchitekt-geometry/ # vlastní geometrické algoritmy
  housearchitekt-building/ # stavba, konstrukce, exteriér
  housearchitekt-networks/ # instalace a kontroly
  housearchitekt-wasm/    # jediná WASM hranice
frontend/                 # adaptér a zdroje, pokud přesun schválíme
dist/                     # nadále statický nasazovaný výstup
  wasm/                   # generovaný wasm + JS glue
docs/
  v2-rust-roadmap.md
```

Jde o cílový návrh, nikoli existující adresáře. V pilotu neprovádět plošný přesun dist; zachovat URL a pořadí skriptů. Rozdělení crates upřesnit podle závislostí, zabránit cyklům (společné modelové typy v samostatném modulu/crate, pokud nutné).

## 4. Inventář migrace

| Současný soubor | Převést do Rustu | Zachovat v JS |
| --- | --- | --- |
| app.js | validProject, commit/change, historie, podlaží, rozměry, operace s objekty, doménové snap/hit výpočty | DOM, dialogy, události, kamera, projekce, drawPlan/drawModel, výběr UI |
| architecture.js, building-options.js | profily/styky stěn, otvory, dělení, komíny, varianty, příčky | kreslení, handly, formuláře |
| structure.js, ceiling-design.js | trámy, překlady, SDK, skladby, výpočty roztečí | vizuální značky, dialogy |
| planning.js | místnosti, fáze rekonstrukce, topné plochy | zobrazení |
| fences.js, outdoor.js | ploty, brány, venkovní geometrie, vazby zařízení | grafika a ovládání |
| installations.js, installation-model.js | typy, trasy, propojení, okruhy, smyčky, doménová 3D geometrie | symboly, render a interakce |
| network-review.js, project-tools.js | kontroly, materiály, model projektů, validace, podklady a metadata | IndexedDB/localStorage, file picker, browser I/O |
| print.js, print-section.js | výpočty řezu, měřítka, seznamy a podklady legend | rastrové vykreslení, PDF, download |
| index.html, style.css, vendor/pdf/ | žádný převod | zachovat |

Před každou etapou doplnit inventář funkcí, globálních proměnných, mutací, vazeb a známých chyb. Předběžně ověřené symboly: validProject, commit, history, splitWall, wallProfiles, installationRoutePath, linkedRoutePath, installationMesh. Nepovažovat ostatní mapování za detailní audit.

## 5. Kontrakt WASM a projektová data

Navržené operace (názvy nejsou existující API):
- loadProject(json), exportProject(formatVersion), getSnapshot(), getRevision()
- execute(command, expectedRevision) -> revision, changedIds, invalidations, warnings
- undo(), redo(), queryGeometry(floorId, revision), queryDrawing(request), validate()
- preview(command) bez změny uloženého modelu; potvrzení tažení jedinou transakcí.
- Strukturované chyby s kódem, českou lokalizací v UI a identifikátorem objektu; atomická mutace nebo žádná změna. Ošetřit neplatný vstup, nečíselné hodnoty a přetečení; nepanikařit na uživatelských datech.
- Rust revize je zdrojem pravdy; JS snapshot je pouze pro čtení. Odvozené cache podle revize a podlaží; invalidace souvisejících pater při změně propojené trasy.
- Nevolat WASM pro každý pixel/vrchol; dávkovat změny a dotazy. Nejprve jednoduchý JSON kontrakt, pro velkou geometrii po měření typed arrays. Worker až při doložené potřebě; pozor na pořadí zpráv a zastaralé odpovědi.
- Zatím číst a exportovat JSON version: 1. Verze aplikace 2.0 není automaticky verze formátu 2. Nové schéma jen s dokumentovaným důvodem, migrátorem, zálohou a výslovně řešenou možností návratu. Zachovat ID, odkazy, neznámá podporovaná metadata, podklady a význam hodnot; nikdy tiše zahazovat neznámá data.
- Inventarizovat jednotky jednotlivých polí: UI mm, geometrie často m, ceiling[].mm a některé rozteče mm. Interně typované délky a explicitní konverze, f64 pro geometrii, definované tolerance po porovnání s 1.x. Neměnit plošně jednotky JSON.
- IndexedDB HouseArchitekt/projects a localStorage zachovat přes JS adaptér. Před prvním zápisem nové verze nabídnout zálohu; pilot používá oddělené úložiště nebo kopii projektu. Chybný import nesmí přepsat aktuální návrh. Zachovat identitu projektu i propojení tras mezi podlažími.

## 6. Etapy a backlog

Všechny položky jsou **Nezahájeno**. P = priorita; závislosti určují pořadí. Každá etapa má ruční akceptaci a schválení před pokračováním; žádné automatizované testy.

| ID | Etapa / práce | Závisí na | P | Výstup / podmínka dokončení |
| --- | --- | --- | --- | --- |
| V2-00 | Zmapovat funkce, audit, data a mutace; připravit kopie reprezentativních projektů a ruční referenční výkresy 1.x | — | P0 | Inventář, seznam známých vad, baseline SHA, akceptační scénáře |
| V2-01 | Oddělit UI, renderer a doménové operace adaptérem v JS | 00 | P0 | Stejné chování 1.x, jasný kontrakt, bez změny vzhledu |
| V2-02 | Rust workspace, WASM build, pilot importu a jedné transakce | 01 | P0 | Načtení projektu, změna stěny, 2D/3D zobrazení, export; statický hosting funguje |
| V2-03 | Datový model, jednotky, ID, validace, import/export, storage adaptér | 02 | P0 | Ruční round-trip bez ztráty dat, bezpečný neplatný import |
| V2-04 | Příkazy, transakce, historie undo/redo, cache a revize | 03 | P0 | Atomické změny a správná invalidace, jediný vlastník dat |
| V2-05 | Geometrické primitivy, stěny, otvory, místnosti, kóty, snap | 04 | P0 | Shoda referenčních půdorysů a 3D, rozměrů a vazeb |
| V2-06 | Stropy, podlahy, trámy, překlady, SDK, schodiště, komíny | 05 | P1 | Shoda konstrukcí, výšek a stavebních otvorů |
| V2-07 | Elektro, voda, kanalizace, topení, plyn; trasy a zařízení | 05 | P0 | Všechny sítě, propojení pater, uzamčené konce a okruhy |
| V2-08 | Exteriér, ploty, brány, plochy, fáze rekonstrukce | 05 | P1 | Zachování objektů, montážních vazeb a vrstev |
| V2-09 | Kontroly sítí, soupisy, výpočty, legendy a podklady výkresů | 06,07,08 | P1 | Shoda výsledků, dokumentace omezení výpočtů |
| V2-10 | PDF, řezy, měřítka, podklady a kompatibilita rendereru | 09 | P0 | Úplný PDF export a řez A–A, stejné měřítko a popisové pole |
| V2-11 | Odstranit nahrazenou JS doménovou logiku, stabilizace a ruční měření | 10 | P0 | Žádná dvojí autorita, úplný inventář uzavřen, bez blokujících vad |
| V2-12 | Dokumentace, ruční akceptace, vydání 2.0.0 a návratový plán | 11 | P0 | Schválení vlastníkem, tag a odpovídající nasazený commit |

### Pilot a rozhodovací brána

Pilot obsahuje jeden projekt se stěnou, oknem, kótou a alespoň dvěma podlažími. Načíst JSON 1.x, převést model, změnit délku stěny příkazem v Rustu, přepočítat vazby, zobrazit stávajícím rendererem, vrátit změnu a uložit. Porovnat ručně výsledek s 1.x. Pokud WASM build, kompatibilita nebo interakce nevyhoví, nešířit migraci; upravit kontrakt nebo rozhodnout o zastavení. Nezakládat novou produkční větev ani neměnit main.

### Paralelní práce

Po schválení společného modelu a kontraktů lze rozdělit V2-06, V2-07 a V2-08 mezi samostatné pracovní větve/agenty. Jeden koordinátor vlastní schéma, API a integraci; změny sdílených souborů přidělit jednomu agentovi. Sítě lze dále rozdělit po profesích až po stabilizaci společného modelu tras. Každý PR má omezený rozsah, popis dopadů, ruční akceptační kroky a revizi. Žádné automatické merge.

## 7. Git, vydávání a sestavení

Respektovat aktuální AGENTS.md: pouze trvalé main a develop. Tato dokumentace vzniká v chore/v2-rust-roadmap z develop, PR do develop. Implementační etapy jako dočasné feature/v2-XX-* nebo experiment/v2-wasm-pilot z aktuální develop; experiment až po schválení. Po revizi a schválení začlenit do develop a odstranit pracovní větev. Stabilní 1.x zůstává na main; pokud je nutná oprava 1.x, hotfix z main a následně přenést do develop. Žádný force push, žádné automatické vydání. Nevytvářet trvalou v2/release/test větev.

Navržené označení: 2.0.0-alpha.N (pilot/moduly), 2.0.0-beta.N (funkční parita), 2.0.0-rc.N (ruční akceptace), 2.0.0 (schválené vydání). Každá verze nový commit; nevydávat tag bez souhlasu. Build je samostatný krok, nikoliv testování. Navržené nástroje: Cargo, wasm-pack nebo wasm-bindgen CLI (vybrat po pilotu), uzamčený toolchain a závislosti, dokumentovaný příkaz pro generování statického dist. Ověřit MIME application/wasm, načítání modulů, cache-busting, hosting a browser fallback. Žádné nové CI workflow v rámci plánu; sestavení provádět ručně ve vývojové větvi. Nasazení Sites musí odkazovat na stejný commit jako GitHub, dle AGENTS.md.

## 8. Ruční akceptace a měření

Automatizované testování je podle AGENTS.md vypnuto **v celém projektu**, ne jen main. Nevytvářet Playwright, Cargo testy, CI testovací joby ani required test checks. Ruční scénáře provádět na kopii návrhu ve vývojové verzi; skutečný výsledek zapisovat (commit, prohlížeč, projekt, očekávání, výsledek, vady, datum). Neoznačovat nic za ověřené bez provedení.

| ID | Ruční scénář | Akceptace |
| --- | --- | --- |
| M01 | Import/export starších JSON, neplatný JSON, restart | Zachovaná data, ID a vazby, žádný nechtěný přepis |
| M02 | Stěny 300/450 mm, rohy, dělení, okna/dveře, kóty, snap | Shoda rozměrů a viditelnosti |
| M03 | Podlaží se sklepem, stropy, překlady, SDK, schodiště | Shoda výšek a geometrie |
| M04 | Všech pět sítí, trasy mezi patry, přesun bodů, okruhy | Zachované vazby, symboly, hodnoty a kontroly |
| M05 | Plot, brána, exteriér, fáze a vrstvy | Správná data a viditelnost |
| M06 | Undo/redo, mazání a zrušení tažení/pravý klik | Bez částečných mutací a ztráty dat |
| M07 | Canvas 2D, WebGL, ztráta kontextu, kamera, výběr podlaží | Shodná grafika a ovládání včetně fallbacku |
| M08 | PDF všech pater, legendy, měřítko, popisové pole, řez A–A | Shodný obsah a čitelnost, fyzické měřítko |
| M09 | Více projektů, IndexedDB a fallback | Správné uložení a izolace návrhů |
| M10 | Malý, běžný a rozsáhlý dům | Ručně zaznamenat načtení, odezvu editace, FPS, paměť, velikost WASM a export |
| M11 | Selhání načtení WASM či poškozená data | Srozumitelná chyba, žádný zápis po neúspěchu, možnost zálohy |

Výkonnost: nejdříve ručně zaznamenat baseline 1.x na stejném zařízení a prohlížeči, stejných projektech a akcích. Cílem je nezhoršit běžnou odezvu a zvýšit výkon náročných výpočtů; konkrétní toleranci schválit až po měření. Rust sám výkon nezaručuje. Nepředpokládat totožné pixely při různých GPU; porovnávat stavební význam, rozměry a vizuální chyby. Žádná naměřená data dosud nejsou.

## 9. Rizika a návrat

| Riziko | Opatření |
| --- | --- |
| Globální stav a přímé mutace v app.js | inventář, adaptér a příkazy před migrací |
| Ztráta dat nebo změna jednotek | typy délek, round-trip, zálohy a oddělené pilotní úložiště |
| Dvojí autorita JS/Rust | přepínat po operacích, odstranit legacy kód před vydáním |
| Přenos WASM dat a blokování UI | dávky, cache, revize, ruční měření |
| Odchylky geometrie | vlastní stávající algoritmy, referenční projekty a tolerance |
| Závislost na nezralém CAD jádru | žádný SolidCore v 2.0 |
| Chybějící automatické regresní pokrytí | menší PR, revize a důsledná ruční akceptace; zbytkové riziko výslovně přijmout |
| Rozdílné verze hostingu a cache | verzování assetů, ruční build a kontrola SHA |
| Dlouhá migrace a souběžné opravy 1.x | omezení rozsahu, hotfix proces, průběžná integrace |

Před vydáním uchovat poslední stabilní commit/tag 1.x a exporty projektů. Při blokující chybě vrátit nasazení na předchozí schválenou verzi bez přepisování historie; projekty obnovit ze záloh. Pokud 2.0 změní formát, před vydáním ověřit bezpečný downgrade nebo výslovně dokumentovat jeho nemožnost. Neprovádět destruktivní automatickou migraci úložiště.

## 10. Definition of Done pro 2.0.0

- [ ] Všechny položky inventáře mají jasného vlastníka a zachovanou funkční paritu.
- [ ] Rust vlastní veškerou doménovou logiku; JS pouze UI, render, browser I/O a integrační adaptér.
- [ ] Stávající Canvas 2D, WebGL, fallback a PDF zůstávají funkční.
- [ ] Projekty 1.x lze bezpečně otevřít a exportovat; záloha a návrat zdokumentovány.
- [ ] Ruční akceptace M01–M11 zaznamenána; žádná blokující ztráta dat, pád či chyba rozměrů.
- [ ] Výkon a velikost WASM posouzeny proti baseline a schváleny.
- [ ] Bez SolidCore, bez automatizovaných testů a bez nové trvalé větve.
- [ ] Technická a uživatelská dokumentace aktualizována.
- [ ] Vlastník schválil merge do main, tag 2.0.0 a případné nasazení.

## 11. Otevřená rozhodnutí před implementací

Přesné rozdělení crates, build nástroj, tolerance geometrie, výkonnostní limity, způsob ukládání generovaných WASM souborů, inventář současných vad a kompatibilita všech historických JSON variant budou určeny v etapách V2-00 až V2-02. Bez auditu nelze spolehlivě odhadnout dobu vývoje. První doporučený krok po schválení tohoto návrhu je V2-00, nikoli plošný přepis. Tento dokument nezahajuje implementaci ani nemění pravidla testování.
