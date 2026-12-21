# T02 · Původní editor v prohlížeči

[Blok T02](../bloky/T02.yaml) · [Scénáře K1 až K13](../KONTROLY.md) · [Archivní základ T01](T01.md)

## Revize a vstupy

Výchozí revize `3d2bd5f594416cca9aef462e2c18cb42f6a6ac56` na větvi `feauture/HouseArchitekt-Rust`. Úplný strom `dist/` této revize má podle ověření přes GitHub identifikátor `06cb5880eb2fc55c51c38c91c33fa1ca4de55234`, shodný s T01 včetně `vendor/`. V pracovní kopii se 97 z 97 přítomných souborů mimo `vendor/` shoduje s revizí. Všech 16 položek HTML, CSS a JavaScriptu z `evidence/dist.sha256` má shodné otisky. Samostatný výřez `dist/` bez `vendor/` má strom `3dc3a06671342ab5e8c6279d800a8e9da05190c4`. Do dočasné kopie pro zkoušku PDF byly z této revize doplněny `vendor/pdf/pdf.min.mjs` a `vendor/pdf/pdf.worker.min.mjs`.

| Vstup | Obnovení | Bajty | Podlaží | Zdi | Otvory | Prvky sítí | SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| A | Čerstvá kopie [`dum-v1.json`](dum-v1.json) | 6 885 | 3 | 12 | 2 | 5 | `f1f5b114127369efe9574d40560cf8da2f4e1582c015f3e0b15e95f570ccb16e` |
| B | `inputs/qa.json` z T01, archivní vzorek domu s více profesemi a okruhy | 34 927 | 3 | 20 | 11 | 54 | `47fd838a2167ed15dee2d9d790bf85a23be86d333d2e9e755654bab5b11cc5e3` |
| C | `inputs/legacy-underlay.json` z T01, archivní odvozenina `inputs/legacy.json` s umělým rastrovým podkladem | 22 044 | 3 | 15 | 14 | 2 | `d1101aeebe17eeb6e8c00f280c6b7ca1b199dffe57b2f6f418c9477bdea97d2e` |

B a C jsou dostupné v původním balíčku `HouseArchitekt-Rust-T01.zip` (SHA-256 `e4f3107d61f813181470be2a7f1ee87547e820d4ccc7e3397721a3045ae113c8`). Kopie mají shodné otisky z `SHA256SUMS`. Všechny tři soubory mají `version: 1`. Počty jsou součty přes všechna podlaží z `floors[].walls`, `floors[].walls[].openings` a `floors[].installations`. C obsahuje dva bodové prvky sítí. Pro zkoušku snímku v C je proto potřeba do pracovní varianty nejdřív přidat trasu.

## Dostupnost prohlížeče

Měřicí prostředí Linux x86_64, Python 3.12.16, Playwright 1.62.0. `/usr/bin/chromium --version` skončil kódem 127 s chybějícím souborem `/usr/lib/chromium/chromium`. Pět pokusů oficiálního instalátoru Playwright o stažení Chrome for Testing 151.0.7922.34 skončilo HTTP 403. Místní HTTP server ve stejném procesu vrátil na `127.0.0.1` nezměněný `index.html` s kódem 200 a 17 029 B. Cloudový prohlížeč běží na jiném hostu a připojení k `127.0.0.1` odmítl. Místní Xorg pro WebKitGTK nevytvořil socket. Slicer s QtWebEngine nemá vlastní platformu `offscreen`. Se systémovým pluginem se Slicer spustil s hlášením o vypnutém sandboxu bez přidání přepínače nebo proměnné, která by sandbox vypínala a se selháním OpenGL. Tento běh byl vyřazen. Verze funkčního měřicího prohlížeče, gesta a časy zůstávají nedoložené.

