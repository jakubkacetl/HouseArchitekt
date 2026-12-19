# HouseArchitekt a SolidCraft – plán implementace

**Stav k 19. 12. 2026** · Čeká na dokončení přepisu HouseArchitektu do Rustu. Ve větvi `feauture/HouseArchitekt-SolidCraft` se zatím připravuje dokumentace.

[Řízení agentů a zadání pro spuštění](orchestrace-agentu.md) · [Úlohy a závislosti](ulohy.yaml) · [Technická dokumentace HouseArchitektu](../technicka-dokumentace.md)

## Co půjde udělat jako první

Uživatel vybere okno nebo dveře, ve **Vlastnostech** označí konkrétní překlad a zvolí **Upravit v SolidCraftu**. V CAD editoru změní průřez, prohlédne si rozdíl v milimetrech a potvrdí **Použít v projektu**. Půdorys, model, společný popisek a řez A–A se přepočítají z jedné změny. Jedním krokem **Zpět** se vrátí i původní CAD detail.

Pro pilot navrhujeme obdélníkový betonový překlad. Jeho délka závisí na otvoru a uložení po obou stranách. Na jediném prvku tak ověříme přesnost geometrie, vazby na dům, historii i tisk. Návrh neřeší únosnost. Ocelové profily a vlastní tvary mají samostatnou etapu.

## 1. Převzetí přepisu do Rustu

