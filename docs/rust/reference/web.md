# T02 · Původní editor v prohlížeči

[Blok T02](../bloky/T02.yaml) · [Scénáře K1 až K13](../KONTROLY.md) · [Archivní základ T01](T01.md)

## Revize a vstupy

Měřená revize `e34d0414c3ceff95e332e67ad2ece94437e439bc` na větvi `feauture/HouseArchitekt-Rust`. Z příkazu `git rev-parse HEAD:dist` vyšel strom `06cb5880eb2fc55c51c38c91c33fa1ca4de55234`, shodný s T01 včetně `vendor/`. Server obsluhoval všech 214 souborů z výřezu `git archive HEAD dist` s původním HTML, CSS, JavaScriptem a PDF.js.

| Vstup | Obnovení | Bajty | Podlaží | Zdi | Otvory | Prvky sítí | SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| A | Čerstvá kopie [`dum-v1.json`](dum-v1.json) | 6 885 | 3 | 12 | 2 | 5 | `f1f5b114127369efe9574d40560cf8da2f4e1582c015f3e0b15e95f570ccb16e` |
| B | Náhradní umělý vzorek [`t02-b-site.json`](synthetic/t02-b-site.json) | 15 302 | 3 | 12 | 2 | 17 | `eb2efdad38e08c95159f498dbdb5b4d9a4978c7d195ba1a73cd279dac3fceafa` |
| C | Náhradní umělý vzorek [`t02-c-podklad.json`](synthetic/t02-c-podklad.json) | 10 654 | 3 | 12 | 2 | 5 | `1aebf6a78101279f37a1cc1cc5902305959b077a10b37c8ce2978c106bedee60` |

Původní balíček T01 nebyl pro tento běh dostupný. B přidává k A dvanáct tras. Má čtyři trasy elektro v okruzích E1, E2 a E3 a po dvou trasách vody, odpadu, plynu, radiátorů a podlahového topení. Prostup `cable-b.endLink` do přízemí zůstává zachovaný. C zachovává geometrii A a u `lintel-1` používá starší objekt `position` podle K4. V přízemí používá umělý PNG jako viditelný podklad o rozměrech 6 × 4 m a u `cable-g` jako snímek skutečného provedení. C se používá ve stejné podobě pro všechny metriky a lze na něm přímo táhnout prostředním úsekem `cable-g`. Pro porovnání v T40 použij tuto trojici souborů.

Archivní otisky vstupů T01 pro dohledání původu jsou `47fd838a2167ed15dee2d9d790bf85a23be86d333d2e9e755654bab5b11cc5e3` pro `inputs/qa.json` a `d1101aeebe17eeb6e8c00f280c6b7ca1b199dffe57b2f6f418c9477bdea97d2e` pro `inputs/legacy-underlay.json`. Balíček `HouseArchitekt-Rust-T01.zip` měl SHA-256 `e4f3107d61f813181470be2a7f1ee87547e820d4ccc7e3397721a3045ae113c8`.

## Dostupnost prohlížeče

Předchozí pokus v jiném prostředí skončil před měřením na chybějící binárce Chromium a HTTP 403 při stažení Playwright. Pro tento běh obsloužil Python HTTP server výřez `dist/` na `127.0.0.1:8765`. Měřilo se v Chromium 156.0.8078.79 v režimu headless se zapnutým SwiftShader a v Playwright 1.62.0. Debian 13.7 na Linuxu 6.18.64 x86_64 má v prostředí tři dostupná virtuální CPU AMD EPYC 9V74. Plocha prohlížeče byla 1 440 × 1 000 CSS px a poměr pixelů 1. WebGL běželo softwarově přes ANGLE a Vulkan 1.3.0 se SwiftShader. Výsledek proto popisuje tuto konfiguraci.

## Umělé přílohy

| Soubor | Obsah | SHA-256 |
| --- | --- | --- |
| [`t02-kalibrace.pdf`](synthetic/t02-kalibrace.pdf) | A4 na šířku, jedna strana. Středy značek (65, 105) a (185, 105) mm od levého dolního rohu. Rozteč 120 mm odpovídá 6 000 mm při 1 : 50. PDF ověřeno pomocí `pdfinfo` a vykresleno přes Poppler. | `bb742cb10b8d5046efc10b93640531603ea40531f0be8c8cd3db559727849ef9` |
| [`t02-snimek-trasy.png`](synthetic/t02-snimek-trasy.png) | Umělý obrázek trasy na mřížce, 240 × 160 px. | `69a482f6efb31301de33bb399dc6cfa6d69269f9a6e3108c6abd3e4987493317` |

