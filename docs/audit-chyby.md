# HouseArchitekt – registr chyb

Audit: 2026-12-02. Auditovaná revize: `3c8cb4a272f164a2b019c5929b6696e5020c24c8`.

Předběžná statická analýza, bez funkčního testování v prohlížeči a bez samostatných testovacích agentů. Stav a priority nejsou schváleným plánem vydání.

Související: [Návrhy úprav](audit-navrhy-uprav.md).

## Pravidla plánování

- P1: vysoká; P2: střední; P3: nízká.
- Stav: K ověření → Naplánováno → Rozpracováno → Opraveno → Ověřeno. Případně Zamítnuto s odůvodněním.
- Statický nález není reprodukovaná provozní chyba. Před opravou ověřit scénář; po opravě doplnit regresní test, commit a verzi.
- ID zachovávat; nové položky přidávat na konec. Verze `—` znamená nepřiřazeno.

## Registr (12 položek)

| ID | Priorita | Oblast | Popis | Důkaz | Zdroj v dist/ | Ověřovací scénář | Stav | Cílová verze | Commit opravy |
|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | P1 | Ukládání | Neplatný projekt v IndexedDB může být přepsán výchozím projektem. | Statický nález | project-tools.js:35–41 | Načíst neplatný záznam; zachovat původní data a nabídnout obnovu. | Opraveno – čeká na ověření | audit-storage | viz historie Git |
| BUG-002 | P1 | Sítě | Kontrola napojení konců tras ignoruje výšku; může vyhodnotit rozvody jako spojené. | Statický nález; ověřit automatické svislé napojení | network-review.js:44–54 | Ověřit stejnou XY polohu při odlišných výškách a skutečné svislé propojení. | Opraveno – čeká na ověření | audit-networks | viz historie Git |
| BUG-003 | P1 | Kolize sítí | Propojené dvojice tras jsou z kontroly kolizí vyloučeny celé. | Statický nález | network-review.js:111–130 | Povolit pouze legitimní spoj, detekovat překryv mimo něj. | Opraveno – čeká na ověření | audit-networks | viz historie Git |
| BUG-004 | P1 | Kolize sítí | Úseky stejné sítě se společným koncem mohou mít nedetekovaný překryv. | Statický nález | network-review.js:126–130 | Test souběžných překrývajících se úseků se společným koncem. | Opraveno – čeká na ověření | audit-networks | viz historie Git |
| BUG-005 | P1 | Historie | Zpět/Znovu nezvyšuje meshRevision; riziko neaktuální 3D geometrie. | Riziko | app.js:195–204 | Změnit geometrii, vrátit a obnovit změnu; porovnat 2D, 3D a export. | Opraveno – čeká na ověření | audit-history | viz historie Git |
| BUG-006 | P1 | Ukládání | Selhání zápisu do otevřené IndexedDB nevyvolá záložní zápis do localStorage. | Statický nález | project-tools.js:12–22 | Simulovat chybu zápisu; nabídnout bezpečnou zálohu bez přepsání jiného projektu. | Opraveno – čeká na ověření | audit-storage | viz historie Git |
| BUG-007 | P2 | Projekty | Otevření uloženého projektu ze seznamu neprovádí validaci jako import JSON. | Statický nález | project-tools.js:45–75 | Poškozený záznam odmítnout bez změny aktuálního projektu. | Opraveno – čeká na ověření | audit-storage | viz historie Git |
| BUG-008 | P2 | Import | Bez IndexedDB import nahradí aktuální projekt navzdory textu o otevření dalšího projektu. | Statický nález | project-tools.js:45–47; app.js:670–672 | Simulovat nedostupnou DB; upozornit na nahrazení a nabídnout zálohu. | Opraveno – čeká na ověření | audit-storage | viz historie Git |
| BUG-009 | P2 | Historie | Historie uchovává celé JSON snímky včetně obrázků; riziko vysoké paměťové zátěže. | Riziko | app.js:185–204 | Změřit paměť u projektu s podklady po 100 změnách. | Opraveno – čeká na ověření | audit-history | viz historie Git |
| BUG-010 | P2 | PDF | Export uchovává komprimované obrázky všech listů v paměti. | Riziko | print.js:525–589 | Změřit paměť a úspěšnost rozsáhlého vícelistového exportu. | Zmírněno – čeká na ověření | audit-pdf | viz historie Git |
| BUG-011 | P1 | Ukládání | Neplatný obsah localStorage vede bez upozornění k načtení ukázkového projektu. | Statický nález | app.js:167–173 | Poškozené úložiště oznámit a uchovat pro obnovu. | Opraveno – čeká na ověření | audit-storage | viz historie Git |
| BUG-012 | P2 | Elektro | Trasa bez okruhu je kompatibilní s libovolným okruhem; může zakrýt chybné přiřazení. | Riziko | network-review.js:44–54 | Ověřit neoznačené a rozdílné okruhy; definovat přípustné výjimky. | Opraveno – čeká na ověření | audit-networks | viz historie Git |

## Doporučené pořadí ověřování

1. Integrita dat: BUG-001, 006, 011, 007, 008.
2. Sítě a kolize: BUG-002, 003, 004, 012.
3. Historie a 3D: BUG-005, 009.
4. Zátěž exportu: BUG-010.

## Záznam realizace – audit-storage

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