| Kontrola | Stav | Otevřený scénář |
| --- | --- | --- |
| K1 | UNVERIFIED | Import A, uložení varianty, stažení JSON a opětovné otevření. Ověřit přízemí, úrovně, skladbu stropu a přesnost polohy okna. |
| K2 | UNVERIFIED | A v přízemí. Výška `lintel-2` 180 mm, šířka dveří 1 100 mm, dvakrát Zpět a dvakrát Znovu. |
| K8 | UNVERIFIED | A v přízemí. Posun svislého úseku `cable-g` o 200 mm, vložení bodu pravým klikem, návrat, kontrola konců a vazby mezi podlažími. |
| K11 | UNVERIFIED | Změny podlaží, stropy, sítě, otáčení, posun pravým tlačítkem, řez a náhradní pohled bez WebGL. |
| K12 | UNVERIFIED | Úprava překladu z K2, vložení a kalibrace PDF podkladu, kompletní výkresy, řez Y v 50 %, dělení A2 na A4 a poznámka s verzí. Samostatně změřit PDF a fyzický tisk při 100 %. |
| K13 | UNVERIFIED | Pět běhů na A, B i C, 30 sekund tažení, 30 sekund otáčení, objem stažených souborů, špička paměti, export a znovuotevření zálohy. Selhání WASM je mimo rozsah T02. |

## Umělé přílohy a obnovení C+

| Soubor | Obsah | SHA-256 |
| --- | --- | --- |
| [`t02-kalibrace.pdf`](synthetic/t02-kalibrace.pdf) | A4 na šířku, jedna strana. Středy značek (65, 105) a (185, 105) mm od levého dolního rohu. Rozteč 120 mm odpovídá 6 000 mm při 1 : 50. PDF ověřeno pomocí `pdfinfo` a vykresleno přes Poppler. | `bb742cb10b8d5046efc10b93640531603ea40531f0be8c8cd3db559727849ef9` |
| [`t02-snimek-trasy.png`](synthetic/t02-snimek-trasy.png) | Umělý obrázek trasy na mřížce, 240 × 160 px. | `69a482f6efb31301de33bb399dc6cfa6d69269f9a6e3108c6abd3e4987493317` |

C+ je pracovní odvozenina pro zkoušku staršího projektu s podkladem a přílohou u trasy. Přidává jediný kabel s umělým obrázkem v přízemí, ostatní data zůstávají významově shodná. Soubory A, B, C a C+ prošly funkcí `validProject` z výchozího editoru v Node.js s náhradami prohlížeče. U C+ byl navíc ověřen jediný přidaný objekt a úplná shoda vloženého PNG. Otevření projektu a zobrazení snímku v prohlížeči zůstávají `UNVERIFIED`.

V rozbaleném balíčku T01 spusť nejprve `sha256sum -c SHA256SUMS`. V kořeni ověřené kopie repozitáře má `git rev-parse HEAD:dist` vrátit výše uvedený otisk úplného stromu. Z čerstvé kopie `inputs/legacy-underlay.json` vytvoř `C-plus.json` tímto postupem. `T01` nastav na absolutní cestu rozbaleného balíčku a `HA_WORK` na samostatnou dočasnou složku pro neveřejné pracovní soubory.

```sh
python - "$T01/inputs/legacy-underlay.json" docs/rust/reference/synthetic/t02-snimek-trasy.png "$HA_WORK/C-plus.json" <<'PY'
import base64
import json
from pathlib import Path
import sys

original, image, variant = map(Path, sys.argv[1:])
assert original.resolve() != variant.resolve()
data = json.loads(original.read_text(encoding='utf-8'))
floor = next(f for f in data['floors'] if f['z'] == 0)
photo = 'data:image/png;base64,' + base64.b64encode(image.read_bytes()).decode('ascii')
floor['installations'].append({
    'id': 't02-c-synthetic-cable',
    'name': 'T02 zkušební kabel',
    'system': 'electricity',
    'type': 'cable',
    'points': [{'x': x, 'y': y} for x, y in ((1, 1), (2, 1), (2, 2), (3, 2))],
    'record': {'photo': photo, 'note': 'T02 umělý snímek',
               'cornerDistance': None, 'floorHeight': None},
})
variant.write_bytes((json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8'))
PY
sha256sum "$HA_WORK/C-plus.json"
```

Výsledný C+ má 18 167 B, tři podlaží, 15 zdí, 14 otvorů, tři prvky sítí a SHA-256 `6348cc0ed609d04ee3943fc2450f5312a36ad21e764078b33fa8448df18bda51`. Pro studený start, import, první 3D a export použij původní C. Pro 30sekundové tažení kabelu na vzorku C použij navíc C+ a v porovnání T40 dodrž pro každou metriku stejnou variantu. Totéž platí pro ověření obrázku přes **Skutečné provedení** a jeho zachování po exportu a importu JSON.

## Opakování měření

