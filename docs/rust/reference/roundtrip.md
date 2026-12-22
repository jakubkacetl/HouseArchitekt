# T08 · Obousměrný přenos JSON v1

[Karta T08](../bloky/T08.yaml) · [K1 a K4](../KONTROLY.md) · [Převod starších dat v T07](../protokoly/T07.md)

Rozhraní **T08-v1** nabízí `serialization::v1::encode::to_json(&WorkingProject) -> Result<String, EncodeError>`. Zápis ověří zachovaný zdroj, použije jeho jednotky a vrátí kompaktní JSON v1, pokud výstup splňuje stejný limit 80 000 000 bajtů jako import. Pracovní rozměry v mm se při zápisu nepřevádějí. Výstup obsahuje podklady, fotografie, původní pořadí seznamů, neznámé klíče a vazby včetně nevyřešených cílů. Upozornění se po načtení znovu odvodí z vazeb. [Zápis](../../../crates/project/serialization/src/v1/encode/mod.rs) · [Načtení](../../../crates/project/serialization/src/v1/decode/mod.rs)

## Vstupy

Všechny varianty vznikly kopií referenčního domu, SHA-256 `f1f5b114127369efe9574d40560cf8da2f4e1582c015f3e0b15e95f570ccb16e`. Varianty ukládej jako kompaktní UTF-8 bez koncového odřádkování. K reprodukci otisků zachovej pořadí klíčů ve vstupu a v Pythonu použij `json.dumps(data, ensure_ascii=False, separators=(',', ':'))`. [Referenční dům](dum-v1.json)

1. **Podklad a vazba.** Do `ground.underlay` vlož klíče `image`, `origin: {"x":0.125,"y":-0.025}`, `ratio: 0.025`, `opacity: 0.45`, `locked: false`, `visible: false` a `futureUnderlay: {"flags":[false,null],"name":"podklad"}` v tomto pořadí. Do `cable-g.record` vlož `photo`, `note: "Zkušební kontrola"`, `cornerDistance: null`, `floorHeight: 0` a `futureRecord: {"revision":7}`. Do `image` i `photo` ulož stejný řetězec `data:image/png;base64,` následovaný Base64 obsahem snímku. PNG má 717 bajtů a SHA-256 `69a482f6efb31301de33bb399dc6cfa6d69269f9a6e3108c6abd3e4987493317`. Do `cable-g` přidej `pointHeights: [null,0,0.125,null]`. V `cable-b.endLink` nahraď `id` za `cable-missing`. Do `door-1` přidej `futureOpening: {"code":9007199254740991,"fraction":0.125,"list":[0,null,false,{"state":"zůstává"}]}` a `lintelLabelHidden: false`. Na `ground-w1` nastav `height: null` a na `ground-w2` ji ponech vynechanou. [Syntetický PNG snímek](synthetic/t02-snimek-trasy.png)
2. **Stará poloha.** V odvozené kopii první varianty nahraď `bearingStart` a `bearingEnd` překladu `lintel-1` objektem `"position":{"start":2.35,"length":1.3,"bottom":2.05}`.
3. **Stará poloha s rozšířením.** V předchozí kopii doplň do `position` klíč `"futurePosition":{"flags":[0,null]}` a přímo do textu JSON vlož kořenový člen `"futureNumbers":{"large":9007199254740993123456789,"fraction":0.1234567890123456789012345}`.
4. **Hrana tolerance.** V kopii staré polohy z kroku 2 změň `position.start` na `-0.00001` a `position.length` na `3.65001`. Vyrob dvě další kopie. V jedné změň ID `cable-g` na `door-1`. Ve druhé změň `version` na `2`.

| Vstup | Bajty | SHA-256 |
| --- | ---: | --- |
| Podklad a vazba | 5 818 | `97dd017ebff3f4be31047c627fec1f0bf113e2f28fd6771a6aa53a633998b65b` |
| Stará poloha | 5 833 | `0005e85e60435d6faaa6e40aa03cf278d82aac528c3bdc8e3854902641db057f` |
| Stará poloha s rozšířením | 5 960 | `0b7925977a1a0c413e46b85f2497ef4e4ba8676ba1b674223b22402fbb6bd6c5` |
| Hrana tolerance | 5 839 | `9a0df040e69ffcc4e491de086bee7a5dc472bf5597a4ecc97debd4050d19e356` |

## Ruční kontrola

Ověření proběhlo s Rustem a Cargo 1.85.1, Chromium 156.0.8078.79 a původním editorem servírovaným z `dist/`. V čistých profilech se použily skutečné akce **Načíst soubor JSON**, **Načíst** a **Stáhnout projekt JSON**. V obou směrech se porovnaly celé stromy JSON v Pythonu 3.12.14 s `parse_float=Decimal, parse_int=Decimal`. Porovnání respektovalo pořadí prvků v polích. Číselné hodnoty porovnalo před zaokrouhlením a ignorovalo pořadí klíčů a mezery. [Spuštění původní aplikace](../../technicka-dokumentace.md) · [Původní import a export](../../../dist/app.js)

1. Načti kopii pomocí `decode::from_json`, zapiš přes `encode::to_json` a načti výstup v původním editoru. Stáhni soubor a znovu jej načti a zapiš v Rustu. Porovnej pracovní kopii se znovu otevřeným vlastním výstupem Rustu a celý JSON s výstupem z JS.
2. V čistém profilu otevři původní kopii nejdřív v JS a stáhni ji. Převeď stažený soubor přes dekodér a enkodér Rustu, otevři jej znovu v JS a stáhni. Pro kontrolu chování JS otevři znovu první stažený soubor bez průchodu Rustem.
3. Načti neplatné varianty při otevřené platné variantě s podkladem. V Rustu ověř `DecodeError::Validation(ValidationError::DuplicateId)` a `DecodeError::UnsupportedVersion(2)` a porovnej předchozí pracovní kopii s jejím klonem. V JS po každém odmítnutí stáhni otevřený projekt a porovnej jej po bajtech s posledním úspěšným stažením.

