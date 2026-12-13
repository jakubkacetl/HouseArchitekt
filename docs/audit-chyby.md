# HouseArchitekt – registr chyb

Audit: 2026-12-02. Auditovaná revize: `3c8cb4a272f164a2b019c5929b6696e5020c24c8`.

Předběžná statická analýza, bez funkčního testování v prohlížeči a bez samostatných testovacích agentů. Stav a priority nejsou schváleným plánem vydání.

Související: [Návrhy úprav](audit-navrhy-uprav.md).

## Reset plánování – 2026-12-12

Na žádost vlastníka jsou všechny položky znovu vedeny jako **Nezpracováno**. Předchozí výsledky a realizace jsou pouze historické záznamy, nikoli aktuální akceptace. Výchozí stav je main před resetem (`5b58b97`). Před novou implementací ověř skutečný stav kódu; již přítomné opravy nevracej ani neimplementuj duplicitně bez důvodu, ale znovu ověř jejich funkčnost. Změny z develop se nepřebírají.

## Aktuální implementační stav větve develop – 2026-12-13

Referenční revize aplikace: `1ad5873ee9a920cfed98e59864f07d0e5573e762`. Cílová verze 1.0.1 (nevydána do main). **Implementováno 12/12, neimplementováno 0/12.** Deset oprav je již součástí výchozího main, dvě optimalizace byly nově realizovány v develop. Statické kontroly a všech 36 Playwright testů (14 auditních a 22 ostatních) prošly v [CI 49093393335](https://github.com/jakubkacetl/HouseArchitekt/actions/runs/49093393335) za 21,6 s funkčního běhu.

| ID | Oprava | Implementováno v develop | Původ implementace | Regresní test | Zbývající ověření |
|---|---|---|---|---|---|
| BUG-001 | Ochrana IndexedDB | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-002 | Výškové napojení tras | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-003 | Kolize propojených tras | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-004 | Překryvy úseků | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-005 | Undo/Redo a 3D | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-006 | Záložní zápis | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-007 | Validace projektů | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-008 | Import bez IndexedDB | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-009 | Deduplicace obrazových podkladů v historii | Ano | `1ad5873` | PASS (2) | Měření špičkové paměti při skutečných úpravách velkého projektu |
| BUG-010 | Postupný PDF export do OPFS | Ano | `1ad5873` | PASS (2) | Měření špičkové paměti velkého exportu, kompatibilita záložního režimu |
| BUG-011 | Ochrana localStorage | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |
| BUG-012 | Kompatibilita okruhů | Ano | Již ve výchozím main `1a116b4` | PASS (1) | — |

**Neimplementované auditní opravy:** žádné. BUG-009 a BUG-010 jsou implementovány a jejich regresní testy prošly, úplná zátěžová akceptace však zůstává otevřená. BUG-009: odhad retence 1 813 024 B oproti 100 817 600 B při 100 neomezených plných snímcích; nejde o srovnání skutečné špičkové paměti. BUG-010: ověřen vícelistový export, 20stránkový sekvenční zápis, xref, OPFS a bezpečnostní limit; celková paměť procesu nebyla změřena. Paměťový fallback nadále uchovává části PDF v paměti.

## Pravidla plánování

- P1: vysoká; P2: střední; P3: nízká.
- Stav: Nezpracováno → K ověření → Naplánováno → Rozpracováno → Opraveno → Ověřeno. Případně Zamítnuto s odůvodněním.
- Statický nález není reprodukovaná provozní chyba. Před opravou ověřit scénář; po opravě doplnit regresní test, commit a verzi.
- ID zachovávat; nové položky přidávat na konec. Verze `—` znamená nepřiřazeno.

## Registr (12 položek)

| ID | Priorita | Oblast | Popis | Důkaz | Zdroj v dist/ | Ověřovací scénář | Stav | Cílová verze | Commit opravy |
|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | P1 | Ukládání | Neplatný projekt v IndexedDB může být přepsán výchozím projektem. | Statický nález | project-tools.js:35–41 | Načíst neplatný záznam; zachovat původní data a nabídnout obnovu. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-002 | P1 | Sítě | Kontrola napojení konců tras ignoruje výšku; může vyhodnotit rozvody jako spojené. | Statický nález; ověřit automatické svislé napojení | network-review.js:44–54 | Ověřit stejnou XY polohu při odlišných výškách a skutečné svislé propojení. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-003 | P1 | Kolize sítí | Propojené dvojice tras jsou z kontroly kolizí vyloučeny celé. | Statický nález | network-review.js:111–130 | Povolit pouze legitimní spoj, detekovat překryv mimo něj. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-004 | P1 | Kolize sítí | Úseky stejné sítě se společným koncem mohou mít nedetekovaný překryv. | Statický nález | network-review.js:126–130 | Test souběžných překrývajících se úseků se společným koncem. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-005 | P1 | Historie | Zpět/Znovu nezvyšuje meshRevision; riziko neaktuální 3D geometrie. | Riziko | app.js:195–204 | Změnit geometrii, vrátit a obnovit změnu; porovnat 2D, 3D a export. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-006 | P1 | Ukládání | Selhání zápisu do otevřené IndexedDB nevyvolá záložní zápis do localStorage. | Statický nález | project-tools.js:12–22 | Simulovat chybu zápisu; nabídnout bezpečnou zálohu bez přepsání jiného projektu. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-007 | P2 | Projekty | Otevření uloženého projektu ze seznamu neprovádí validaci jako import JSON. | Statický nález | project-tools.js:45–75 | Poškozený záznam odmítnout bez změny aktuálního projektu. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-008 | P2 | Import | Bez IndexedDB import nahradí aktuální projekt navzdory textu o otevření dalšího projektu. | Statický nález | project-tools.js:45–47; app.js:670–672 | Simulovat nedostupnou DB; upozornit na nahrazení a nabídnout zálohu. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-009 | P2 | Historie | Historie uchovává celé JSON snímky včetně obrázků; riziko vysoké paměťové zátěže. | Riziko | app.js:185–204 | Změřit paměť u projektu s podklady po 100 změnách. | Opraveno – regresní testy PASS, zátěž k ověření | 1.0.1 | `1ad5873` |
| BUG-010 | P2 | PDF | Export uchovává komprimované obrázky všech listů v paměti. | Riziko | print.js:525–589 | Změřit paměť a úspěšnost rozsáhlého vícelistového exportu. | Opraveno – regresní testy PASS, zátěž k ověření | 1.0.1 | `1ad5873` |
| BUG-011 | P1 | Ukládání | Neplatný obsah localStorage vede bez upozornění k načtení ukázkového projektu. | Statický nález | app.js:167–173 | Poškozené úložiště oznámit a uchovat pro obnovu. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |
| BUG-012 | P2 | Elektro | Trasa bez okruhu je kompatibilní s libovolným okruhem; může zakrýt chybné přiřazení. | Riziko | network-review.js:44–54 | Ověřit neoznačené a rozdílné okruhy; definovat přípustné výjimky. | Ověřeno | 1.0.1 | již ve výchozím main `1a116b4` |

## Doporučené pořadí ověřování

1. Integrita dat: BUG-001, 006, 011, 007, 008.
2. Sítě a kolize: BUG-002, 003, 004, 012.
3. Historie a 3D: BUG-005, 009.
4. Zátěž exportu: BUG-010.

## Historické záznamy před resetem

Následující záznamy popisují dřívější realizaci a testy; nevyjadřují aktuální stav položek.

### Záznam realizace – audit-storage

- Změny: ochrana neplatných záznamů, oddělené záložní klíče, validace při otevření a pravdivé upozornění při nedostupnosti IndexedDB.
- Záložní zápis může selhat při vyčerpání kvóty; v takovém případě aplikace žádá export JSON.
- Stav není Ověřeno: testy v reálném prohlížeči dosud neprovedeny.

## Záznam realizace – audit-history

- Zpět/Znovu zvyšuje meshRevision a ruší probíhající manipulaci.
- Historie má limit 100 stavů a přibližný limit 32 MiB textu na zásobník; nejnovější stav se zachovává i při překročení limitu. Nejde o přesné měření paměti prohlížeče.
- Praktické ověření a měření paměti zůstává otevřené.

## Záznam realizace – audit-networks

- Napojení tras se posuzuje v 3D; skutečný automatický svislý přívod k zařízení je zachován.
- Okruhy musí souhlasit; nepřiřazený rozvaděč je výjimkou pro pojmenované okruhy. Dvě nepřiřazené trasy zůstávají kompatibilní.
- Propojené dvojice již nejsou celé vyloučeny z kontroly překryvů. Výjimka u společného konce je lokální, založená na součtu poloměrů; nejde o normovou kontrolu tvarovek.
- Praktické ověření geometrie a okruhů v prohlížeči zůstává otevřené.

## Záznam realizace – audit-pdf

- Retence komprimovaných listů je omezena na 128 MiB; při překročení limitu se export ukončí s konkrétním doporučením exportovat po podlažích nebo profesích. Měřítko ani kvalita se automaticky nemění, nevzniká neúplné PDF.
- Kontrola změny projektu probíhá i po asynchronním kódování každého listu.
- Jde o zmírnění rizika, nikoli odstranění retence všech JPEG v paměti. Zátěžové testy a případný streamovaný export zůstávají otevřené.

## Záznam ověření – 2026-12-02

Testovaná revize: `db10cd41624198fe0e5e34a7c14d3cf9e51b8dd1`. 15 úspěšných scénářů, 1 neúspěšná kontrola. Testovány přímo vybrané funkce načtené z GitHubu, pomocí JavaScript testovacího prostředí se simulovanou IndexedDB, localStorage, DOM a Canvas. Test BUG-008 dostupnosti seznamu byl kontrolou zdrojového kódu. Nejde o E2E testy; spuštění skutečné aplikace nebylo možné (lokální prohlížeč k dispozici, síťové stažení repozitáře blokováno). Žádná položka zatím není plně ověřena.

| ID | Scénář | Výsledek |
|---|---|---|
| BUG-001 | Zachování vadného záznamu; obnova platné zálohy | 2× PASS |
| BUG-002 | Různé výšky; skutečná svislá přípojka | 2× PASS |
| BUG-003 | Propojené trasy, kolize mimo spoj | PASS |
| BUG-004 | Souběžné překrytí a pravoúhlý spoj | PASS |
| BUG-005 | Undo/redo, kontrola stavu a meshRevision | PASS |
| BUG-006 | Selhání IDB, následná obnova; selhání obou úložišť | 2× PASS |
| BUG-007 | Odmítnutí vadného projektu bez změny aktuálního | PASS |
| BUG-008 | Zachování starého projektu při importu bez IDB | PASS |
| BUG-008 | Otevření zachovaného projektu přes seznam bez IDB | FAIL – seznam je vypnutý |
| BUG-009 | Limity 100 stavů a 32 MiB retenčního textu | PASS; paměť prohlížeče neměřena |
| BUG-010 | Běžný export, překročení limitu a změna při exportu | PASS v simulaci; skutečné PDF a zátěž neměřeny |
| BUG-011 | Zachování vadného původního JSON a upozornění | PASS |
| BUG-012 | Pojmenovaný/nepojmenovaný okruh a výjimka rozvaděče | PASS |

BUG-008 znovu otevřeno: doplnit seznam a otevření záložních projektů bez IndexedDB, případně možnost exportovat uloženou kopii přímo z UI. Ověřit i přechod mezi záložním a běžným úložištěm. Před uzavřením všech položek provést funkční a regresní ověření v reálném prohlížeči.

## Opakované ověření BUG-008 – 2026-12-02

- Seznam projektů nyní zahrnuje platné záložní kopie localStorage i bez IndexedDB, při obnově databáze slučuje záznamy podle ID a času změny. Poškozený databázový záznam se při otevření platné zálohy nepřepisuje.
- 7/7 kontrol PASS: syntax změněných modulů, import bez IDB a otevření původního projektu přes obsluhu dialogu, seznam po restartu, sloučení a přenos zálohy do IDB, zachování poškozeného záznamu, ignorování vadné zálohy a zobrazení záloh při selhání čtení DB.
- Testy proběhly v simulovaném JavaScript prostředí; skutečný prohlížeč, kapacita localStorage a kompletní regresní test zůstávají neověřené. Stav není definitivně uzavřen.

## Nové regresní ověření – 2026-12-13

Aktuální develop obsahuje dříve realizované ochrany ve všech čtyřech oblastech. Přidána sada `tests/audit.spec.cjs` pro BUG-001 až BUG-012. Stav K ověření do potvrzení výsledků CI; BUG-009 a BUG-010 navíc vyžadují reálné měření paměti, nikoli pouze kontrolu limitů. Cílová verze 1.0.1 je plán, nikoli vydání.

### Výsledek CI – 2026-12-13

Revize `f7a4fffb9c7c307e3009eb20c802d66afdc712f1`, [běh 49050871408](https://github.com/jakubkacetl/HouseArchitekt/actions/runs/49050871408): 34/34 PASS, včetně 12 auditních scénářů. U deseti položek ověřeny popsané regresní scénáře na již existujícím kódu (nejde o nové opravy). BUG-009 a BUG-010: ochranné limity PASS, reálné měření paměti zůstává otevřené. Stav Ověřeno neznamená úplné pokrytí všech okrajových případů.

## Plán společné realizace 1.0.1 – 2026-12-13

| ID | Realizace | Akceptace |
|---|---|---|
| BUG-001 | Zachovat opravu IDB | Obnova a zachování vadného záznamu |
| BUG-002 | Zachovat 3D kontrolu | Výškové rozdíly a svislé napojení |
| BUG-003 | Zachovat kontrolu propojených tras | Kolize mimo spoj |
| BUG-004 | Zachovat lokální výjimku | Překryv a pravý úhel |
| BUG-005 | Zachovat invalidaci geometrie | Undo/redo, 3D a JSON |
| BUG-006 | Zachovat záložní zápis | Selhání IDB |
| BUG-007 | Zachovat validaci | Odmítnutí poškozeného projektu |
| BUG-008 | Zachovat samostatné zálohy | Import a otevření bez IDB |
| BUG-009 | Oddělit neměnné rastry od JSON historie | 100 změn, přesná obnova, retenční rozpočet, diagnostika heapu |
| BUG-010 | Postupný zápis PDF do OPFS s kompatibilní paměťovou zálohou | Vícelistový export, xref, limit, úklid |
| BUG-011 | Zachovat varování a data | Neplatný localStorage |
| BUG-012 | Zachovat kontrolu okruhů | Pojmenované okruhy a rozvaděč |

Vývoj společně v develop, bez změny main. BUG-009 a BUG-010 implementovány, čekají na CI a podrobnější zátěžové měření. Ostatní opravy již existují a byly ověřeny v předchozí revizi; znovu se testují společně. OPFS není univerzálně dostupné, proto zůstává bezpečný paměťový režim a limit 128 MiB. Údaj o retenčním textu není měření celkové paměti procesu.

## Fix větev – finální auditní balík 1.0.1

Větev `fix/audit-1.0.1` vychází z develop po integraci PR #2. Všech 12 původních oprav je přítomno; nevracíme již ověřený kód. Rozšíření: BUG-001/006/011 zachování poškozené zálohy i při pozdějším selhání IDB; BUG-009 zátěž 100 skutečných commitů projektu s podkladem a diagnostika živého JS heapu; BUG-010 kontrola aktivního podlaží a nastavení během asynchronního exportu, kontrola před stažením, test paměťového fallbacku. BUG-002/003/004/005/007/008/012 zachovány a opět zahrnuty v kompletní regresi. Nové scénáře prošly CI; celková špičková paměť procesu není změřena. Merge jen po PASS aktuální revize.

### Výsledek ověření fix větve – 2026-12-13

Revize `f7c9a978f24f0fa63bfb886a7ba457100288f302`: [CI 49176676901](https://github.com/jakubkacetl/HouseArchitekt/actions/runs/49176676901), statické a Node kontroly PASS, Playwright 40/40 PASS (24,8 s). Všech 12 oprav implementováno; 10 ověřeno, BUG-009 a BUG-010 funkčně ověřeny, úplná zátěžová akceptace otevřena. BUG-009: živý JS heap po GC před/po 100 skutečných změnách 2 341 924 / 4 449 524 B; odhad retence historie 2 813 230 B. Nejde o špičkovou paměť celého procesu. BUG-010: paměťový fallback a odmítnutí změny podlaží během exportu PASS. Žádná položka není rozpracována ve smyslu nedokončené implementace.
