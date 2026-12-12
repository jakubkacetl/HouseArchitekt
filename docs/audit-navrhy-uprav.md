# HouseArchitekt – backlog návrhů úprav

Audit: 2026-12-02. Auditovaná revize: `3c8cb4a272f164a2b019c5929b6696e5020c24c8`.

Předběžná statická analýza, bez funkčního testování v prohlížeči a bez samostatných testovacích agentů. Stav a priority nejsou schváleným plánem vydání.

Související: [Registr chyb](audit-chyby.md).

## Reset plánování – 2026-12-12

Na žádost vlastníka jsou všechny položky znovu vedeny jako **Nezpracováno**. Předchozí výsledky a realizace jsou pouze historické záznamy, nikoli aktuální akceptace. Výchozí stav je main před resetem (`5b58b97`). Před novou implementací ověř skutečný stav kódu; již přítomné opravy nevracej ani neimplementuj duplicitně bez důvodu, ale znovu ověř jejich funkčnost. Změny z develop se nepřebírají.

## Pravidla plánování

- Stav: Nezpracováno → Návrh → Schváleno → Naplánováno → Rozpracováno → Hotovo → Ověřeno; případně Odloženo nebo Zamítnuto.
- Etapa a priorita jsou doporučení, nikoli schválený závazek. Cílovou verzi, rozsah a akceptační kritéria určit až při plánování.
- Před zahájením ověřit, zda návrh již není částečně či zcela implementován.
- Každou změnu propojit s testem, commitem a verzí; zachovat ID.

## Backlog (55 položek)

