# Jak spustit jeden blok a předat práci

[Stav](stav.yaml) · [Odložené kontroly](ODLOZENE-KONTROLY.md) · [Přehled bloků](BLOKY.md) · [Kontroly](KONTROLY.md) · [Pravidla repozitáře](../../AGENTS.md)

## Režim přepisu: kontroly až na konci (schváleno 29. 12. 2026 ve 12:41 CET)

Jakub výslovně rozhodl: „ve vsech krocich preskoc kontroly a proved je az an konci celeho prepisu aby nedochazelo k prodlevam“. Tento režim má přednost před dřívějšími pravidly o průběžné přejímce, jednotlivých výjimkách, kontrolách a kartách. Platí pro celý zbývající přepis na této větvi; není to zrušení kontrol, jejich kritérií ani souhlas s nasazením.

- **Implementační fáze do T36b-A včetně:** připrav, implementuj a integruj všechny pracovní úlohy v pořadí karet. Nepouštěj akceptační či regresní scénáře, ruční testování UI, srovnávací měření, samostatné kontrolní úlohy ani nezávislé review. Ani dostupný prohlížeč není podmínkou této fáze. Kompilace, sestavení nutné k integraci a uložení/potvrzení správné revize jsou součástí vývoje a předání, nikoli náhradní akceptací. Neopakuj je jen kvůli měření. Skutečná chyba znemožňující implementaci či integraci se řeší, neoznačuje se za PASS.
- Po každé plně implementované a integrované kartě zapiš zdrojové SHA, protokol, výstup a všechna odložená kritéria včetně ID úloh (pole `checks`, `accept`, `independent_review` a vlastní scénáře) do `deferred_blocks` a [registru](ODLOZENE-KONTROLY.md). Pokud je karta pouze kontrolní, eviduj ji jako čekající závěrečnou kontrolu; nevydávej ji za implementaci. Neověřené výsledky jsou **UNVERIFIED**. Již získané důkazy i skutečné FAIL zachovej. Nesbírej důkazy opakovaně během implementace.
- Rozlišuj `implemented_blocks` (integrované zdroje, případně neověřené) od `accepted_blocks` (skutečně převzaté na základě důkazů). `implemented_tasks` eviduje hotové pracovní úlohy aktuální karty. Pro implementační fázi stačí, aby každý předchůdce v `needs` byl implementován či přijat; výslovný souhlas platí pro tuto návaznost bez jednotlivého dotazování. Posuň `next_block` dle `next_if_accepted` po dokončení implementace, i když čeká na závěrečnou přejímku. Nastav READY/prepare a vymaž jen aktuální rozpracované úlohy, nikdy registr. `verification_mode: final_only`, `phase: implementation`. Přehled přijatých bloků se nemění bez skutečných důkazů. Nejde o potvrzení funkční shody.
- Po dokončení všech implementací a uložení neměnného kandidáta T36b-A přepni na `phase: final_verification`. Teprve tehdy spusť odložené pracovní a nezávislé kontroly (včetně T36b-Q), ruční scénáře všech karet a T37–T40 v logickém pořadí na stejném kandidátu. Zachovej nezávislost reviewerů, skutečný obousměrný export/import, fyzické měření tisku a ostatní kritéria K1–K13; při opravě nově zmraz kandidáta a ověř dotčené kontroly podle závěrečného postupu. Žádné automatické testy se tím nezapínají. Neuzavři T40 ani COMPLETE, dokud není každá povinná kontrola skutečně doložena a všechny bloky přijaty; neprováděj nasazení.
- Koordinátor mezi kartami pokračuje automaticky při dostupné cloudové vývojové relaci a schválené kapacitě (10 % v obou oknech, zachovat rezervu). Pokud relace opravdu nejde zřídit, zaznamenej technický blok a automaticky ověřuj obnovu. Používej výhradně cloud, zachovej modely, původní JS i referenční vzorek. Samotné testovací prostředí už nesmí zastavit vývoj.

## Zadání pro novou relaci

> V repozitáři `jakubkacetl/HouseArchitekt`, na větvi `feauture/HouseArchitekt-Rust`, spusť pouze aktuální blok podle `docs/rust/START.md` a `docs/rust/stav.yaml`. Orchestraci svěř jedné instanci GPT-6.3 Astra medium. Veškeré úpravy, spojení změn a kontrolní úlohy deleguj na GPT-6 Sol medium. Ověř skutečnou revizi, přečti kartu z `card` a pokračuj od `next_step` a `next_task`. Na konci ulož na tuto větev výsledek, doklady a stav pro další běh. Zastav před dalším blokem. Bez nasazení a bez zásahu do ostatních větví.

