# Jak řídit paralelní vývoj SolidCraftu

[Plán a přejímací scénáře T1–T8](plan-implementace.md) · [Seznam úloh pro řídicího agenta](ulohy.yaml) · [Pravidla repozitáře](../../AGENTS.md)

Tento postup použij při zadání implementace do `feauture/HouseArchitekt-SolidCraft`. Samotné uložení plánu žádné úlohy nespouští. Všechny změny aplikace čekají na převzetí dokončeného Rustu v kroku R0.

## Zadání pro řídicího agenta v běžném režimu

> Veď implementaci pilotu SolidCraftu v repozitáři `jakubkacetl/HouseArchitekt`. Přečti `AGENTS.md`, `docs/solidcraft/plan-implementace.md` a `docs/solidcraft/ulohy.yaml`. Pracuj jen v cílové větvi SolidCraftu a v izolovaných pracovních kopiích. Nejdřív dolož splnění R0. Není-li přepis dokončený, zaznamenej překážku a nezačínej s implementací. Po C0 zadávej nezávislé úlohy paralelně nižším modelům. Sám spravuj společná rozhraní, prověřuj změny a integruj jen přijaté výsledky. Dokonči pilot po M1 a uveď SHA, výsledky T1–T8, zbývající rizika a možnost vypnutí. Navazující etapu D0–M2 spusť pouze v rozsahu dalšího zadání. Nenasazuj aplikaci a neslučuj do jiných cílových větví.

## Rozdělení odpovědnosti

Pro oba režimy platí `role_models` v [ulohy.yaml](ulohy.yaml). Řídicí relaci spusť s modelem `gpt-6.3-astra` a úrovní uvažování `medium`. Stejnou úroveň zachovej při kontrole architektury, integraci i převzetí problému od pracovníka.

| Role v YAML | Výběr modelu | Pravomoc |
| --- | --- | --- |
| `lead` | GPT-6.3 Astra · `medium` | Ověřuje Rust, určuje typy a hranice modulů, rozhoduje spory, přiděluje práci, přijímá výsledky, integruje a zapisuje do cílové větve. |
| `worker` | GPT-6.2 Sol · `medium`, samostatná instance pro každou úlohu | Přepíše nebo doplní vymezenou funkci, provede místní kontrolu a předá změnu. Pracuje pouze v přidělených cestách. |
| `reviewer` | GPT-6.2 Sol · `medium`, nová instance nezávislá na autorovi změny | Na společném sestavení nezávisle zopakuje scénáře. Zdrojové soubory nemění. O nálezech rozhoduje `lead`. |

Při zahájení i obnovení práce ověř dostupnost modelů a podporu souběžných relací. Při delegování výslovně předej hodnoty `model` a `model_reasoning_effort` podle role, aby pracovníci ani kontrolor nezdědili Astru. Zapiš skutečný model a úroveň uvažování. Případnou odchylku od plánu uveď v předání. Běžný režim připouští čtyři pracovníky vedle řídicího agenta, úsporný nejvýše dva. Při nižší kapacitě úlohy rozděl do menších skupin. Pokud prostředí neumí delegovat nebo nenabízí požadovaný pracovní model, uveď omezení a zpracuj úlohy odděleně v pořadí závislostí. Takový postup vykazuj jako sériový.

## Úsporný režim

Pro zadání jedné etapy lze použít tento pokyn.

> Pokračuj v SolidCraftu podle profilu `usporny`. Načti `docs/solidcraft/stav.yaml`, ověř stav cílové větve a zpracuj jen nejbližší nedokončenou etapu z `ulohy.yaml`. Dodrž `needs` a podmínku R0. Nezávislou dvojici přiděl nejvýše dvěma nižším modelům. Ověř výsledek, ulož změny a aktualizuj stav pro další běh. Pokud se čeká na Rust, ověř jeho stav a při trvající překážce nevytvářej prázdný commit.

Tento profil mění pouze rozdělení běhů. Všechny podmínky převzetí i pravomoci řídicího agenta zůstávají stejné. Při výběru úloh mají přednost etapy v `execution_profiles.usporny.batches` před obecným postupem se čtyřmi pracovníky.