1. Zkopíruj úplný `dist/` ověřené revize včetně `vendor/` do pracovní složky. Z této kopie spusť místní HTTP server, například `python -m http.server 8765 --bind 127.0.0.1 --directory "$HA_WORK/dist"`. V prohlížeči na stejném stroji otevři `http://127.0.0.1:8765/`. Zaznamenej verzi prohlížeče, režim spuštění, systém, rozlišení plochy, poměr fyzických pixelů a dostupnost GPU. Pro opakování je navržena plocha 1 440 × 1 000 CSS px a měřítko zařízení 1. Při změně stroje přeměř původní verzi i Rust.
2. Pro všech 15 běhů vytvoř samostatný čistý profil. Od navigace měř čas do prvního vykresleného půdorysu a odemčených ovládacích prvků **Projekt** a název projektu. Přenos dat urči součtem `transferSize` navigace a zdrojů do stejného okamžiku. Používej čerstvý profil i kvůli HTTP cache, IndexedDB a `localStorage`.
3. V nabídce **Projekt** zvol **Načíst soubor JSON**. Import měř od potvrzení **Načíst** do vykreslení prvního snímku importovaného projektu. Zvol přízemí, **Půdorys 2D** a **Všechny stavy**. První 3D měř od kliknutí na **Model 3D** do prvního snímku modelu. Použij stejný výběr podlaží a vrstvy pro každý běh. Zaznamenej, zda se vykreslil WebGL nebo náhradní pohled.
4. Pro výkon exportu ve stejném stavu 2D zvol **Stáhnout kompletní výkresy (PDF)**, A3, přizpůsobení listu, bez dělení. Měř od potvrzení do dokončení stažení. Ulož velikost PDF a nejvyšší součet RSS procesů měřeného profilu vzorkovaný každých 50 ms po dobu exportu. Uvedená metrika zahrnuje sdílené stránky v RSS jednotlivých procesů, proto ji měř stejnou metodou v obou verzích. Uchovej všech pět časů a medián pro každý vstup a metriku.
5. V otevřeném půdorysu při přiblížení 100 % zaznamenej dvě souřadnice cílového vnitřního úseku a opakovaně táhni mezi nimi kolmo k úseku 30 sekund. V režimu 3D se stejnou konfigurací otáčej 30 sekund levým tlačítkem uvnitř plátna. Pro každý vzorek zaznamenej jednotlivé prodlevy mezi sousedními voláními `requestAnimationFrame` během každého gesta a urči jejich 95. percentil. Uchovej vstup, souřadnice, délku posunu, četnost událostí a stav 2D nebo 3D pro opakování. Tento postup zatím nemá naměřené hodnoty.
6. Pro výkresy A po první změně z K2 vlož stránku 1 z `t02-kalibrace.pdf` v dialogu **Podklad**. Zvol **Nastavit měřítko**, klikni na středy obou značek a zadej skutečnou vzdálenost 6 000 mm. Exportuj kompletní výkresy a **Stáhnout řez budovy (PDF)** podél Y v 50 % s překlady. Zvol 1 : 50, u dalšího exportu A2 s dělením na A4, a zadej umělou poznámku `T02 kalibrace` a verzi `T02-01`. Digitální odměření kóty a překryvu se zaznamená se skutečnou přesností nástroje. Kontrola fyzického tisku při 100 % potřebuje samostatné měření na papíru.

## Ukázky archivních výkresů

V `evidence/measure.pdf` z T01 je devět stran A3 na šířku. Byly ověřeny rozměry stránek 1 190,55 × 841,89 bodu a vykresleny strany 4 až 6 při 60 dpi. Vznikly v T01 exportem z Node.js nad A po úpravě překladu, rozšíření dveří na 1 100 mm a posunu kabelu. Popisové pole těchto listů uvádí grafické měřítko.

| Strana | Pozorování v archivním PDF |
| --- | --- |
| 4 · Půdorys přízemí | Kóta 6 000 mm pod půdorysem, samostatné grafické měřítko a popisové pole vpravo dole. |
| 5 · Trámy a překlady přízemí | Společný popisek nad otvorem se dvěma rozměry překladu 1 400 × 100 × 160 a 1 400 × 100 × 180 mm a se spřažením S1 se třemi závitovými tyčemi. |
| 6 · Elektroinstalace přízemí | Trasa E1 s napojením na sklep a jeho značkou, zásuvka, legenda sítí a popisové pole. |

Řez Y, listy v měřítku 1 : 50 s dělením A2 na A4, fyzický tisk a export z prohlížeče zůstávají otevřené.
