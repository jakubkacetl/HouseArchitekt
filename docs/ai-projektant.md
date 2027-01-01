# Ovládání HouseArchitektu pomocí AI

**První milník** je český povel „Změň šířku vybraných dveří na 90 cm“. Uživatel uvidí původní a novou šířku ve výkresu, změnu potvrdí nebo odmítne a může ji vrátit jediným krokem. Automatický návrh tras, technické výpočty a posouzení podle ČSN zůstávají samostatným rozšířením.

## Stav přepisu a dopad na návrh

Rozbor zdrojového kódu větve `feauture/HouseArchitekt-Rust` na revizi [7410ab9](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/docs/rust/stav.yaml). Větev AI vznikla z main na revizi 7d51580 a převzala tuto verzi Rustu [sloučením #9](https://github.com/jakubkacetl/HouseArchitekt/pull/9). Odkazy vedou na převzatou revizi.

Podle evidence vývoje jsou bloky do T36b implementované. Závěrečné ověření T37-A je blokované. Chybí průkazný export a opětovný import JSON v nativním dialogu pro K1/K4/K5b a ověření drženého gesta K3. Celá sada K1–K13 má stav UNVERIFIED. Stav implementace vychází ze čtení kódu, funkčnost za běhu zatím není potvrzena.

| Co už Rust nabízí | Co doplnit pro AI |
| --- | --- |
| [VariantProject ve WebAssembly](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/crates/browser/src/storage/projects/mod.rs) zpřístupňuje přes jeden editor například `network_overview`, `material_report`, `opening_snapshot`, `route_snapshot` a `electrical_snapshot`. | Připravit malý výběr dat pro konkrétní dotaz. Výsledky číst z potvrzené varianty a uvést rozsah soupisu. |
| [Editor](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/crates/project/editor/src/project/mod.rs) podporuje náhled, potvrzení, zrušení, undo a redo. VariantProject má specializované metody pro otvory, stěny, trasy i jednotlivé profese. | Převést povel na povolenou operaci a použít stejné doménové kontroly jako ruční editor. Zabránit střetu s rozpracovaným gestem. |
| [Revision](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/crates/project/editor/src/revision/mod.rs) identifikuje stav uvnitř relace. | Navázat požadavek na relaci, revizi a výběr pomocí dočasného identifikátoru spravovaného aplikací. Při změně kontextu zahodit starou odpověď. |
| [RouteDraft](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/crates/browser/src/route_draft.rs) pracuje s body v mm. [Modul tras](https://github.com/jakubkacetl/HouseArchitekt/blob/7410ab9140f68fcea117025892480d0c62ab3445/crates/systems/routes/src/lib.rs) poskytuje geometrii a vazby. | Pro kreslení požadovat jednoznačné koncové body a průběh. Automatické hledání trasy řešit později. |

**Hromadné povely vyžadují zvláštní postup.** Editor při každém `update_preview` vytváří kandidáta z potvrzeného projektu. Čtyři postupné aktualizace proto samy o sobě nezaručí čtyři zásuvky. Všechny položky dávky aplikovat uvnitř jedné úpravy kandidáta. Při chybě jediné položky zahodit celou dávku a označit problém. Potvrdit ji jako jeden krok historie.

## Pořadí vývoje

**Souběžně s T37** připravit kroky 1–2 nad ukázkovými daty ve větvi AI. Zachovat neměnný kandidát T37. Kroky 3–6 napojit přímo na Rust/WASM ve větvi AI. Při přebírání dalších oprav z větve Rust znovu porovnat podpisy metod. Před vydáním ověřit regresní scénáře na výsledné kombinaci. Samostatnou implementaci editací nad původními skripty z main vynechat.

| Krok | Dodávka | Podmínka dokončení |
| --- | --- | --- |
| 1. Katalog povelů | Definovat typované operace pro přehled sítí, výběr podlaží a změnu šířky otvoru. U každé popsat parametry, jednotky a způsob potvrzení. | Stejný význam českých formulací vede ke stejné operaci. Neznámá akce se odmítne a nejasný cíl vyvolá dotaz. |
| 2. Chat a služba | Panel s rozsahem sdílených dat, společné rozhraní poskytovatelů a první připojení. | Ověřit strukturovanou odpověď, chybu přihlášení, časový limit a zrušení požadavku. Ruční práce pokračuje i bez AI. |
| 3. Čtení a pohled | Napojit přehled sítí na `network_overview`, soupis na `material_report` a výběr podlaží na `select_floor`. | Výsledek souhlasí s ručním ovládáním pro stejné filtry. Při shodných názvech se nabídne výběr podle podlaží a ID. |
| 4. První editace | Zprovoznit změnu šířky dveří podle postupu níže. | Odmítnutí, neplatný rozměr ani pozdní odpověď nezmění projekt. Potvrzení lze vrátit a obnovit. |
| 5. Rozšíření povelů | Přidávat po skupinách stěny, trasy, elektro, vodu a vytápění. Pro tisk využít `pdf_pages` a potvrzení exportu. Doplnit zbývající poskytovatele. | Každá povolená akce má ruční protějšek, příklad platného povelu a případ odmítnutí. Stejné scénáře projdou u všech tří poskytovatelů. |
| 6. Dávky a vydání | Doplnit společný náhled pro více prvků, prověřit historii a opětovné načtení projektu. | Čtyři zásuvky vzniknou společně, jedno undo odstraní všechny čtyři. Chybná třetí položka nezapíše nic. Export a import zachová vazby. |

Odhad 30–56 hodin z předběžné diskuse nepoužívat jako závazný termín pro kompletní ovládání. Po kroku 4 vyhodnotit skutečný čas na jeden typ editace, počet požadovaných operací a práci na dávkách. Dokončení T37 sledovat odděleně.

## Průchod prvním povelem

1. Aplikace načte přes `opening_snapshot` vybraný otvor. Lokálně uchová ID podlaží, stěny a otvoru, původní šířku a kontext požadavku. Bez výběru požádá o označení dveří.
2. Model vrátí například `{"action":"resize_selected_opening","width_mm":900}`. Jde o návrh formátu zprávy. Aplikace ověří schéma, jednotky a aktuálnost cíle. Parametry pole a překladu odvodí podle stávajícího formuláře.
3. Pokud právě probíhá ruční gesto, počká na jeho dokončení a znovu ověří kontext. Zavolá `begin_opening_preview` a po úspěchu `update_opening_preview`. Při chybě zruší pouze vlastní náhled.
4. Výsledek zobrazí přes `preview_opening_plan`. Před potvrzením znovu ověří vlastnictví náhledu. Použije `commit_opening_preview` nebo `cancel_opening_preview`. Úspěch oznámí až podle výsledku editoru.

## Rozhraní a bezpečnost

- **Panel AI** ukazuje aktivní podlaží, síť, výběr a navrhované změny. Uživatel může návrh zrušit i během čekání na odpověď.
- **Serverová služba** ověří uživatele, drží klíče mimo prohlížeč a omezuje spotřebu. Model smí jen navrhovat povolené operace. Aplikace nespouští vrácený kód ani pokyny vložené do názvů objektů.

## Poskytovatelé a data

Připravit společné rozhraní pro OpenAI API, Google Gemini API a Anthropic Claude API. Konkrétní model vybírat podle úspěšnosti českých povelů, správnosti strukturovaných odpovědí, ceny a odezvy na stejných ukázkových projektech. Účtování API ověřit odděleně od předplatného chatu.

Před prvním odesláním ukázat uživateli poskytovatele a rozsah sdílených dat. Posílat jen potřebné údaje vybraných prvků. Pro vysvětlení kontroly obvykle stačí její výsledek, jednotky a anonymní ID. Vynechat adresu, podklady PDF a celý projekt, pokud je úloha nepotřebuje. Při výpadku neměnit poskytovatele bez souhlasu. Do provozních záznamů neukládat klíče ani obsah projektu.

## Navazující rozšíření mimo plán ovládání

Následující témata mají vlastní požadavky na data a odborné ověření. Jejich realizace není podmínkou dokončení kroků 1–6.

### Kontroly rozvodů

Následující tabulka vymezuje plánovaný rozsah. Každá kontrola vyžaduje samostatné ověření výpočtu a vstupů.

| Oblast | Potřebné podklady | Co prověřit |
| --- | --- | --- |
| Elektroinstalace | Příkony, vodiče, způsob uložení, jištění, geometrie zón | Zatížení okruhů, průřezy, ochranné zóny |
| Vodovod | Odběry, tlak, dimenze a délky | Tlakové ztráty, slepé větve |
| Kanalizace | Výšky konců, vodorovná délka, směr toku a průměr | Spád každého úseku, napojení a odvětrání |
| Podlahové vytápění | Plochy, tepelné ztráty, parametry potrubí a průtoky | Délky smyček, rozteče, hydraulické vyvážení |
| Vzduchotechnika | Průtoky, průřezy a tvarovky | Rychlosti proudění a tlakové ztráty |
| Datové sítě | Kategorie kabelu, trasa a okolní vedení | Délky a souběhy se silnoproudem |
| Koordinace profesí | Prostorové obálky, izolace a povolené prostupy | Kolize sítí s konstrukcemi a mezi sebou |

Nález má uvést polohu, dotčená ID, závažnost, vstupy, vypočtenou hodnotu, mez a zdroj pravidla. V panelu nabídnout **Zobrazit místo** a **Navrhnout opravu**. Pokud například chybí výška konce kanalizačního úseku, zobrazit **Nelze ověřit** a vyžádat výšku. Chybějící údaj nesmí vést ke kladnému výsledku.

Pravidla ČSN zavádět z oprávněně dostupných podkladů s označením vydání, článku a podmínek použitelnosti. Odlišit požadavky norem, limity výrobce a preference projektu. Ve zprávě vypsat i neprovedené kontroly. Výsledek vyžaduje odborné posouzení a nenahrazuje revizi.

### Návrh a porovnání tras

Pro pilot zvolit přívod studené vody od známého vstupu ke dvěma odběrům v jednom podlaží. Uživatel vyznačí povolené prostupy, zakázané oblasti a případné pevné body. Geometrický modul sestaví možné trasy, vyloučí nepřípustné průchody a ověří napojení. Pokud cesta neexistuje, označí překážku a požádá o úpravu zadání.

Přípustné varianty porovnat podle délky, počtu tvarovek a prostupů. Zobrazit je přes původní výkres včetně rozdílu v soupisu materiálu. Orientační cenu doplnit pouze u položek se známou cenou, měnou a datem ceníku. Po výběru zopakovat kontroly nad celým dotčeným rozvodem.
