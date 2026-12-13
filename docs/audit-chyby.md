# HouseArchitekt – registr chyb

Audit: 2026-12-02. Auditovaná revize: `3c8cb4a272f164a2b019c5929b6696e5020c24c8`.

Předběžná statická analýza, bez funkčního testování v prohlížeči a bez samostatných testovacích agentů. Stav a priority nejsou schváleným plánem vydání.

Související: [Návrhy úprav](audit-navrhy-uprav.md).

## Reset plánování – 2026-12-14

Na žádost vlastníka jsou všechny položky znovu vedeny jako **Nezpracováno**. Předchozí výsledky a realizace jsou pouze historické záznamy, nikoli aktuální akceptace. Výchozí stav je čistý develop (`5004137`); realizace probíhá výhradně v `fix/audit-1.0.1`. Před novou implementací ověř skutečný stav kódu; již přítomné opravy nevracej ani neimplementuj duplicitně bez důvodu, ale znovu ověř jejich funkčnost. Dříve odstraněné vývojové větve nejsou zdrojem aktuální akceptace.

## Aktuální stav realizace – fix/audit-1.0.1

Výchozí revize `5004137`, reset 12/12 zaznamenán v `f33d891`. Revizí zdrojového kódu potvrzeny stávající ochrany BUG-001 až 008, 011 a 012 (včetně prostorových napojení, kolizí, okruhů, validace a obnovení 3D). V této větvi byly znovu začleněny cílené implementace BUG-009 (sdílené obrazové podklady v historii), BUG-010 (sekvenční PDF zápis přes OPFS, fallback s limitem 128 MiB a kontrola změny podlaží) a dodatečná ochrana poškozené zálohy BUG-001/006/011. Použity dříve vyvinuté úseky kódu z revize `f7c9a97`, porovnány s aktuálním základem; žádné testovací soubory ani workflow nepřevzaty. Automatické testování je vypnuto. Funkční ruční ověření a měření špičkové paměti nebyly provedeny. Stav Opraveno zde znamená přítomnou implementaci, nikoli nově potvrzenou funkční akceptaci.

## Pravidla plánování

- P1: vysoká; P2: střední; P3: nízká.
- Stav: Nezpracováno → K ověření → Naplánováno → Rozpracováno → Opraveno → Ověřeno. Případně Zamítnuto s odůvodněním.
- Statický nález není reprodukovaná provozní chyba. Před opravou ověřit scénář; po opravě doplnit záznam revize kódu, commit a verzi. Automatické testování je vypnuto; funkční ověření pouze ručně.
- ID zachovávat; nové položky přidávat na konec. Verze `—` znamená nepřiřazeno.

## Registr (12 položek)

| ID | Priorita | Oblast | Popis | Důkaz | Zdroj v dist/ | Ověřovací scénář | Stav | Cílová verze | Commit opravy |
|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | P1 | Ukládání | Neplatný projekt v IndexedDB může být přepsán výchozím projektem. | Statický nález | project-tools.js:35–41 | Načíst neplatný záznam; zachovat původní data a nabídnout obnovu. | Opraveno – čeká na ruční ověření | 1.0.1 | aktuální implementace fix větve |
| BUG-002 | P1 | Sítě | Kontrola napojení konců tras ignoruje výšku; může vyhodnotit rozvody jako spojené. | Statický nález; ověřit automatické svislé napojení | network-review.js:44–54 | Ověřit stejnou XY polohu při odlišných výškách a skutečné svislé propojení. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-003 | P1 | Kolize sítí | Propojené dvojice tras jsou z kontroly kolizí vyloučeny celé. | Statický nález | network-review.js:111–130 | Povolit pouze legitimní spoj, detekovat překryv mimo něj. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-004 | P1 | Kolize sítí | Úseky stejné sítě se společným koncem mohou mít nedetekovaný překryv. | Statický nález | network-review.js:126–130 | Test souběžných překrývajících se úseků se společným koncem. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-005 | P1 | Historie | Zpět/Znovu nezvyšuje meshRevision; riziko neaktuální 3D geometrie. | Riziko | app.js:195–204 | Změnit geometrii, vrátit a obnovit změnu; porovnat 2D, 3D a export. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-006 | P1 | Ukládání | Selhání zápisu do otevřené IndexedDB nevyvolá záložní zápis do localStorage. | Statický nález | project-tools.js:12–22 | Simulovat chybu zápisu; nabídnout bezpečnou zálohu bez přepsání jiného projektu. | Opraveno – čeká na ruční ověření | 1.0.1 | aktuální implementace fix větve |
| BUG-007 | P2 | Projekty | Otevření uloženého projektu ze seznamu neprovádí validaci jako import JSON. | Statický nález | project-tools.js:45–75 | Poškozený záznam odmítnout bez změny aktuálního projektu. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-008 | P2 | Import | Bez IndexedDB import nahradí aktuální projekt navzdory textu o otevření dalšího projektu. | Statický nález | project-tools.js:45–47; app.js:670–672 | Simulovat nedostupnou DB; upozornit na nahrazení a nabídnout zálohu. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |
| BUG-009 | P2 | Historie | Historie uchovává celé JSON snímky včetně obrázků; riziko vysoké paměťové zátěže. | Riziko | app.js:185–204 | Změřit paměť u projektu s podklady po 100 změnách. | Opraveno – čeká na ruční ověření | 1.0.1 | aktuální implementace fix větve |
| BUG-010 | P2 | PDF | Export uchovává komprimované obrázky všech listů v paměti. | Riziko | print.js:525–589 | Změřit paměť a úspěšnost rozsáhlého vícelistového exportu. | Opraveno – čeká na ruční ověření | 1.0.1 | aktuální implementace fix větve |
| BUG-011 | P1 | Ukládání | Neplatný obsah localStorage vede bez upozornění k načtení ukázkového projektu. | Statický nález | app.js:167–173 | Poškozené úložiště oznámit a uchovat pro obnovu. | Opraveno – čeká na ruční ověření | 1.0.1 | aktuální implementace fix větve |
| BUG-012 | P2 | Elektro | Trasa bez okruhu je kompatibilní s libovolným okruhem; může zakrýt chybné přiřazení. | Riziko | network-review.js:44–54 | Ověřit neoznačené a rozdílné okruhy; definovat přípustné výjimky. | Opraveno – čeká na ruční ověření | 1.0.1 | již ve výchozím kódu `5004137` |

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