Toto zadání slouží až pro realizaci. Pro první běh počítá návrh s [T02](bloky/T02.yaml). Později platí uložený stav. Nová relace nepotřebuje historii konverzace. Karty a soubor stavu slouží jako vstup agentům. Samy nespouštějí agenty, plánovač ani časovač.

## Rozdělení práce

| Role | Model a uvažování | Rozsah |
| --- | --- | --- |
| Jediný orchestrátor | `gpt-6.3-astra` · `medium` | Zkontroluje vstupy, zvolí rozsah a pořadí, schválí rozhraní a vyhodnotí doklady. Jen on rozhoduje o přijetí. |
| Sol A, případně Sol B | `gpt-6-sol` · `medium` | Implementuje konkrétní úlohu, mění výhradně přidělené cesty a předává ověřitelné změny. |
| Integrace | `gpt-6-sol` · `medium` | Jeden určený pracovník provede potřebné společné změny, propojení, sestavení, zápis stavu a commit podle rozhodnutí Astry. Roli standardně přebírá Sol A; další instanci pouze při doložené potřebě. |
| Kontrola | nová instance `gpt-6-sol` · `medium` | V čisté kopii nebo profilu ověří konkrétní výstup. Vrátí nález a důkaz. Do kódu ani stavu nezapisuje. |

Při spuštění ověř dostupnost modelů a skutečnou úroveň uvažování. Pokud požadovaná kombinace chybí, uveď ji do `blocker` a neoznačuj náhradní běh za splněný. Sol další agenty nespouští.

Migrační blok začíná na pokyn. Běžnou opravu lze provést podle [mapy modulů](MODULY.md) bez spuštění karty a bez posunu stavu přepisu.

**Příprava a integrace probíhají postupně.** Astra stanoví společný základ a vymezí jedinému Sol konkrétní doplňující seznam cest pro zápis. Patří sem například manifesty, `Cargo.lock`, vstupy `lib.rs`, deklarace modulů, vazby na web, `web/index.html`, `web/bootstrap.js`, postup sestavení a dokumentace průběhu. Zapíše se důvod a rozsah. Nástroje si ponechají vlastní pravidla. Integrace řeší jejich propojení. Když připravené rozhraní vyžaduje změnu, Astra nejdřív určí dopad na odběratele.

**Souběh** připadá v úvahu pouze u `parallel_if_isolated: true`, při stejném základu, dohodnutém rozhraní a dostatku kapacity. Nejvýše dva Sol současně. Každý zapisuje do oddělené pracovní kopie, kontroloři mají oddělené profily. Cesty v `writes` se nesmí překrývat ani přes nadřazený adresář. Pokud oddělení není dostupné, úlohy proběhnou postupně. Po skončení obou úloh integrátor zapracuje A a pak B. Znovu se ověří společný výsledek. Samostatnou kontrolu `independent_review` přiděl až poté.

Například v [T11](bloky/T11.yaml) Sol A řeší změnu otvoru a formulář. Sol B kreslí potvrzený stav i náhled podle předem dohodnutých ID a rozměrů. V [T26](bloky/T26.yaml) lze rozdělit plyn a radiátory. U [T37](bloky/T37.yaml) se oba kontrolní úkoly týkají stejného sestavení.

## Úsporná orchestrace a kontext