| ID | Oblast | Návrh | Přínos | Priorita | Doporučená etapa | Stav | Cílová verze | Commit |
|---|---|---|---|---|---|---|---|---|
| IMP-001 | Testování | Automatizované regresní testy Playwright | Zamezení návratu chyb | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-002 | Testování | Jednotkové testy geometrie | Správnost rozměrů | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-003 | Data | Automatické verzované zálohy | Ochrana dat | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-004 | Data | Verzování formátu a migrace projektů | Zpětná kompatibilita | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-005 | Data | Správa projektů: odstranění, obnovení, přejmenování | Organizace | Střední | 1 – Stabilita | Nezpracováno | — | — |
| IMP-006 | Architektura | Rozdělení app.js podle odpovědnosti | Údržba | Vysoká | 2 – Architektura | Nezpracováno | — | — |
| IMP-007 | Architektura | Oddělení datového modelu od 2D/3D vykreslování | Konzistence | Vysoká | 2 – Architektura | Nezpracováno | — | — |
| IMP-008 | Architektura | Postupný přechod na TypeScript | Typová bezpečnost | Střední | 2 – Architektura | Nezpracováno | — | — |
| IMP-009 | Vývoj | Kontrola commitů v GitHub Actions | Stabilita verzí | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-010 | Výkon | Historie rozdílů místo úplných kopií | Paměť | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-011 | Výkon | Náročné výpočty ve Web Workers | Plynulost | Střední | 2 – Architektura | Nezpracováno | — | — |
| IMP-012 | Výkon | Prostorové indexování objektů a tras | Rychlost kolizí | Střední | 2 – Architektura | Nezpracováno | — | — |
| IMP-013 | Stavba | Kontrola neuzavřených místností | Správnost půdorysu | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-014 | Stavba | Kontrola kolizí stěn, dveří a oken | Přesnost návrhu | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-015 | Stavba | Hromadná změna vlastností | Rychlost editace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-016 | Stavba | Kopírování místností a podlaží | Rychlost tvorby | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-017 | Stavba | Sjednocení výšek podlaží a skladeb stropů | Srozumitelnost | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-018 | Konstrukce | Kolize trámů, překladů a instalací | Kontrola geometrie | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-019 | Konstrukce | Výkaz překladů a trámů | Dokumentace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-020 | SDK | Kontrola rastru při změně geometrie místnosti | Konzistence | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-021 | Sítě | Kontrola skutečné 3D spojitosti | Správnost napojení | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-022 | Sítě | Aktualizace tras při pohybu zařízení | Méně ruční práce | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-023 | Sítě | Stromový přehled větvení | Orientace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-024 | Elektro | Schématické zobrazení okruhů rozvaděče | Přehled | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-025 | Elektro | Výkaz kabeláže podle okruhů | Materiál | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-026 | Kanalizace | Podélný profil potrubí | Kontrola spádu | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-027 | Voda | Rozlišení větví teplé a studené vody | Přehlednost | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-028 | Topení | Rozšířený přehled smyček podlahového vytápění | Kontrola délek | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-029 | Plyn | Nastavitelné kontroly odstupů | Podpora kontroly návrhu; nikoli certifikace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-030 | Exteriér | Situace pozemku s hranicemi | Dokumentace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-031 | 2D | Přichytávání k průsečíkům, hranám a středům | Přesnost | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-032 | 2D | Skupinový výběr tažením myši | Manipulace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-033 | 2D | Dynamické zadávání rozměrů při kreslení | Přesnost | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-034 | 2D | Zamykání vrstev proti editaci | Ochrana návrhu | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-035 | 2D | Přednastavené kombinace viditelnosti vrstev | Přepínání výkresů | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-036 | 3D | Navigační kostka | Orientace | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-037 | 3D | Interaktivní řez modelu | Kontrola rozvodů | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-038 | 3D | Nastavitelná průhlednost konstrukcí | Viditelnost sítí | Střední | 3 – Editor | Nezpracováno | — | — |
| IMP-039 | 3D | Obousměrná synchronizace výběru 2D/3D | Ovládání modelu | Vysoká | 3 – Editor | Nezpracováno | — | — |
| IMP-040 | UI/UX | Modernizace vzhledu ve stylu Fluent Design | Vzhled | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-041 | UI/UX | Sbalovací panely nástrojů a vlastností | Kreslicí plocha | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-042 | UI/UX | Kontextové menu pravého tlačítka se zachováním rušení nástroje | Rychlost práce | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-043 | UI/UX | Sjednocení klávesových zkratek | Konzistence | Vysoká | 4 – UI a export | Nezpracováno | — | — |
| IMP-044 | UI/UX | Světlý a tmavý režim | Komfort | Nízká | 4 – UI a export | Nezpracováno | — | — |
| IMP-045 | UI/UX | Centrální katalog stavebních a instalačních prvků | Jednotné parametry | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-046 | UI/UX | Centrální panel chyb a upozornění | Kontrola projektu | Vysoká | 4 – UI a export | Nezpracováno | — | — |
| IMP-047 | Export | Vektorové PDF | Ostré výkresy | Vysoká | 4 – UI a export | Nezpracováno | — | — |
| IMP-048 | Export | DXF export půdorysů | CAD kompatibilita | Vysoká | 4 – UI a export | Nezpracováno | — | — |
| IMP-049 | Export | Výkazy materiálu CSV/XLSX | Rozpočty | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-050 | Export | Náhled všech listů PDF | Kontrola výkresu | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-051 | Export | Šablony výkresů a popisových polí | Jednotná dokumentace | Střední | 4 – UI a export | Nezpracováno | — | — |
| IMP-052 | Export | Kontrola překryvu popisů a kót | Čitelnost | Vysoká | 4 – UI a export | Nezpracováno | — | — |
| IMP-053 | Import | Diagnostika konkrétních chyb JSON | Obnova dat | Vysoká | 1 – Stabilita | Nezpracováno | — | — |
| IMP-054 | Platforma | Instalace jako PWA | Samostatná aplikace | Střední | 5 – Platforma | Nezpracováno | — | — |
| IMP-055 | Platforma | Příprava architektury pro Tauri | Multiplatformní provoz | Nízká | 5 – Platforma | Nezpracováno | — | — |

## Vazby a doporučené pořadí

- IMP-001, IMP-002 a IMP-009: vytvořit testovací základ před rozsáhlým refaktoringem.
- IMP-003, IMP-004, IMP-053: souvisejí s BUG-001, BUG-006, BUG-007, BUG-008 a BUG-011.
- IMP-010: souvisí s BUG-009; IMP-021 s BUG-002, BUG-003, BUG-004 a BUG-012.
- IMP-006 a IMP-007: rozdělení architektury před většími změnami vykreslování a platformy.
- IMP-047 a IMP-048: sdílet geometrický model exportu; JSON zachovat pro editovatelný projekt.
- IMP-054 a IMP-055: až po stabilizaci a ověření distribučního modelu.
