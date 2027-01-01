# Pracovní bloky přepisu

[Zpět k návrhu](README.md) · [Spuštění jednoho bloku](START.md) · [Stav před dalším během](stav.yaml) · [Kontroly](KONTROLY.md)

Každý odkaz otevře samostatnou kartu. Sloupec **Sol** uvádí počet pracovních úloh nebo kontrol v daném bloku. **+ kontrola** znamená samostatné převzetí novou instancí Sol po spojení změn. Přípravu společných souborů a jejich integraci řeší jeden určený Sol postupně. Dvě oddělené úlohy lze zadat souběžně i postupně.

Původní označení T01 až T40 zůstává pro dohledání rozsahu. [T01](reference/T01.md) je převzaté měření JavaScriptu. T03, T06, T10, T13, T27, T31 a T36 se dělí na samostatné části **a** a **b**. Vzniká 46 zbývajících bloků. Každý vyžaduje převzetí předchůdce. Po přerušení se pokračuje ve stejné kartě.

## Původní editor

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T02](bloky/T02.yaml) | Původní editor v prohlížeči | 1 + kontrola | V prohlížeči jsou doložena gesta, výstupy a výkon původní verze pro T40. |

## Rust a první výpočet v prohlížeči

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T03a](bloky/T03a.yaml) | Obnova základu Rustu | 1 | Pět knihoven lze sestavit ze zamčených závislostí pro počítač a wasm32. Čtyři ruční ukázky odpovídají referenci. Původní web a aktuální plán zůstávají beze změny. |
| [T03b](bloky/T03b.yaml) | Překlady v Rustu | 1 | Při rozšíření dveří o 100 mm se oba díly prodlouží o 100 mm. |
| [T04](bloky/T04.yaml) | První výpočet přes WebAssembly | 2 + kontrola | WASM zobrazí oba výsledky a odmítne kolizi i přesah líce. |

## Přenos projektu JSON v1

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T05](bloky/T05.yaml) | Schéma a jednotky | 2 | Správné jednotky pro zdi, stropy, trámy a topení. |
| [T06a](bloky/T06a.yaml) | Načtení stavby a podlaží | 1 | Pořadí pater a ID souhlasí. Výšky jsou −2 600, 0 a 3 000 mm. Střed okna zůstane na 3 000,25 mm. |
| [T06b](bloky/T06b.yaml) | Načtení sítí, příloh a neznámých polí | 1 | Cíl cable-b.endLink i pořadí bodů souhlasí. Obrázek a neznámá pole jsou v paměti beze ztrát. Chyba načtení ponechá původní data. |
| [T07](bloky/T07.yaml) | Kontrola starých dat | 1 | Chybná vazba se označí a poškozený soubor nenahradí projekt. |
| [T08](bloky/T08.yaml) | Zápis a opakované otevření JSON v1 | 1 + kontrola | Obě verze přečtou nový soubor beze změny jednotek a vazeb. |

## Ukládání a první úplná úprava

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T09](bloky/T09.yaml) | Příkazy a historie | 1 | Platné gesto vytvoří jeden krok. Zrušení historii nezmění. |
| [T10a](bloky/T10a.yaml) | Uložení oddělené varianty | 1 | Po obnovení stránky se otevře správná ze dvou variant se správným patrem. Původní databáze i aktivní ID jsou beze změny. |
| [T10b](bloky/T10b.yaml) | Zálohy a souběh karet | 1 | Starší karta nepřepíše novější data. Selhání obou úložišť je viditelné. Platnou kopii lze stáhnout a otevřít. Poškozený originál zůstane. |
| [T11](bloky/T11.yaml) | Úprava dveří | 2 | Náhled i půdorys ukazují vybrané dveře a oba překlady. |
| [T12](bloky/T12.yaml) | Dveře od změny až po export | 1 + kontrola | Dvě změny lze vrátit, zopakovat a otevřít ve starém editoru. |

## Stavba, kóty a podlaží

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T13a](bloky/T13a.yaml) | Geometrie a číselné zadání zdí | 1 | Rohy zůstanou spojené a rozměry odpovídají původní kresbě. Číselnou změnu lze vrátit. |
| [T13b](bloky/T13b.yaml) | Výběr a tažení zdí | 1 | Číselná změna a tažení dají stejnou délku i tloušťku. Dokončené tažení je jeden krok, zrušení nemění historii. |
| [T14](bloky/T14.yaml) | Dělení a otvory | 1 | Rozdělení zdi zachová otvor, směr dveří a vazbu překladu. |
| [T15](bloky/T15.yaml) | Kóty a přichycení | 1 | Kóta se přichytí k líci. Pravé tlačítko ukončí kreslení. |
| [T16](bloky/T16.yaml) | Výšky podlaží | 1 | Úrovně sklepa, přízemí a patra jsou −2 600, 0 a 3 000 mm. |
| [T17](bloky/T17.yaml) | Místnosti a schody | 2 + kontrola | Každé patro má místnost o ploše 19,7025 m². Schody vedou výš. |