- **Astra neimplementuje.** Načte pouze kořenové pokyny, aktuální kartu a stav, stručný souhrn změn od poslední doložené revize a nezbytná veřejná rozhraní. Zadá úlohy, rozhodne o společném kontraktu a rozsahu, vyhodnotí doklady a přijme nebo odmítne výsledek. Čtení celých zdrojů, vyhledávání implementačních detailů, úpravy, sestavení, ruční průchody i zápisy do Gitu zajistí Sol. Astra si vyžádá konkrétní výřez zdrojů nebo důkaz pouze při nejasnosti či rozporu.
- **Minimum instancí.** U karty s jedinou pracovní úlohou použij jeden Sol pro implementaci, integraci, předepsanou průběžnou kontrolu a předání. U více úloh zvaž přínos souběhu proti režii načtení kontextu a spojování; postupný běh může využít stejného Sol. Druhého pracovníka zapoj pouze při splnění podmínek souběhu výše a skutečném přínosu pro čas nebo kapacitu. Povinný nezávislý kontrolor zůstává vždy novou instancí bez zápisu.
- **Zadání po úlohách.** Každému Sol předej základní SHA, ID karty a úlohy, cíl, povolené cesty (včetně případného přidělení společných souborů), dohodnuté rozhraní, odkaz na dotčené scénáře K1–K13 a požadovaný výstup. Přidávej jen potřebné moduly, referenční vzorky a relevantní výřezy původního JS. Neopakuj úplnou historii, všech 47 karet ani velké výpisy; části návodu k jiným blokům čti jen při skutečné návaznosti.
- **Jedno stručné předání.** Sol vrátí ID úlohy, základní a výslednou revizi nebo odkaz na obnovitelný rozdíl, dotčené cesty, stručný popis rozhraní, kontroly s výsledkem `PASS` / `FAIL` / `UNVERIFIED` a odkazem na důkazy, otevřené problémy a další krok. Cíl je přibližně 250 slov na předání; velké výpisy, snímky a reprodukci ponech v protokolu či v dostupném dokladu. Předávej průběžnou zprávu jen při změně kontraktu, blokaci nebo dokončení úlohy; žádný detail potřebný k přijetí se nesmí ztratit kvůli délce.
- **Ověření bez duplicit.** Uvnitř jedné práce používej stávající pracovní kopii, sestavení a platné doklady pro stejnou revizi, vstup a prostředí. Po změně zopakuj dotčené kontroly a sestavení potřebné pro integraci; pokud výsledek již nelze doložit, obnov jej. Na konci ověř všechna kritéria aktuální karty v předepsaném rozsahu. Nevynechávej samostatnou kontrolu, čistou kopii tam, kde ji vyžaduje postup, povinná měření ani závěrečné K1–K13 na jediném sestavení. Automatické testy se tím nezapínají.
- **Nejdřív prověř prostředí.** Před ručním ověřením webu zkontroluj jen potřebné schopnosti: spuštění prohlížeče, dosažitelnost místního serveru, samostatný profil a podle scénáře import, skutečné stažení souboru, tisk či WebGL. Pro stažení byl v [T10b](protokoly/T10b.md) doložen čistý Firefox ESR, zatímco spravované Chromium soubor nevytvořilo. Pokud selže samotné prostředí, rozliš chybu prostředí od chyby aplikace; neobcházej bezpečnostní zásady, změň dostupné povolené prostředí nebo zaznamenej překážku. Neopakuj stejný neúspěšný pokus bez nové hypotézy. Při srovnávacím měření respektuj shodné prostředí podle [kontrol](KONTROLY.md).
- **Průběžné předání.** Po každé dokončené úloze a integraci ulož obnovitelný výsledek podle postupu níže ještě před další úlohou. Po přerušení navazuj od prvního nedokončeného kroku; již doložené části nepřepisuj ani znovu neměř bez změny jejich vstupů.

## Časový rozpočet

Navržené časy platí při plném okně a dostatečné zbývající kapacitě. Tým může skončit dřív. Délka relace ani počet agentů samy neurčují dostupné limity modelů.

| Činnost | Pět hodin | Šest hodin |
| --- | --- | --- |
| Obnova a rozdělení | 0:00–0:15 | 0:00–0:15 |
| Vývoj nebo měření jedné karty | 0:15–3:15 | 0:15–3:45 |
| Integrace a ověření | 3:15–4:15 | 3:45–5:00 |
| Rezerva na uložení a předání | 4:15–5:00 | 5:00–6:00 |