## Opakování měření

1. Zkopíruj úplný `dist/` ověřené revize včetně `vendor/` do pracovní složky. Z této kopie spusť místní HTTP server, například `python -m http.server 8765 --bind 127.0.0.1 --directory "$HA_WORK/dist"`. V prohlížeči na stejném stroji otevři `http://127.0.0.1:8765/`. Zaznamenej verzi prohlížeče, režim spuštění, systém, rozlišení plochy, poměr fyzických pixelů a dostupnost GPU. Pro opakování je navržena plocha 1 440 × 1 000 CSS px a měřítko zařízení 1. Při změně stroje přeměř původní verzi i Rust.
2. Pro všech 15 běhů vytvoř samostatný čistý profil. Od navigace měř čas do prvního vykresleného půdorysu a odemčených ovládacích prvků **Projekt** a název projektu. Přenos dat urči součtem `transferSize` navigace a zdrojů do stejného okamžiku. Používej čerstvý profil i kvůli HTTP cache, IndexedDB a `localStorage`.
3. V nabídce **Projekt** zvol **Načíst soubor JSON**. Import měř od potvrzení **Načíst** do vykreslení prvního snímku importovaného projektu. Zvol přízemí, **Půdorys 2D** a **Všechny stavy**. První 3D měř od kliknutí na **Model 3D** do prvního snímku modelu. Použij stejný výběr podlaží a vrstvy pro každý běh. Zaznamenej, zda se vykreslil WebGL nebo náhradní pohled.
4. Pro výkon exportu ve stejném stavu 2D zvol **Stáhnout kompletní výkresy (PDF)**, A3, přizpůsobení listu, bez dělení. Měř od potvrzení do dokončení stažení. Ulož velikost PDF a nejvyšší součet RSS procesů měřeného profilu vzorkovaný každých 50 ms po dobu exportu. Uvedená metrika zahrnuje sdílené stránky v RSS jednotlivých procesů, proto ji měř stejnou metodou v obou verzích. Uchovej všech pět časů a medián pro každý vstup a metriku.
5. V otevřeném půdorysu při přiblížení 100 % zaznamenej dvě souřadnice cílového vnitřního úseku a opakovaně táhni mezi nimi kolmo k úseku 30 sekund. V režimu 3D se stejnou konfigurací otáčej 30 sekund levým tlačítkem uvnitř plátna. Pro každý vzorek zaznamenej jednotlivé prodlevy mezi sousedními voláními `requestAnimationFrame` během každého gesta a urči jejich 95. percentil. Uchovej vstup, souřadnice, délku posunu, četnost událostí a stav 2D nebo 3D pro opakování. Pro každou kombinaci vstupu a gesta proveď jeden 30sekundový záznam.
6. Pro výkresy A po první změně z K2 vlož stránku 1 z `t02-kalibrace.pdf` v dialogu **Podklad**. Zvol **Nastavit měřítko**, klikni na středy obou značek a zadej skutečnou vzdálenost 6 000 mm. Exportuj kompletní výkresy a **Stáhnout řez budovy (PDF)** podél Y v 50 % s překlady. Zvol 1 : 50, u dalšího exportu A2 s dělením na A4, a zadej umělou poznámku `T02 kalibrace` a verzi `T02-01`. Digitální odměření kóty a překryvu se zaznamená se skutečnou přesností nástroje. Kontrola fyzického tisku při 100 % potřebuje samostatné měření na papíru.

## Ukázky archivních výkresů

V `evidence/measure.pdf` z T01 je devět stran A3 na šířku. Byly ověřeny rozměry stránek 1 190,55 × 841,89 bodu a vykresleny strany 4 až 6 při 60 dpi. Vznikly v T01 exportem z Node.js nad A po úpravě překladu, rozšíření dveří na 1 100 mm a posunu kabelu. Popisové pole těchto listů uvádí grafické měřítko.

