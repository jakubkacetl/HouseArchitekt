# Cílová architektura HouseArchitektu v Rustu

HouseArchitekt zůstane českým statickým editorem. Výpočty, projekt a výstupy vznikají v prohlížeči. Rust lze sestavit nativně pro ruční ověření funkcí a pro web jako WebAssembly. HTML, CSS a vzhled nástrojů patří do `web/ui/`. Na webu `browser` obslouží DOM, události, Canvas 2D, WebGL včetně náhradního zobrazení, úložiště, soubory a PDF.js. JavaScript zajišťuje spuštění, generované vazby WASM a nezbytné propojení s knihovnami. Původní editor zůstává během přepisu dostupný v `dist/index.html`.

## Směr závislostí

Tabulka určuje povolené přímé závislosti mezi balíčky HouseArchitektu. Závislost směřuje od odběratele k poskytovateli. Balíčky vznikají s implementací své funkce.

| Odběratel | Smí přímo záviset na | Odpovědnost |
| --- | --- | --- |
| `primitives` | Žádném balíčku projektu | Společné jednotky, souřadnice a ID. |
| Doménové balíčky | `primitives` | `architecture`, `lintels`, `structure`, `exterior`, `drywall`, `routes`, `electrical`, `plumbing`, `gas` a `heating` vlastní své typy, příkazy, výpočty a pravidla. |
| `editor` | `primitives` a doménových balíčcích | Sestaví projekt z doménových typů a řídí atomické potvrzení, revize a historii. |
| `serialization` | `primitives`, `editor` a potřebných doménových balíčcích | Načtení, zpětný zápis a normalizace formátu JSON v1. |
| `views`, `reports` | `primitives` a potřebných doménových balíčcích | Půdorys, scéna a řez nebo výkazy, legendy a CSV z předaných dat. |
| `printing` | `primitives`, `views` a `reports` | Měřítko, popisové pole, skladba a dělení listů, zápis PDF. |
| `browser` | Všech výše uvedených balíčcích podle potřeby | Vazby prohlížeče včetně `src/tools/`, `src/storage/` a `src/assets/`. |