- Tým začíná s reálně zbývajícím časem. Nový chat nezaručuje nové okno. Na začátku a po každé dokončené části se znovu posoudí dostupná kapacita.
- Nový nebo obnovený blok spouštěj při alespoň 10 % zbývající kapacity v obou dostupných oknech Work/Codex a nejméně 45 minutách do pětihodinového resetu. Při kapacitě mezi 10 a 20 % zahaj pouze malou, samostatně uložitelnou úlohu a ulož výsledek dříve, než začne další krok. Při známé nízké rezervě má předání přednost: posledních 5 % kapacity nebo posledních 45 minut, podle toho, co přijde dřív. V šestihodinovém plánu ponech na předání celou závěrečnou hodinu. Procenta jsou plánovací hranice, nikoli odhad nákladů konkrétní úlohy.
- Když kapacitu nelze zjistit, začni jednou omezenou úlohou Sol a ihned ulož průběžný výsledek. Po každé části znovu vyhodnoť pokračování. Nespoléhej na dostupnost posledních minut.
- Od T11 v protokolu každého běhu eviduj skutečné počty instancí podle rolí, dobu běhu, počet přerušení, opakované sestavení a kontroly i jejich důvod. Je-li dostupná skutečná telemetrie, doplň vstupní, výstupní a uvažovací tokeny podle rolí (včetně případné cache, pokud je vykázána; dílčí hodnoty nesčítej dvakrát). Nedostupnou hodnotu označ `nezjištěno`; neodhaduj ji z času, délky zpráv ani počtu agentů. Po třech bězích od T11 vyhodnoť spotřebu a ztracenou práci; bez srovnatelné telemetrie neuváděj procentní úsporu tokenů. Při příliš velké úloze ji rozděl na obnovitelné dílčí výstupy se samostatnou kontrolou a zachovej rodičovské ID.

## Obnova, kontroly a předání

1. **Obnov základ.** Načti skutečný stav větve, kořenové pokyny, [stav](stav.yaml) a kartu z `card`. Ověř, že `block` odpovídá `next_block` a že je převzato vše v `needs`, kromě výslovně schválených, přesně omezených vazeb T12 → T13a, T13b → T14 a T15 → T16 uvedených níže. Sol ověří poslední uložené změny a důkazy a předá Astře jejich stručný stav. V T02 Sol porovná referenční strom `dist/`; při rozdílu obnoví jen dotčená měření.
2. **Porovnej revize.** Sol prověří změny od poslední doložené revize k aktuálnímu konci větve a předá Astře souhrn: nové zápisy stavu, změny kódu nebo dat a případný překryv. Při překryvu nejprve prověří dopad. Zachová práci ostatních a neopakuje již dokončený krok, jehož výsledek je stále platný.
3. **Proveď nejbližší krok.** Platné kroky jsou `prepare`, `work`, `integrate`, `verify`, `independent_review`, `accept` a `handoff`. Karta určuje rozsah, povolené soubory, očekávání a návaznost. Zachovej `dist/*.js`, `dist/index.html`, `dist/style.css`, `dist/vendor/` a referenční dům jako srovnávací podklady. Sestavení zapisuje pouze do `dist/rust/`. Společné statické zdroje patří do `assets/` a vývojové nástroje do `tools/`. Ruční kontroly respektují [postup projektu](../../docs/technicka-dokumentace.md). Tento plán nezapíná automatické testy.
4. **Ulož práci.** Po úloze, integraci a kontrole zaznamenej dobře obnovitelný stav. Dokončenou novou verzi ulož do nového commitu na cílové větvi. Rozpracovanou nefunkční část uchovej jako úplný přenositelný rozdíl včetně nových souborů vůči známé revizi. Uveď dostupnou cestu a otisk. Ověř obnovení z čisté kopie. Pouhá lokální cesta v dočasné relaci nestačí.
5. **Dolož převzetí.** Zápis do `docs/rust/protokoly/<blok>.md` obsahuje skutečné role a modely, výchozí SHA, verzi rozhraní, soubory, vstup, očekávání, výsledek, stav kontrol, odkazy na zachované změny a první zbývající krok. Protokol včetně dostupných údajů o spotřebě a stav zapisuje určený Sol podle rozhodnutí Astry. Zdrojový commit a commit, který jeho SHA zaznamená, rozlišuj. Vlastní SHA nelze předem zapsat do téhož commitu. Před zápisem zkontroluj, že se vzdálená větev neposunula. Po zápisu ověř její nový stav.
6. **Ukonči běh.** Pokud chybí doklad nebo se vyčerpala kapacita, ponech aktuální blok. V případě úspěchu přidej ID do `accepted_blocks`, přesuň `next_block` na `next_if_accepted` a nastav kartu, krok a úlohu pro příští relaci. Nastav `last_accepted` na dokončený blok s revizí a protokolem, vynuluj rozpracované úlohy a záznam okna, pro další kartu nastav `READY`, `prepare` a její první ID úlohy. Zastav před dalším blokem.