| Strana | Pozorování v archivním PDF |
| --- | --- |
| 4 · Půdorys přízemí | Kóta 6 000 mm pod půdorysem, samostatné grafické měřítko a popisové pole vpravo dole. |
| 5 · Trámy a překlady přízemí | Společný popisek nad otvorem se dvěma rozměry překladu 1 400 × 100 × 160 a 1 400 × 100 × 180 mm a se spřažením S1 se třemi závitovými tyčemi. |
| 6 · Elektroinstalace přízemí | Trasa E1 s napojením na sklep a jeho značkou, zásuvka, legenda sítí a popisové pole. |

Tyto ukázky dokumentují dřívější sestavení a metodiku T01.

## Měření K13 v prohlížeči

Každý běh otevřel nový proces Chromium s prázdným profilem. Start a import končí dokončením prvního vykreslovacího volání půdorysu po odemčení ovládání, u importu po potvrzení dialogu **Načíst** a změně názvu projektu. První 3D končí dokončením vykreslovacího volání modelu a jeho popisků po kliknutí na **Model 3D**. Tyto časy měří práci aplikace v headless prohlížeči. Přenos při startu je součet `transferSize` navigace a dokončených síťových zdrojů do tohoto okamžiku včetně hlaviček.

Doba PDF běží od zahájení Playwright kliknutí na potvrzení exportu po dokončení stažení podle Chromium. Zahrnuje čekání automatizace na proveditelnost kliknutí. Nejvyšší součet RSS hlavního procesu měřeného profilu a jeho potomků se vzorkoval každých 50 ms po tuto dobu. Shodné sdílené stránky může součet zahrnout u více procesů. Export používal kompletní výkresy v A3, přizpůsobení listu, bez dělení, v 2D přízemí a se všemi stavy. K13 zahrnuje obnovení zálohy JSON v původním editoru. Srovnání s Rustem a neúspěšný start WASM patří do pozdější kontroly.

Gesta proběhla po exportu a obnovení nezměněné zálohy z prvního běhu každého vstupu. Fyzické souřadnice při poměru pixelů 1 odpovídají CSS souřadnicím. V půdorysu při 100 % vedlo tažení z (731, 471,25) na (751, 471,25) px, kolmo k vnitřnímu úseku `cable-g` v X = 3 300 mm při Y = 1 500 mm. Posun o 20 px odpovídá 200 mm. Levé tlačítko zůstalo stisknuté, kurzor se vracel v dvousekundových cyklech. V 3D na stejném podlaží vedlo tažení z (701, 568,5) na (831, 592,5) px stejným cyklem. Automatizace cílila na 60 událostí za sekundu podle dostupné kapacity prohlížeče. Délka snímku vychází z rozdílu časových značek sousedních volání `requestAnimationFrame` až do konce gesta a 95. percentil se počítá lineární interpolací.

| Vstup | Metrika | 1 | 2 | 3 | 4 | 5 | Medián |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | Studený start (ms) | 390,6 | 372,5 | 346,3 | 415,3 | 362,4 | 372,5 |
| A | Import (ms) | 21,2 | 18,3 | 14,8 | 18,2 | 15,3 | 18,2 |
| A | První 3D (ms) | 47,3 | 67,3 | 52,5 | 66,6 | 48,5 | 52,5 |
| A | Kompletní PDF (ms) | 1223,0 | 1439,6 | 1206,2 | 1499,2 | 1181,9 | 1223,0 |
| A | Špička RSS při exportu (B) | 880 705 536 | 880 889 856 | 876 199 936 | 876 298 240 | 872 849 408 | 876 298 240 |
| A | Stažené PDF (B) | 6 453 957 | 6 453 957 | 6 453 957 | 6 453 957 | 6 453 957 | 6 453 957 |
| A | Přenos při startu (B) | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 |
| B | Studený start (ms) | 464,2 | 445,8 | 558,1 | 406,1 | 412,9 | 445,8 |
| B | Import (ms) | 35,7 | 23,4 | 18,2 | 17,8 | 14,5 | 18,2 |
| B | První 3D (ms) | 138,9 | 52,6 | 64 | 52,3 | 50,7 | 52,6 |
| B | Kompletní PDF (ms) | 2565,4 | 2675,5 | 2464,0 | 2404,6 | 2342,6 | 2464,0 |
| B | Špička RSS při exportu (B) | 885 846 016 | 885 919 744 | 884 043 776 | 886 595 584 | 890 318 848 | 885 919 744 |
| B | Stažené PDF (B) | 12 181 321 | 12 181 321 | 12 181 321 | 12 181 321 | 12 181 321 | 12 181 321 |
| B | Přenos při startu (B) | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 |
| C | Studený start (ms) | 345,6 | 403,2 | 447,6 | 365,3 | 324,5 | 365,3 |
| C | Import (ms) | 14,3 | 19,4 | 18,9 | 17,4 | 17,9 | 17,9 |
| C | První 3D (ms) | 166,1 | 51,1 | 47,7 | 63,1 | 43,8 | 51,1 |
| C | Kompletní PDF (ms) | 1325,6 | 1423,0 | 1526,5 | 1436,4 | 1555,5 | 1436,4 |
| C | Špička RSS při exportu (B) | 880 685 056 | 877 490 176 | 873 877 504 | 879 382 528 | 883 290 112 | 879 382 528 |
| C | Stažené PDF (B) | 6 509 373 | 6 509 373 | 6 509 373 | 6 509 373 | 6 509 373 | 6 509 373 |
| C | Přenos při startu (B) | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 | 480 662 |