## Konstrukce, exteriér a vrstvy

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T18](bloky/T18.yaml) | Trámy a překlady | 1 | Po změně otvoru souhlasí průřezy, spřažení i společný popis. |
| [T19](bloky/T19.yaml) | Plot a venkovní plochy | 1 | Při posunu plotu se přesune napojený prvek. Vzory cest se liší. |
| [T20](bloky/T20.yaml) | Sádrokarton | 1 | Vznikne balíček `drywall`. Rastry příček a podhledů reagují na obrys místnosti a otvory. |
| [T21](bloky/T21.yaml) | Vrstvy a fáze | 1 + kontrola | Trámy, překlady, SDK a exteriér lze skrýt každý zvlášť. |

## Instalace a výkazy

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T22](bloky/T22.yaml) | Úprava trasy | 1 | Po posunu mají oba vnitřní body X = 3 500 mm. Konce se nehýbou. Přesun plotu s napojenou trasou je jeden krok. |
| [T23](bloky/T23.yaml) | Prostupy mezi patry | 1 | Celý kabel E1 měří 9 600 mm před posunem i po něm. |
| [T24](bloky/T24.yaml) | Elektroinstalace | 1 | Zásuvky a rozvaděče patří ke správnému okruhu i podlaží. |
| [T25](bloky/T25.yaml) | Voda a odpady | 1 | Spád a výšky bodů se zachovají i po úpravě a uložení. |
| [T26](bloky/T26.yaml) | Plyn a radiátory | 2 | Zpět obnoví plot i napojený plynoměr. Radiátor drží rozměry. |
| [T27a](bloky/T27a.yaml) | Obdélníková topná plocha | 1 | Na 6 m² vznikne jedna smyčka se 14 řadami. Délka včetně přívodů je 46 917,193178 mm. |
| [T27b](bloky/T27b.yaml) | Smyčky podle místnosti a rozdělovače | 1 | Výluka zůstane volná a přívody jsou započtené právě jednou. Původní heat-1 se nezmění. |
| [T28](bloky/T28.yaml) | Podklady a fotografie | 1 | Kalibrace, průhlednost, fotografie a poznámka přežijí načtení. |
| [T29](bloky/T29.yaml) | Výkaz a CSV | 1 | Správný kabel má 9 600 mm. Při vadě je soupis označen jako neúplný. |
| [T30](bloky/T30.yaml) | Legendy a okruhy | 1 + kontrola | Legenda, filtry profesí a výkazy souhlasí i přes více pater. |

## 3D, řez, PDF a sestavení

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T31a](bloky/T31a.yaml) | 3D geometrie stavby | 1 | Přepínání jednoho patra, všech pater a stropů respektuje stejnou revizi a správné výšky. U otvorů nezůstávají plné zdi. |
| [T31b](bloky/T31b.yaml) | Rozvody a vrstvy v modelu | 1 | Kabel E1 včetně vodorovné části prostupu odpovídá soupisu. Změny podlaží, stropů a viditelnosti rozvodů se projeví v modelu. |
| [T32](bloky/T32.yaml) | Sestava výkresů | 1 | Ze tří podlaží vznikne devět základních listů před dělením. |
| [T33](bloky/T33.yaml) | Samostatný řez | 1 | Řez A–A ukáže obě hrany překladů ve výškách 2 210 a 2 230 mm. |
| [T34](bloky/T34.yaml) | Kamera a náhradní pohled | 1 | Funguje posun pravým tlačítkem, otočení i pohled bez WebGL. |
| [T35](bloky/T35.yaml) | PDF v měřítku | 1 | V měřítku 1 : 50 měří 6 000 mm na papíře 120 mm. |
| [T36a](bloky/T36a.yaml) | Dělení a kompletace výkresů | 1 | Při dělení A2 na A4 je překryv 10 mm. Po složení nechybějí části a měřítko zůstává stejné. Řez se exportuje samostatně. |
| [T36b](bloky/T36b.yaml) | Sestavení k závěrečnému ověření | 1 + kontrola | Zdrojový commit, uložený balíček a jeho SHA-256 jsou dostupné v nové relaci. Kontrolor ověřil řez, tisk a náhradní 3D. Aplikace se nenasazuje. |

## Závěrečné ověření

| Blok | Úkol | Sol | Co musí být doloženo |
| --- | --- | --- | --- |
| [T37](bloky/T37.yaml) | Kontrola dat a historie | 2 kontroly | K1 až K5 prošly včetně obnovy, starších dat a konfliktu dvou karet. |
| [T38](bloky/T38.yaml) | Kontrola stavby a instalací | 2 kontroly | K6 až K10 prošly pro půdorys, konstrukce, sítě a soupisy. |
| [T39](bloky/T39.yaml) | Kontrola 3D a výkresů | 2 kontroly | K11 a K12 prošly pro 3D, řez, měřítko a dělený tisk. |
| [T40](bloky/T40.yaml) | Výkon a předání | 1 kontrola | K1 až K13 jsou doložené na témže sestavení. K dispozici je návod k sestavení a návratu. |