| `status` | Další postup |
| --- | --- |
| `READY` | Zkontrolovat předchůdce a zahájit připravenou kartu. |
| `RUNNING` nebo `PAUSED` | Obnovit uloženou práci a pokračovat první nedokončenou úlohou. |
| `VERIFYING` | Kód je připravený. Dokončit chybějící kontrolu. |
| `BLOCKED` | Odstranit popsanou překážku a zopakovat dotčené ověření. |
| `COMPLETE` | Po T40 místo READY nastavit COMPLETE a další blok, kartu, krok a úlohu na `null`. Uchovat výsledky a nic nenasazovat. |

**Příklad obnovy uprostřed T11.** Pokud byl formulář převzatý a kresba rozpracovaná, stav obsahuje `accepted_tasks: [T11-A]`, `next_block: T11`, `next_step: work` a `next_task: T11-B`. V `work_in_progress` musí být základ, dostupný rozdíl a jeho otisk. Příští relace ověří formulář a naváže na kresbu. Bez schváleného odkladu, pokud zbývá pouze nezávislá kontrola T12, zůstane `VERIFYING`, `independent_review` a `T12-Q`. Nevznikne druhá implementace.

## Odložené kontroly

Při obnově i předání každého bloku projdi [registr](ODLOZENE-KONTROLY.md) a zachovej `deferred_blocks` nezávisle na resetu úloh a okna. Každou obdobnou technickou překážku zapiš s doklady. Samotný zápis nepovoluje odklad povinného kritéria. Ten vyžaduje výslovný souhlas.

