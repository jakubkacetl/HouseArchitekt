# Technická dokumentace HouseArchitektu

HouseArchitekt je statická webová aplikace. Editace, vykreslování, ukládání návrhu, načítání podkladů i tvorba PDF probíhají v prohlížeči. Aplikace nemá vlastní aplikační API ani serverovou databázi návrhů.

## Místní spuštění

V kořeni repozitáře spusť HTTP server, který zpřístupní adresář `dist`:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Přejdi na [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Soubor `dist/index.html` načítá skripty v určeném pořadí. PDF.js a jeho doprovodné soubory jsou součástí repozitáře. Při změnách ve skriptech nebo stylech zkontroluj odkazy v HTML včetně parametrů verzí používaných pro obnovu mezipaměti.

## Struktura zdrojů

| Soubor | Odpovědnost |
| --- | --- |
| [`index.html`](../dist/index.html), [`style.css`](../dist/style.css) | Rozložení editoru, nabídky, vrstvy, dialogy a styly |
| [`app.js`](../dist/app.js) | Stav projektu, ovládání editoru, výběr, kóty, historie změn, vykreslení 2D a 3D, validace projektu |
| [`architecture.js`](../dist/architecture.js), [`building-options.js`](../dist/building-options.js) | Geometrie stěn a otvorů, styky stěn, komíny, místnosti, nastavení dveří a rastru příček |
| [`structure.js`](../dist/structure.js), [`ceiling-design.js`](../dist/ceiling-design.js) | Trámy, překlady a návrh SDK podhledu |
| [`planning.js`](../dist/planning.js) | Fáze rekonstrukce, detekce místností a výpočty topných ploch podle místnosti |
| [`fences.js`](../dist/fences.js), [`outdoor.js`](../dist/outdoor.js) | Ploty, brány, branky, montáž zařízení k plotu a venkovní plochy |
| [`installations.js`](../dist/installations.js), [`installation-model.js`](../dist/installation-model.js) | Typy sítí, trasy, značky, legendy, výpočet smyček a geometrie instalací ve 3D |
| [`network-review.js`](../dist/network-review.js), [`project-tools.js`](../dist/project-tools.js) | Kontroly sítí, okruhy, soupis materiálu, uložení více projektů, podklady a záznam skutečného provedení |
| [`print.js`](../dist/print.js), [`print-section.js`](../dist/print-section.js) | Tisk a PDF, popisové pole, legendy a řez A–A |
| [`vendor/pdf/`](../dist/vendor/pdf/) | Přibalené PDF.js pro vykreslení stránky podkladu |

Půdorys používá Canvas 2D. Pro model aplikace zkouší WebGL a při jeho nedostupnosti nebo ztrátě kontextu umí použít vykreslení přes Canvas 2D. PDF výkresy jsou složené z rastrových listů. Ve 2D lze zachovat zvolené fyzické měřítko při tisku ve skutečné velikosti.

## Vývojová větev Rustu

Přepis probíhá na větvi [`feauture/HouseArchitekt-Rust`](https://github.com/jakubkacetl/HouseArchitekt/tree/feauture/HouseArchitekt-Rust) podle [pravidel repozitáře](../AGENTS.md), [návodu](rust/START.md) a [uloženého stavu](rust/stav.yaml). Kartu spouští výslovné zadání, které řídí jeden GPT-6.3 Astra `medium` s pracovníky GPT-6.2 Sol `medium`. Běžnou opravu řeš v příslušných zdrojích přímo podle [mapy modulů](rust/MODULY.md).

Cílové členění zahrnuje 17 balíčků pod [crates/](../crates/README.md). Skupina `crates/building/` obsahuje `architecture`, `lintels`, `structure`, `exterior` a `drywall`. Příčky a podhledy mají v `drywall` vlastní `src/partitions/` a `src/ceilings/`. Společné vlastní ikony, symboly a textury patří do [assets/](../assets/README.md), vývojové nástroje do [tools/](../tools/README.md). Sestavení přepisu generuje pouze `dist/rust/`.

Elektro v [T24](rust/bloky/T24.yaml) používá název `electrical` ve všech vrstvách. Uspořádání cest zachovává klíče projektu a původní JavaScript.

| Vrstva | Umístění |
| --- | --- |
| Doménová pravidla | `crates/systems/electrical/src/circuits.rs`, `devices.rs` a `connections.rs` |
| Ovládání v prohlížeči | `crates/browser/src/tools/electrical/` |
| Zobrazení | `crates/output/views/src/electrical/` |
| Vzhled a ovládací prvky | `web/ui/electrical/` podle [členění webového rozhraní](../web/ui/README.md) |

V doménovém balíčku přidej `model.rs`, `commands.rs`, `validation.rs` a `geometry.rs`, pokud je potřebuješ. Společný `lib.rs` upravuje integrátor. Pravidlo elektroinstalace má jediného vlastníka v doméně. Ovládání i zobrazení používají jeho výstup přes veřejné rozhraní.

## Data, rozměry a změny

- Export JSON používá formát s `version: 1`. V kořeni projektu jsou mimo jiné `name`, `floors` a `active` (ID vybraného podlaží). Podlaží uchovává úroveň `z`, světlou výšku `height`, zdi, kóty, skladby, schodiště a případné instalace.
- Délková pole editoru jsou v milimetrech. V geometrii a uloženém JSONu jsou souřadnice a řada rozměrů v metrech. U polí jako `ceiling[].mm` a rozteče podlahových smyček se přímo ukládají milimetry. Při změně formátu ověř jednotku konkrétního pole v jeho čtecí a validační funkci.
- Propojení trasy do vyššího podlaží používá odkaz na ID trasy a vybraný koncový bod. Odkaz musí směřovat do stejné sítě. U změn práce s podlažími nebo trasami ověř platnost vazeb i po exportu a následném importu.
- `project-tools.js` ukládá více projektů do IndexedDB (`HouseArchitekt`, tabulka `projects`). ID otevřeného projektu uchovává v `localStorage`. Jestliže IndexedDB selže, aplikace zkusí uložit jeden aktuální projekt do `localStorage`. Viditelnost vrstev se ukládá odděleně.
- `commit(change)` v `app.js` zaznamenává stav pro **Zpět**, invaliduje odvozenou geometrii, uloží projekt a obnoví editor. U formátu projektu ověř, že starší platné exporty projdou přes `validProject` i po změně.

## Ověření změn

Repozitář nemá vlastní definici sestavení. Automatické testování je vypnuto v celém projektu. Pro základní ruční syntaktickou kontrolu s Node.js lze na výslovný požadavek spustit:

```sh
for file in dist/*.js; do node --check "$file" || exit 1; done
```

Po spuštění aplikace přes HTTP lze změnu ověřit na ukázkovém domě nebo samostatné variantě:

1. Ve 2D nakresli stěnu, vlož okno a okótuj jeho šířku i tloušťku stěny. Ověř přichycení obou bodů, chování se Shiftem a pravý klik.
2. Přidej trasu mezi dvěma prvky. Vlož bod pravým kliknutím v režimu **Výběr**, posuň úsek a zkontroluj propojení tras v sousedních podlažích.
3. V modelu zkontroluj aktivní podlaží, zobrazení všech podlaží, stropy, vrstvy a řez. Uprav rozměr ve 2D a ověř jeho promítnutí do 3D.
4. Exportuj JSON, otevři ho jako další projekt a zkontroluj rozměry a propojení. Stáhni kompletní PDF a samostatný řez A–A. Ověř popisové pole a legendu u listu sítí.

## Verzování a nasazení

[GitHub `jakubkacetl/HouseArchitekt`](https://github.com/jakubkacetl/HouseArchitekt) je hlavní repozitář. Před úpravou si ověř aktuální stav zadané cílové větve. Pro plánovaný přepis do Rustu použij `feauture/HouseArchitekt-Rust`. Každá verze má vlastní commit podle [pokynů repozitáře](../AGENTS.md).

Při vydání aplikace do ChatGPT Sites použij stejný commit jako na GitHubu. [Konfigurace nasazení](../.openai/hosting.json) určuje statický adresář `dist`. Po nasazení ověř, že uložená verze Sites odkazuje na SHA vydaného commitu.

[Zpět na README](../README.md)