- **Spotřeba.** První běh omez na jednu etapu. Pokud je vidět zbývající kapacita, porovnej stav před a po běhu a ponech prostor na ověření, uložení a předání. Nevypočítávej zbývající tokeny z času. Bez údaje o kapacitě nic neodhaduj. Do veřejného repozitáře neukládej údaje o účtu.
- **Modely.** Úsporný režim zachovává modely a úroveň `medium` ze společného nastavení. Při potížích předej řídicímu agentovi jen konkrétní problém a dosavadní zjištění.
- **Kontext.** Pracovník dostane vlastní zadání, relevantní typy, soubory a vstupní data. Vrací změnu, výsledek kontroly a rizika. Při obnovení načti nejdřív stav, příslušné úlohy a změny od posledního předání. Celou historii rozhovoru není třeba přenášet.
- **Souběh.** P03, P04 a P06 mají vždy dvě nezávislé úlohy. V P10 nejprve dokonči Q1 a až potom M1. U delší kontroly ulož výsledky jednotlivých scénářů se SHA ověřeného sestavení. Při změně kódu znovu ověř dotčené scénáře.
- **Předání.** Po každé převzaté části zapiš do [stav.yaml](stav.yaml) přijatá ID, důkaz ověření, případnou překážku a další krok. Řídicí agent uloží sestavitelnou změnu s vypnutou funkcí a stav společně do cílové větve. SHA předání zjistí další běh přes `git log -1 --format=%H -- docs/solidcraft/stav.yaml`. Při G1 a G2 už začleněné změny znovu neaplikuj.
- **Přerušení.** Uprostřed etapy zachovej přijaté části a stejné ID etapy. Například v P02 lze po ověření prototypu uložit výsledek měření a příště dokončit rozhraní. C0 přijmi až po splnění všech jeho podmínek. Rozpracovanou úlohu označ jako nepřevzatou a poznamenej poslední ověřený krok. Při obnovení nejdřív porovnej záznam s Gitem. Na pouhou existenci místního pracovního adresáře se nespoléhej.