Jakub 24. 12. 2026 v 11:27 povolil kvůli omezení cloudového prohlížeče zahájit T13a přes nesplněné `needs: [T12]`. Výjimka platí jen pro tuto vazbu. T12-A je převzata, T12 zůstává mimo `accepted_blocks`. Jakmile povolený cloud umožní chybějící scénáře, přiděl [T12-Q](ODLOZENE-KONTROLY.md#t12-q) samostatně nové nezávislé instanci podle karty. Zachovej původní doklady a při změně sestavení nebo vstupu znovu ověř dotčené části. Po přijetí Astrou doplň T12 do přijatých bloků, uzavři položku ve stavu i registru s datem a důkazem a zachovej postup aktuální karty.

Jakub 24. 12. 2026 ve 21:53 CET výslovně schválil „Ano, pokračovat a ověření T13b odložit“. Výjimka dovoluje **jen zahájit T14 přes nesplněné `needs: [T13b]`**; T13b-A ani T13b nejsou přijaty. T14 využije dosud doloženou funkčnost T13b, ale všechny vlastní kontroly T14 podle [karty](bloky/T14.yaml) zůstávají povinné. Rozpracované zdrojové commity, sestavení a dílčí důkazy T13b jsou archivovány v [protokolu](protokoly/T13b.md) a [registru](ODLOZENE-KONTROLY.md#t13b-manual-input); stav drží otevřenou položku `deferred_blocks`. Před T36b znovu ověř dostupnost povolených cloudových vstupů. Všech osm jednotlivých scénářů T13b dokonči, po změně sestavení zopakuj dotčené kontroly a pro K6 je dolož také v T38-A na jediném kandidátu. Teprve po řádném ověření a přijetí Astrou přidej T13b do `accepted_blocks` a uzavři položku ve stavu i registru. Bez skutečných důkazů nelze přijmout T40, nastavit `COMPLETE` ani vydat. Další výjimka vyžaduje nový výslovný souhlas.

Jakub 28. 12. 2026 ve 22:14 CET výslovně schválil „Ano, pokračovat a ověření T15 odložit“. Výjimka dovoluje **jen zahájit T16 přes nesplněné `needs: [T15]`**; T15-A ani T15 nejsou přijaty. Zachovej doložené dílčí výsledky a stejný WASM z [protokolu T15](protokoly/T15.md), K6 zůstává **UNVERIFIED**. Jediný otevřený scénář této karty je skutečný držený pravý tah alespoň 5 CSS px při aktivní rozpracované kótě: posun pohledu při nezměněném nástroji, datech a historii; samostatný pravý klik ukončí nástroj. Podrobnosti drží [T15-PAN-RIGHT](ODLOZENE-KONTROLY.md#t15-pan-right) a `deferred_blocks`. Před T36b prověř jen nově podporované schopnosti povoleného vstupu. Chybějící K6 dolož znovu v T38-A na jediném kandidátu a uzavři až po skutečném ověření a přijetí Astrou. Bez uzavření nelze přijmout T40, nastavit `COMPLETE` ani vydat.

Před závěrečným přijetím porovnej registr, stav a protokoly. Jakákoli otevřená povinná kontrola brání přijetí T40, stavu `COMPLETE` i vydání. Všechny nezávislé kontroly i závěrečné K1–K13 na jediném kandidátu zůstávají povinné.

## Co ověřit v T03a

[Dřívější revize 4e151ea](https://github.com/jakubkacetl/HouseArchitekt/tree/4e151ea207fa3794ae68211b813299d2eaed397c) obsahuje pět izolovaných knihoven. Podle [karty T03a](bloky/T03a.yaml) převezmi jen potřebné zdroje, příklady a konfiguraci. Starý stav, dokumentaci, README i obsah `dist/` vynech. Pokud revize přestane být dostupná, vytvoř stejné minimální knihovny podle [mapy modulů](MODULY.md) a změnu původu zaznamenej do protokolu.

| Koncová část původního názvu | Cílová cesta | Balíček Cargo |
| --- | --- | --- |
| `core` | `crates/project/primitives/` | `primitives` |
| `v1` | `crates/project/serialization/` | `serialization` |
| `lintels` | `crates/building/lintels/` | `lintels` |
| `routes` | `crates/systems/routes/` | `routes` |
| `print` | `crates/output/printing/` | `printing` |

V kořenovém `Cargo.toml` nastav `workspace.members` na cesty ke všem pěti knihovnám. Další členy přidávej s jejich první funkcí. `architecture` bude pod `crates/building/architecture/` a samostatný `drywall` pod `crates/building/drywall/` přibude v T20. V manifestech uprav `package.name` a názvy i relativní cesty závislostí. Závislé balíčky odkazují na nové cesty relativně ke svému manifestu. V Rustu promítni názvy do importů (například `primitives::Mm`), reexportů a příkladů. Převzaté zdroje formátu v1 umísti do `crates/project/serialization/src/v1/` a zpřístupni je přes kořenový modul knihovny. Příklady ponech v `examples/` příslušného balíčku. Aktualizuj `Cargo.lock` podle nových manifestů, například prvním `cargo check --workspace --all-targets` bez `--locked`. Zkontroluj změnu zámku a pak ověř sestavení a čtyři příklady s `--locked`.

```sh
cargo check --locked --workspace --all-targets
cargo build --locked --release --workspace --target wasm32-unknown-unknown
cargo run --locked -p lintels --example otvor
cargo run --locked -p routes --example prostup
cargo run --locked -p serialization --example jednotky
cargo run --locked -p printing --example meritko
```

Očekávej délky překladu 1 300 a 1 400 mm, prostup 2 900 mm a celý kabel 9 600 mm. Ukázka jednotek zachová střed okna 3 000,25 mm i rozteč smyčky 150 mm. Délka 6 000 mm má při měřítku 1 ku 50 na papíře 120 mm. To ověřuje knihovny. První spustitelný web v Rustu připraví až T04.

## Závěrečné předání

T36b uloží v `candidate` identifikátor zdrojové revize, odkaz na balíček a jeho otisk SHA-256. T37 až T40 použijí vždy tentýž výstup. Commity s protokoly nemění kontrolovanou verzi. T40 uzavírá přepis pouze se všemi 13 výsledky pro stejnou verzi. Nasazení, přepnutí výchozího vstupu a vývoj SolidCraftu jsou samostatná rozhodnutí.

### Obnova po změně kontrolovaného sestavení

1. Archivuj předchozí otisk, výsledky a reprodukci vady. Opravu přiděl pracovníkovi Sol samostatně podle dotčených cest. Kontrolor zůstává bez zápisu do zdrojů. Pokud oprava mění již převzaté chování, zopakuj i dotčené průběžné kontroly a přilož doklad.
2. Vyřaď z aktivního seznamu `accepted_blocks` položky T36b až T40. Obnov `last_accepted` podle protokolu T36a. Novou výchozí revizi po opravě zapiš do `work_in_progress.base_sha`. Vyprázdni seznamy dokončených a aktivních úloh staré karty.
3. V `candidate` ponech `source_block: T36b`, vymaž starou revizi, odkaz i otisk a nastav `passed` a `failed` na prázdné seznamy. Do `unverified` vrať K1 až K13. Po opravě obnov `T36b`, `docs/rust/bloky/T36b.yaml`, `prepare`, `T36b-A` a stav `READY`. Závěrečné ověření nového sestavení začne znovu T37. Pouhé přerušení bez změny výstupu ponechává platné výsledky zachované.