| Vstup | Gesto | Doba (s) | Události pointermove | Intervaly snímků | P95 (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| A | Tažení kabelu | 30,0 | 1 790 | 1 799 | 16,8 |
| A | Otáčení 3D | 30,0 | 1 167 | 1 791 | 16,7 |
| B | Tažení kabelu | 30,0 | 1 774 | 1 796 | 16,8 |
| B | Otáčení 3D | 30,0 | 1 003 | 1 792 | 16,8 |
| C | Tažení kabelu | 30,0 | 1 751 | 1 796 | 16,7 |
| C | Otáčení 3D | 30,0 | 1 008 | 1 774 | 16,8 |

PDF při měření měla rozměr 1 190,55 × 841,89 bodu. A a C měly po 9 stranách, B měl 17 stran. V rámci každého vstupu bylo všech pět PDF shodných po bajtech. Stažená záloha JSON se po opětovném importu shodovala s otevřeným projektem v každém z 15 běhů. Pro všechna měření je dostupný [strojově čitelný záznam](synthetic/t02-k13-mereni.json) včetně intervalů snímků, jednotlivých přenosů, počtů vzorků RSS a otisků PDF i záloh. Otisk souboru je `429df9fb9fc900d0977527616933d7ffeb6de1027bdc44b32b31d8cfe0de557f`.

## Funkční kontroly a výkresy

Všechny kroky se prováděly přes ovládací prvky, dialogy a plátno původního editoru. Pro přesné rozměry, ID, vazby a počty ploch se navíc odečetl stav aplikace. Hodnoty jsou v [záznamu kontrol](synthetic/t02-kontroly.json) s otiskem `dfbf582cbc875b671239dcc6408d5d11e0e49bacefd8d53ac0ee2c83e4b66bcd`.

| Kontrola | Stav v rozsahu T02 | Pozorování |
| --- | --- | --- |
| K1 | PASS | A se otevřel v přízemí v úrovni 0 mm mezi sklepem −2 600 mm a patrem +3 000 mm. Strop nad sklepem měl 160 + 40 mm a okno v patře zachovalo `offset: 3.00025`. Po vytvoření varianty byla dostupná původní i nová verze v nabídce **Projekty a varianty**. Exportovaný JSON se po opětovném otevření shodoval s uloženou variantou. Přenos mezi Rustem a JavaScriptem se ověří později. |
| K2 | PASS | Při prvním uložení se změnila pouze výška `lintel-2` ze 160 na 180 mm. Rozšíření `door-1` z 1 000 na 1 100 mm prodloužilo oba překlady z 1 300 na 1 400 mm. Dvě Zpět a dvě Znovu obnovily příslušné stavy. Skupina S1, poznámka „Ukázka S1“, tři tyče a odsazení −80 a +80 mm zůstaly zachované ve všech stavech. |
| K8 | PASS | Při posunu prostředního úseku o 200 mm měly oba vnitřní body X = 3 500 mm. Konce zůstaly (2 300, 1 000) a (6 000, 2 000) mm. Tažení zachovalo čtyři body, pravý klik přidal pátý a Zpět jej odstranilo. `cable-b.endLink` stále mířil na začátek `cable-g`. Prostup měřil 2 900 mm a společná délka 9 600 mm. |
| K11 | PASS | Sklep zobrazil rozvaděč a `cable-b`, přízemí `cable-g` a zásuvku, 1. patro `heat-1`. Zobrazení celého domu zahrnulo všech pět prvků. Vypnutí stropů změnilo počet ploch konstrukcí z 387 na 365. Zapnutí sítí skrz konstrukce zachovalo síťovou geometrii. Řez Y omezil scénu na 272 ploch konstrukcí a 541 ploch sítí. Levé tažení změnilo natočení a pravé posunulo kameru o (90, 35) px. Úprava překladu v půdorysu změnila geometrii modelu. Po spuštění s `--disable-webgl` se vykreslil [náhradní pohled](synthetic/t02-a-nahradni-3d.png). [Řez po otočení a posunu](synthetic/t02-a-rez-3d.png) |
| K12 | PASS digitálně, UNVERIFIED na papíře | V prohlížeči vznikly kompletní výkresy A3, dělené listy A2 na A4 a řez podél Y v 50 %. Ve všech třech exportech byla nastavena verze `T02-01` a poznámka `T02 kalibrace`. Digitální odečty jsou uvedeny níže. |
| K13 | PASS v rozsahu T02 | Patnáct běhů zahrnuje kompletní sadu A, B, C se stažením a opětovným otevřením JSON zálohy. Každý vstup má zaznamenaná obě 30sekundová gesta. |

U C aplikace vykreslila podklad 240 × 160 px a zobrazila stejný vložený PNG v dialogu **Skutečné provedení** před zálohou i po importu. Data snímku i poznámka se zachovaly. Starší `position` překladu se převedla na přesahy po 150 mm a výsledná délka zůstala 1 300 mm. [Snímek v dialogu po obnovení zálohy](synthetic/t02-c-skutecne-provedeni.png)

### K12 · kalibrace a odečty v PDF

První stránku zkušebního PDF aplikace vykreslila přes PDF.js jako rastr 1 800 × 1 273 px. Kliknutí na vypočtené středy obou značek a zadání 6 000 mm nastavilo poměr 0,0082499994 m/px. Rozestup značek přepočtený z tohoto poměru a jmenovité šířky vstupní stránky byl 6 000,0 mm při zaokrouhlení na desetinu milimetru. [Kalibrovaný podklad v editoru](synthetic/t02-a-kalibrace.png)

| Výstup | Rozsah | SHA-256 |
| --- | --- | --- |
| `a-komplet-a3-1-50.pdf` | 9 stran A3, 10 648 528 B | `224a32ef83d953cd8684cc2b238f4c97d922bb4f4ca5b0886bf5242f20732a19` |
| `a-rez-y-a3-1-50.pdf` | 3 strany A3, 1 873 350 B | `ceb25188666c64824d78fac7d7b2cab0c50da363f61ab6e6a5f70bf76df12ee6` |
| `a-komplet-a2-na-a4.pdf` | 72 stran A4, 18 138 196 B | `67729363cbabfd6f438b8a5c5eb1cb952093656c1a7886a1d2f5d0e65af45548` |

Kóta 6 000 mm na straně 4 výkresů A3 vyšla mezi středy vynášecích čar na 120,07 mm. Poppler rastr byl 254 dpi, tedy 0,1 mm na pixel. Odečet dvou hran má nejistotu přibližně ±0,2 mm na listu. Na straně 5 byl čitelný [společný popisek překladů se spřažením](synthetic/t02-a-preklady-vykres.png) a na straně 6 legenda s vazbou trasy E1 do sklepa. Popisové pole obsahovalo měřítko 1 : 50, verzi a poznámku.

Řez podél Y vedl v X = 3 000 mm. Geometrie řezu obsahovala horní hrany 2 210 a 2 230 mm. Z [první strany řezu](synthetic/t02-a-rez-vykres.png) byly digitálně odečteny výšky 2 211,5 a 2 232,1 mm relativně k čáře přízemí. Při 1 : 50 odpovídá pixel 5 mm ve stavbě a dva odečty hran přibližně ±10 mm. Samostatný přehled popisoval obě výšky překladu a S1. Třetí strana obsahovala polohu A–A v půdorysu.

Dělený list 04 měl osm částí ve dvou řadách a čtyřech sloupcích. U stran PDF 26 a 27 odpovídal společný rastr posunu 184,1 mm v rámci šířky výřezu 194 mm. Překryv vyšel na 9,9 mm při rozlišení 0,1 mm/px. Středy vodicích rysek daly stejný odečet po zaokrouhlení na desetinu. Fyzický tisk při 100 % a měření na papíru zůstávají `UNVERIFIED`.