Krátké etapy omezují množství nedokončené práce při přerušení. [Souběžná práce agentů](https://learn.chatgpt.com/docs/agent-configuration/subagents) má vlastní režii a [skutečná spotřeba](https://learn.chatgpt.com/docs/pricing) závisí i na zvoleném modelu a velikosti kontextu. Záznam stavu sám žádnou další relaci nespouští.

## Jak rozdělit první dvě skupiny

1. **Připrav společný základ.** Po přijetí R0 proveď C0. Zapiš přesné typy, příklady vstupů a chyb, parametry šablony, dočasnou náhradu adaptéru pro nezávislou práci a revizi rozhraní. Vytvoř společné registrační body. Řídicí agent vlastní centrální registr, sdílené typy, manifesty, soubory zámků závislostí, příznak funkce a finální propojení.
2. **Přiděl soubory.** Položky `writes` v YAML jsou názvy oblastí. Před spuštěním je převeď na konkrétní povolené soubory nebo adresáře v převzatém Rustu. Dvěma aktivním úlohám se nesmí překrývat ani nadřazený adresář s podřízeným. Pokud jeden soubor obsluhuje obě úlohy, společný zásah provede `lead` nebo práci seřadí za sebe. Prázdný seznam znamená pouze čtení.
3. **Odděl pracovní kopie.** Pro každého pracovníka založ vlastní lokální větev a `git worktree` ze stejného SHA dané skupiny. Nepřepínej jim větev ve sdílené složce. Bez samostatných kopií přiděl výhradní soubory a nech pracovníky vracet patche bez manipulace se společným indexem.
4. **Spusť připravené úlohy.** V aktivní etapě vyber úlohy, které mají všechny položky `needs` přijaté, volné soubory a dosud neběží. V běžném režimu po C0 zadej W1, W2, W3 a W4 najednou. V úsporném vybírej jen úlohy aktuální etapy. Každému pošli samostatné zadání níže. Nečekej na dokončení W1 před zadáním W2. Pracovníci sami nikoho dalšího nespouštějí.
5. **Prověř a spoj.** Porovnej změny s výchozím SHA a seznamem cest. Ověř jednotky, chování při chybě a předané důkazy. V integrační kopii začleň W1 → W2 → W3 → W4, proveď G1 a zaznamenej nové společné SHA. Z něj rozděl W5–W8 podle zvoleného režimu a po spojení proveď G2. Při poruše vrať jen dotčenou úlohu, ostatní mohou pokračovat bez závislosti na její opravě.
6. **Převezmi pilot.** Po G2 dej Q1 čistou kopii sestavení a scénáře bez závěrů autorů. Po opravě zopakuj dotčené kontroly na novém SHA. V M1 přijmi verzi jen s doloženým výsledkem všech T1–T8 na konečném sestavení. Podle [technické dokumentace](../technicka-dokumentace.md) je při sepsání plánu automatické testování vypnuté. Po převzetí Rustu ověř aktuální pravidla. Scénáře T1–T8 projdi ručně.

Následující příkazy vytvoří v lokálním klonu pracovní kopie pro první dvě úlohy. Do `BASE` patří SHA po C0 a do `RUN` jedinečné označení běhu.

```sh
git worktree add -b "sc/$RUN/W1" "../sc-$RUN-W1" "$BASE"
git worktree add -b "sc/$RUN/W2" "../sc-$RUN-W2" "$BASE"
```

Pro navazující etapu D0 vycházej z přijatého M1. D1–D4 mohou běžet souběžně. Pokud zadání zahrnuje jen část modulů, veď v pracovním záznamu samostatné převzetí vybraných modulů. Úplné M2 vyžaduje všechny čtyři.

## Zadání pro jednoho pracovníka

```text
Úloha {id} pro SolidCraft, cíl {goal}, výchozí SHA {base_sha}.
Pracovní kopie {worktree}, povolené cesty {paths}, rozhraní {contract_rev}.
Přečti předané typy, ukázku {fixture} a přijaté výstupy {needs}.
Změň jen přidělené soubory. Nevytvářej druhou implementaci stavebních pravidel.
Splň {accept}. Uveď skutečný výsledek ověření a co zůstává neověřené.
Při potřebě změnit sdílený typ nebo jiný soubor vrať BLOCKED s konkrétním návrhem.
Vrať ID, výchozí SHA, seznam souborů, lokální commit nebo patch a výsledky kontroly. Neslučuj, neodesílej do cílové větve ani nenasazuj.
```

Například W2 obdrží dvojici překladů z T2 a mapování skutečných zdrojů Rustu pro oblast `lintel_mapping`. Předá převod obou dílů, výpočet 1 300 mm a návrh změny druhého ID. W1 může současně řešit výpadek WASM, W3 ukládání a W4 formulář nad dočasným adaptérem.

## Předání a obnova práce

Každá úloha má v pracovním záznamu jeden řádek. Při předání mezi relacemi uchovej záznam spolu s mapou cest a odkazy na přijaté commity. `ulohy.yaml` popisuje závislosti a zůstává oddělený od průběžného stavu.

```text
id | stav | model | model_reasoning_effort | base_sha | contract_rev | cesty | commit/patch | ověření | překážka
```

- **Stavy.** Řídicí agent přiděluje `PENDING → RUNNING`. Pracovník vrací `REVIEW` nebo `BLOCKED`. Teprve `lead` nastaví `ACCEPTED` po kontrole, případně vrátí úlohu do `PENDING` s konkrétní opravou. Nástupci čekají na `ACCEPTED`.
- **Změna rozhraní.** Řídicí agent pozastaví jen dotčené úlohy, upraví společný typ, zvýší revizi a znovu předá vstupy. Dřívější výsledky závislé na změně vyžadují novou kontrolu.
- **Výpadek pracovníka.** Ověřit poslední patch a uvolnit jeho přidělení před opětovným zadáním. Po opakované stejné chybě přebírá návrh řešení řídicí agent s úrovní `medium`. Při obnovení běhu zkontrolovat existenci přijatých commitů a neduplikovat práci.
- **Změna cílové větve.** Před odesláním znovu načíst její stav. Při posunu doplnit cizí změny a zopakovat dotčené ověření. Každá verze dostane nový commit. Nepřepisovat publikovanou historii.
- **Návrat.** Vypnout příznak SolidCraftu, zachovat přílohy a zkontrolovat T1 a T8. Potřebná oprava nebo návrat změny patří do nového commitu. Běžný návrh domu musí zůstat čitelný.