| Kontrola | Výsledek |
| --- | --- |
| K1 · referenční dům v obou směrech | `PASS` · Celý JSON souhlasí. Aktivní bylo přízemí. Úrovně byly −2 600, 0 a 3 000 mm, strop nad sklepem měl 160 + 40 mm a `window-1.offset` zůstal 3,00025 m, tedy 3 000,25 mm. |
| K1 a K4 · podklad, cizí pole a vazba v obou směrech | `PASS` · Celý JSON souhlasí včetně obou PNG řetězců, `null`, vynechaných polí a cizího pole v otvoru. Zůstal odkaz `cable-b.endLink` na `cable-missing.start`. Rust po každém otevření vydal jedno upozornění na nevyřešený cíl a označil výkazy za neúplné. |
| K4 · stará poloha v obou směrech | `PASS` · Obě uložení byla 150 mm, cizí pole v otvoru i odkazy zůstaly zachované a celý JSON souhlasil po očekávaném převodu `position`. |
| K4 · stará poloha s rozšířením | `PASS` v Rustu. Při průchodu JS zmizelo `position.futurePosition` s celým objektem `position` a dvě dlouhá čísla se změnila podle přesnosti `Number`. Hodnoty ve staženém souboru byly `9.007199254740993e+24` a `0.12345678901234568`. Při přímém JS → JS nastaly stejné změny. Uložení, rozměry, cizí pole v otvoru, přílohy a vazba souhlasily. |
| K4 · hrana tolerance | `PASS` pro Rust → JS → Rust. Rust posunul jen `bearingStart` o 10⁻⁹ m dovnitř na 2,500009999 m. `bearingEnd` zůstal 0,15 m. Samotný JS původní starý vstup otevřel, jeho vlastní export s `bearingStart: 2.50001` při opětovném otevření odmítl. |
| K4 · fatální vstup | `PASS` · Duplicitní ID i verze 2 byly odmítnuty. Předchozí pracovní kopie v Rustu byla shodná s klonem a stažené soubory v JS byly před a po odmítnutí totožné po bajtech. |

T07 odstranil prostou `position` i tam, kde zpětně dopočtený začátek překladu po zaokrouhlení skončil mimo toleranci 0,00001 m. Normalizace T08 používá při kontrole stejnou geometrii jako validátor. Na hranici koriguje jen dotčené uložení. Pokud uložení a výškový posun nedávají platnou geometrii, zachová platnou starší polohu. Objekt `position` s rozšířením se zachovává u překladu v Rustu. Původní JS při importu objekt maže a čísla zpracovává jako `Number`. [Normalizace](../../../crates/project/serialization/src/v1/legacy/mod.rs) · [Validace](../../../crates/project/serialization/src/v1/validate/structure.rs) · [Původní normalizace v JS](../../../dist/structure.js)

Asymetrická kopie podle T07 měla při opětovném čtení v Rustu shodný zdroj i pracovní kopii. Při výšce zdi 2,15 m, poloze `{"start":2.3,"length":1.35,"bottom":1.95,"futurePosition":{"flags":[0,null]}}` a druhém překladu s `bottomOffset: -0.1` zůstala uložení 200 a 150 mm, posun prvního překladu −100 mm v toleranci a vnořené rozšíření u svého vlastníka. [Scénář T07](../protokoly/T07.md#k4-v-rozsahu-t07)

Limit byl ověřen platným kompaktním vstupem o 80 000 000 bajtech s jedním prázdným podlažím a textem v neznámém kořenovém klíči. Při zápisu se dvě celočíselně zapsané známé délky `z: 0` a `height: 3` zapsaly jako `0.0` a `3.0`. Zápis odmítl soubor po překročení limitu a zachoval pracovní kopii. Vstup o 80 000 001 bajtech odmítl i dekodér.

| Vstup | SHA-256 prvního zápisu v Rustu | SHA-256 zápisu v Rustu po průchodu JS |
| --- | --- | --- |
| Referenční dům | `1fdc0b79eca9bc8ab04420f6d9375a617a19cb48187429435fe5a063efe507cc` | `1fdc0b79eca9bc8ab04420f6d9375a617a19cb48187429435fe5a063efe507cc` |
| Podklad a vazba, stará poloha | `4d34ca868cf1712907d1014dca7bc077edd4df2de20f9dc726b55ac971a69bdf` | `4d34ca868cf1712907d1014dca7bc077edd4df2de20f9dc726b55ac971a69bdf` |
| Stará poloha s rozšířením | `c7399542e4c8b0c1cf9b932b0a31ee359d02dd5a4b94bee53a577c29154ce1b7` | `9f1f6b743028447790691d51d42fb64bbf4215a90c6d42077aa7ef4b2f1c56dc` |
| Hrana tolerance | `bbac0dc3d1c5af4167ef3ef8f48af175468bd2ce2d892318aa2f3ccdf22ab5b6` | `bbac0dc3d1c5af4167ef3ef8f48af175468bd2ce2d892318aa2f3ccdf22ab5b6` |

K1 zde pokrývá přenos souborů. Uložení varianty v rozhraní patří do T12. [Karta T12](../bloky/T12.yaml)