V kořeni bude Cargo workspace, pod `crates/` jednotlivé knihovny. Pět knihoven `primitives`, `lintels`, `routes`, `serialization` a `printing` má dohledatelný základ v dřívější [revizi 4e151ea](https://github.com/jakubkacetl/HouseArchitekt/tree/4e151ea207fa3794ae68211b813299d2eaed397c) mimo pracovní větev. T03a je převezme a T03b na nich ověří výpočet. Balíček `drywall` vznikne s prvními výpočty SDK v T20. Pravidla pro příčky a podhledy vlastní `src/partitions/` a `src/ceilings/`. Umístění funkcí uvádí [mapa modulů](MODULY.md).

Každé pravidlo má jednoho vlastníka. Například `lintels` předá společný výsledek pro půdorys, řez, 3D i výkaz. Pro montáž zařízení na plot předá volající vrstva polohu a orientaci podle ID plotu. Tím si oba doménové balíčky zachovají vlastní pravidla bez vzájemného importu. `editor` zajistí potvrzení společné změny, validaci jednotlivých nástrojů volá přes jejich veřejné funkce. Do `primitives` patří pouze skutečně sdílené typy. Při změně rozhraní Astra určí jeho revizi a odběratele. Sol provede změny včetně integrace kódu. Astra zkontroluje směr nových závislostí a převezme doložený výsledek.

### Jak zabránit postupnému růstu jednoho společného souboru

- `lib.rs` zveřejňuje jen potřebné rozhraní. Příkazy, výpočty a kontroly konkrétní funkce zůstávají u nástroje. Přidání typu zásuvky se tak obejde bez nové větve ve společné historii.
- Při souběhu několika funkcí použij konkrétní operaci v `crates/project/editor/src/changes/`. Například při změně plotu žádá o nové polohy zařízení a návrh dotčených konců tras. Pokud by vznikl příliš krátký úsek, zamítne celý návrh. Přímou závislost mezi ploty a elektroinstalací tím není třeba zavádět.
- V T05 až T08 může souborová vrstva pracovat s vlastní přenosovou reprezentací v1. Od T09 ji při importu převádí na projekt. Dokud některá funkce chybí, její data zůstanou přenositelná. Změnu, která by mohla narušit nepřevedenou vazbu, náhled zablokuje a vysvětlí důvod.
- Nový web má vlastní spouštěcí soubor. Při zkoušce lze výsledek čistého výpočtu porovnat s původním editorem na kopii téhož vstupu. Jedna varianta smí mít jediného správce potvrzeného stavu. Změna se nikdy neukládá souběžně přes původní i nové rozhraní.

## Revize, soubory a úložiště

Příkaz obsahuje identifikátor varianty a relace, stabilní ID prvků a očekávanou revizi. `preview` vrátí dočasnou geometrii nebo strukturovanou chybu. `apply` zkontroluje revizi a všechny dotčené prvky, poté změnu potvrdí jako jeden krok historie. Zrušení, odmítnutí a změna bez účinku krok nevytvoří. Potvrzení vrátí novou revizi a dotčená ID. Aktivní podlaží se uloží bez kroku historie. Kamera, výběr a vrstvy se řeší odděleně od geometrie. Při tažení procházejí přes WASM malé příkazy, vykreslování dostává dávky geometrie. Pro 3D slouží typovaná pole. Kamera znovu využije připravenou scénu. O přesunu výpočtů na pozadí pomocí Web Workeru rozhodne měření nákladů na výpočet a přenos.

`serialization` převádí jednotky podle polí. Jádro používá konečné hodnoty `Mm(f64)`, podporuje záporné úrovně a při čtení čísel nezaokrouhluje.

| Pole JSON v1 | Jednotka v souboru |
| --- | --- |
| Souřadnice, výšky podlaží a zdí, `opening.height` a `opening.width`, přesahy překladu, rozteč trámů, `pointHeights`, `mountHeight`, `invert`, `limit` a `leads` smyčky | m |
| `ceiling[].mm`, `floorBase[].mm`, `pocket.clearHeight` a `pocket.clearWidth`, rozteč smyček, průměr potrubí | mm |
| `slope`, `angle`, `underlay.ratio` | %, stupně, m/pixel |

Zachová se `version: 1`, pořadí seznamů, stabilní řetězcová ID, vazby, podklady, fotografie, neznámá pole u jejich vlastníků i rozdíl mezi chybějící hodnotou, `null` a nulou. Výjimky tvoří doložené normalizace, například převod staršího `lintel.position`. Nevyřešený odkaz trasy se uchová s upozorněním a označením neúplného výkazu. Vadný import včetně duplicitního ID a nepodporované verze ponechá otevřený projekt beze změny. U podkladů a fotografií se sdílejí neměnná data snímků historie.

Náhled v T04 pracuje s kopií v paměti. Nepřipojuje se k úložišti a nic do něj nezapisuje. V T10a přibude samostatná databáze IndexedDB `HouseArchitekt-preview` a vlastní předpony klíčů v `localStorage`. Samotná cesta `/rust/` úložiště od původní aplikace neoddělí. Kompatibilitu s databází `HouseArchitekt`, tabulkou `projects` a původními klíči ověř v odděleném profilu nad kopií. V T10b ošetři konflikty. Pro každou variantu zapisuj neměnné snímky v pořadí změn. Ve stejné zapisovací transakci porovnej očekávanou a uloženou revizi. Úspěch potvrď po dokončení transakce a jen pro aktuální relaci. Při konfliktu nabídni novou variantu. Při výpadku IndexedDB se pokus uložit zálohu do `localStorage` pod samostatným klíčem varianty. Pokud selže i záloha, zobraz stav a ponech data dostupná k opakování nebo exportu. Poškozený záznam se zachová pro obnovu.

## Sestavení, přechod a návrat

V T04 nejprve připrav manifest a zámek závislostí pro web. Pak sestav `browser` jako `cdylib` pro `wasm32-unknown-unknown` pomocí `cargo build --locked --release -p browser --target wasm32-unknown-unknown`. Použij připnutý Rust a odpovídající verzi `wasm-bindgen-cli` s `--target web`. Použij zdroje z `web/` a vlastní sdílené ikony, symboly a textury z `assets/`. Vývojové nástroje patří do `tools/`. Sestavení generuj výhradně do `dist/rust/`. Pro start přes HTTP ověř MIME `application/wasm`, studený start a výpadek WASM. Soubory JS a WASM opatři identifikátorem téhož sestavení. PDF.js používej z `../vendor/pdf/` vzhledem k dokumentu pod `/rust/` včetně workeru, písem, map znaků a pomocného WASM.

Od T12 ověř, že rozšíření dveří z 1 000 na 1 100 mm prodlouží oba překlady z 1 300 na 1 400 mm. Půdorys, 3D a řez použijí společnou geometrii. Změnu lze vrátit a zopakovat a exportovanou variantu otevře původní editor. Dělení zdi na 2 325 mm patří do T14. T36b uzamkne commit a otisk sestavení pro K1 až K13 v T37–T40.

Před případným přepnutím hlavního vstupu uchovej ověřené původní sestavení a export JSON. Při chybě vrať vstup na původní sestavení a ponech obě datové kopie. Převzetí vyžaduje doložené kontroly na jednom kandidátovi včetně obousměrného přenosu a návratu. Případné vydání se řídí pravidly repozitáře. V GitHubu i ve zdrojovém repozitáři Sites musí být stejný commit a nasazená verze musí odkazovat na jeho SHA.

## Technické podklady

- [Společné sestavení a zámek závislostí v Cargo](https://doc.rust-lang.org/cargo/reference/workspaces.html)
- [Webový výstup wasm-bindgen](https://wasm-bindgen.github.io/wasm-bindgen/reference/deployment.html)
- [Oddělení úložišť podle původu stránky](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy#cross-origin_data_storage_access) a [transakce IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction)