Výchozí stav obou větví při plánování byl [`7d51580`](https://github.com/jakubkacetl/HouseArchitekt/commit/7d51580902f8415e259e5449b5a6b9addac84a23). Obsahuje statickou webovou aplikaci v JavaScriptu. Tento commit nesplňuje podmínku pro zahájení vývoje SolidCraftu.

1. Řídicí agent ověří předání dokončeného přepisu ve větvi `feauture/HouseArchitekt-Rust`. Zaznamená přesný commit `R`, postup sestavení a výsledek kontroly přepsané aplikace. Pouhá přítomnost souboru `Cargo.toml` nestačí.
2. Na sestavení z `R` otevře původní projekt JSON v1. Ověří změnu otvoru s překladem, Zpět/Znovu, přepnutí podlaží, trasu mezi patry, uložení a nové načtení, 2D, 3D i PDF včetně řezu. Při chybě uvede konkrétní rozdíl a ponechá úlohy SolidCraftu zablokované.
3. Po úspěšném předání začlení `R` do `feauture/HouseArchitekt-SolidCraft` běžným sloučením se zachováním tohoto plánu. Pokud již `R` patří do historie cíle, sloučení vynechá. Ověří `git merge-base --is-ancestor "$R" HEAD`, zopakuje kontrolu a zaznamená výsledný commit. Větev Rust, `develop` i `main` zůstanou beze změny.
4. Najde v přepsaném projektu skutečná místa pro napojení podle tabulky. Do pracovního záznamu agentů zapíše, které soubory patří jednotlivým modulům. Pracovníci vycházejí ze stejného integrovaného Rustu. Původní JavaScript slouží jako reference chování.

| Referenční místo před přepisem | Co musí zachovat odpovídající část Rustu |
| --- | --- |
| [`structure.js`](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/structure.js) | `lintelPosition`, `lintelEnds`, `lintelGeometryProblem`, `lintelsOverlap` a `lintelSummary`. Zachovat přesahy, fáze, společný popisek, spřažení a tyče. |
| [`app.js`](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/app.js) | `validProject`, `commit`, historie a obnova geometrie. Po přijetí změny vznikne právě jeden krok historie. |
| [`project-tools.js`](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/project-tools.js) | `saveProjectSlot`, varianty a obnova. Odlišit zahájení zápisu od jeho úspěšného dokončení. |
| [`print.js`](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/print.js) a [`print-section.js`](https://github.com/jakubkacetl/HouseArchitekt/blob/7d51580902f8415e259e5449b5a6b9addac84a23/dist/print-section.js) | Společné rozměry pro výkres, legendu a `collectSection`. Zachovat volbu podlaží a viditelnost vrstev. |

## 2. Rozhraní mezi aplikacemi

**HouseArchitekt** v Rustu spravuje projekt, identifikátory, jednotky, vazby, validaci, historii a ukládání. **SolidCraft** dostane pracovní kopii vybraného dílu. Během úpravy spravuje parametry dílu a historii modelování. Agentům se rozděluje vývoj zdrojového kódu. Pro práci s hotovou aplikací uživatel žádný model AI nepotřebuje.

### Ověření proveditelnosti

- První kandidát pro web je [SolidCraft v0.68.0](https://github.com/tangency-labs/solidcraft/releases/tag/v0.68.0) (`97d97b0`). Před vývojem zaznamenat zvolený tag a SHA, ověřit sestavení, distribuci licenčních souborů a funkčnost v cílovém prostředí po přepisu. Verzi během jedné etapy neměnit.
- Editor se načte až na vyžádání, například z `/cad/solidcraft/?embed=editor` na stejném protokolu, hostiteli a portu jako HouseArchitekt. Ověřit doručení WASM, dostupnost `frame.contentWindow.solidcraft` a příkazů přes `commands()`. Veřejný editor na jiné doméně nelze takto přímo řídit.
- Před rozdělením práce vytvořit přes `solid.box` těleso 30 × 20 × 10 mm. Přes `inspect({measure: true})` ověřit objem 6 000 mm³ i po exportu a novém importu. Na parametrické šabloně prokázat také změnu průřezu a rozpoznání nepovoleného zásahu. Uložit výsledky včetně velikosti stažených dat a času do otevření.
- Pokud prostředí po přepisu nepodporuje vložený editor nebo nelze bezpečně určit změny, ponechat běžný editor funkční a integraci vypnutou. Řídicí agent samostatně vyhodnotí adaptér přímo v Rustu nebo výměnu souborů. Práce závislá na konkrétním rozhraní počká na ověřený prototyp.

### Dohoda o datech před paralelní prací

Následující názvy jsou návrhem pro rozhraní `CadPort`. Řídicí agent je přizpůsobí skutečnému API po přepisu. Volání JavaScriptu soustředí do jednoho webového adaptéru.

| Objekt | Obsah a pravidla |
| --- | --- |
| `CadSession` | ID relace, projektu a varianty, výchozí revize projektu a ID podlaží, zdi, otvoru a překladu. Po otevření také dočasné `document_id` a revize CAD. Prvek se vyhledává podle ID i po změně pořadí. |
| `LintelSpec` | Délka, šířka, výška a poloha v mm. Osa X vede od začátku zdi ke konci, Y sleduje příčné odsazení, Z míří vzhůru. Počátek dílu je ve středu šířky na spodní hraně začátku překladu. |
| `CadChange` | ID relace, revize zdrojů, hodnoty před a po úpravě, exportovaný detail. Pilot povolí jen šířku a výšku. Délka je šířka otvoru plus obě uložení. Odsazení, vazby, materiál a poloha zůstávají pod správou domu. |
| `CadDetail` | Volitelná příloha k ID překladu v rámci dané varianty. Obsahuje verzi schématu a šablony, verzi SolidCraftu, zdrojové parametry a `text` z `document.export`. Využít formát rozšíření Rustu, případně novou čitelně verzovanou variantu JSON. Projekt bez detailů nesmí vyžadovat CAD. |

V JSON v1 je geometrie často v metrech, například `width` překladu, zatímco `ceiling[].mm` už je v milimetrech. Převod patří pouze na hranici příslušného formátu. Po přepisu ověřit typ každého pole. Dvojí převod nebo zaokrouhlení na celé mm při importu by změnily rozměry.

Rozhraní oddělí otevření dílu, náhled změny, potvrzení uložení a uzavření relace. Každé volání vrací výsledek nebo konkrétní důvod neúspěchu. Pilot rozliší nedostupný editor, neplatný tvar, konflikt revizí, příliš velký dokument a selhání zápisu. Všechny moduly dostanou předem stejnou sadu příkladů těchto odpovědí.

### Průběh jedné úpravy

1. **Otevřít.** Snímek prvku přenést do ověřené šablony. U platné přílohy použít `document.import`, zkontrolovat chyby a novou identitu dokumentu. Při změně otvoru mimo CAD se příloha označí jako zastaralá. Nabídnout přegenerování z aktuálních hodnot a zachovat původní detail do potvrzení.
2. **Porovnat.** Získat `document.export` a parametry stejné revize. Porovnat vlastnosti, typ a počet těles, operace šablony i výslednou geometrii. Přidaný otvor, změněnou délku nebo nerozpoznanou operaci odmítnout s vysvětlením. Prosté odečtení rozměrů obálky by ztratilo například vyvrtaný otvor.
3. **Potvrdit.** Zobrazit změny v mm. Rust před zápisem znovu ověří ID, revizi projektu, limity, líce a výšku zdi, překryvy a vazby. Změnu prvku a přílohy uložit společně s kontrolou výchozí revize. Teprve po úspěchu promítnout jeden krok do historie, 2D, 3D a tisku.
4. **Potvrdit uložení editoru.** Až po zápisu zavolat `document.saved` pro exportovanou revizi. Pokud mezitím vznikla další úprava v CADu, označit ji jako neuloženou a ponechat relaci otevřenou. Již zapsanou změnu neopakovat.
5. **Zrušit nebo obnovit.** Zrušení, konflikt, neúspěšný zápis nebo ukončení editoru před potvrzením nesmí přepsat poslední uložený stav. Ignorovat opožděné odpovědi ze staré relace. Při neúspěšném zápisu nabídnout opakování. Zpět/Znovu v otevřeném CADu mění pracovní kopii, v domě mění celý potvrzený krok.

Před přijetím ověřit možnost nového načtení. U kandidátní verze nesmí JSON parametrů `document.import` překročit 16 MiB včetně kódování řetězce. Pilot přijímá soběstačný detail bez odkazů na další soubory. Při nepodporované verzi přílohu zachovat bez přepisu a otevřít stavbu z jejích běžných dat.

## 3. Pořadí práce

| Krok | Práce vyššího modelu | Současná práce nižších modelů | Podmínka pokračování |
| --- | --- | --- | --- |
| R0 → C0 | Převzít Rust, ověřit prototyp, sjednotit typy a ukázková data | Zatím žádná | Ověřený commit, rozhraní a přidělené soubory |
| W1–W4 → G1 | Sloučit první části a prověřit otevření prvku | Adaptér, převod překladu, úložiště, ovládání | Otevření a zrušení skutečného detailu bez zápisu |
| W5–W8 → G2 | Zapojit potvrzení do aplikace a prověřit selhání | Parametrická šablona, transakce, výkresy, ověřovací scénáře | Jedna úprava projde od výběru až po znovuotevření |
| Q1 → M1 | Rozhodnout o převzetí pilotu | Nezávislá ruční kontrola integrovaného sestavení | Splněny všechny scénáře níže, včetně vypnutí rozšíření |
| D0 → D1–D4 → M2 | Vymezit navazující rozsah a vyhodnotit každou část zvlášť | Profily a trámy, schodiště, prostupy a kolize, výměna CAD dat | Pro každý převzatý modul doložena shoda s projektem |

### Úsporný režim

Pro vývoj rozložený do více pětihodinových oken lze zvolit profil `usporny`. Řídicí agent má nejvýše dva pracovníky současně. Každá etapa končí samostatně ověřitelným výsledkem. Počet etap neurčuje počet oken. Podle skutečné spotřeby lze v jednom okně zvládnout více etap nebo náročný krok rozdělit.

| Etapa | Úlohy | Výsledek, na který další běh naváže |
| --- | --- | --- |
| P01 | R0 | Převzatý commit Rustu a ověřené původní funkce. Do té doby vývoj čeká. |
| P02 | C0 | Ověřený prototyp, rozhraní, vzorová data a přidělené cesty. |
| P03 | W1 + W2 | Webový adaptér a převod rozměrů překladu podle ID. |
| P04 | W3 + W4 | Uložení detailu a ovládání editoru na vzorových datech. |
| P05 | G1 | Otevření a zrušení úpravy bez změny domu. |
| P06 | W5 + W8 | Parametrická šablona a ukázkové projekty pro ruční ověření. |
| P07 | W6 | Bezpečné potvrzení změny, ošetření konfliktů a historie. |
| P08 | W7 | Přepočet půdorysu, modelu, popisku, PDF a řezu. |
| P09 | G2 | Celá úprava funguje včetně nového otevření projektu. |
| P10 | Q1 → M1 | Nezávislá kontrola T1–T8 a následné rozhodnutí o převzetí. |

Po pilotu následuje při zadání dalších funkcí šest samostatných etap. E01 připraví rozhraní (D0), E02 profily (D1), E03 schodiště (D2), E04 prostupy (D3), E05 výměnu dat (D4) a E06 společné převzetí (M2). Jednotlivé moduly E02–E05 jsou na sobě nezávislé.

[Stav pro navázání](stav.yaml) · [Postup pro jednu etapu](orchestrace-agentu.md#úsporný-režim) · [Rozpis v YAML](ulohy.yaml)

## 4. Ruční převzetí pilotu

Použít pracovní kopii domu s více podlažími. Uvedené rozměry slouží pouze k ověření chování aplikace.

| ID | Postup | Očekávaný výsledek |
| --- | --- | --- |
| T1 | Otevřít JSON v1 bez CADu, upravit zeď, vrátit změnu a uložit variantu. | Rozměry, podlaží a propojení sítí zůstávají stejné. Do prvního vyvolání se SolidCraft nestahuje. |
| T2 | Do zdi tloušťky 450 mm vložit nad otvor 1 000 mm dva překlady 100 × 160 mm s přesahy 150 mm na obou koncích a odsazením −80 a +80 mm. U druhého zvýšit výšku na 180 mm. | Obě délky jsou 1 300 mm. Druhý díl má objem 23 400 000 mm³. První se nezmění. Společný popisek rozliší oba průřezy. Jeden krok Zpět obnoví oba shodné kusy, Znovu obnoví změnu. |
| T3 | Rozšířit otvor na 1 100 mm. Zopakovat na šikmé zdi v podlaží se zápornou úrovní podlahy. | Obě délky jsou 1 400 mm. Správný díl se pozná podle ID. Zastaralá příloha nepřepíše rozměry, zachovají se příčné polohy, vazby i případné spřažení. |
| T4 | U druhého dílu z T2 zkusit postupně šířku 240 mm a 310 mm. Samostatně vyvrtat otvor do tělesa, změnit délku a vyzkoušet Zrušit. | Při 240 mm se díly překryjí o 10 mm. Při 310 mm přesáhne díl líc zdi o 10 mm. Nepovolená geometrie se nevloží. Stav domu a počet kroků historie se nezmění. |
| T5 | Během úpravy změnit zdrojový prvek v jiné relaci, zkusit opožděnou odpověď, chybu zápisu a další editaci mezi exportem a potvrzením uložení. | Žádná cizí změna se nepřepíše. Zápis se neduplikuje a uživatel vidí, která revize zůstala neuložená. |
| T6 | Uložit T2, znovu otevřít projekt, exportovat a importovat JSON jako variantu. Vyzkoušet nadlimitní detail a chybějící externí soubor. | CAD se znovu otevře se stejnými hodnotami. Varianty jsou nezávislé. Neobnovitelný detail je před zápisem odmítnut. |
| T7 | Vést řez oběma díly T2. Porovnat aktuální podlaží a celý dům, vrstvy trámů a překladů, PDF a řez A–A. | V modelu i řezu odpovídají výšky 160 a 180 mm. Skrytí vrstvy nemaže data. Popisek se netiskne dvakrát. |
| T8 | Vypnout příznak rozšíření, simulovat nedostupné WASM a otevřít projekt s uloženým detailem. | Běžný návrh, sítě a PDF fungují samostatně. Příloha přežije opětovné uložení. Po opětovném zapnutí se zkontroluje její aktuálnost. |

## 5. Co následuje po pilotu

- **D1 – Profily a trámy.** Doplnit skutečný průřez ocelového profilu, další prvky skupiny a polohu spojovacích tyčí. U profilu bez potřebných rozměrů zřetelně označit zjednodušené zobrazení.
- **D2 – Schodiště.** Začít dvěma rameny s podestou mezi určenými podlažími. Zachovat jednoduché zakreslení i návaznost na otvor ve stropě. Točité schodiště řešit po ověření této varianty.
- **D3 – Prostupy a kolize.** Porovnat trasu se stěnou nebo trámem, uvést ID a místo průniku. Řez tělesem nabídnout jako náhled s výslovným potvrzením. Odlišit dotyk od objemového průniku.
- **D4 – Výměna dat.** Nejprve ověřit STEP vybraného dílu v nezávislém prohlížeči. Pak prověřit DXF pohledu a glTF modelu v cílovém sestavení. JSON zůstává formátem projektu a PDF výkresem. IFC by vyžadovalo samostatné mapování stavebních objektů.

U každé etapy ponechat možnost vypnutí bez ztráty dat. O hlubším zapojení geometrického jádra v Rustu rozhodnout podle naměřené přesnosti, rychlosti, paměti a náročnosti údržby na stejném projektu.

## Podklady k integraci

- [Webový editor a provoz na vlastní adrese](https://docs.solidcraft.io/guide/getting-started.html#design-links-and-embeds)
- [Webové API SolidCraftu v0.68.0](https://github.com/tangency-labs/solidcraft/blob/v0.68.0/docs/browser-api.md) a [řízení dokumentu](https://github.com/tangency-labs/solidcraft/blob/v0.68.0/docs/control-protocol.md)
- [Přehled příkazů SolidCraftu v0.68.0](https://github.com/tangency-labs/solidcraft/blob/v0.68.0/docs/features.md)
- [Pravidla repozitáře](../../AGENTS.md) a [uživatelská příručka](../uzivatelska-prirucka.md)
