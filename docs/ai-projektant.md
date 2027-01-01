# AI projektant pro HouseArchitekt

Podklad pro vývoj z větve [main na revizi 7d51580](https://github.com/jakubkacetl/HouseArchitekt/commit/7d51580902f8415e259e5449b5a6b9addac84a23). Dokument popisuje navrhované funkce. První verze má uživateli umožnit položit otázku v češtině, dohledat výsledek ve výkresu a ověřit, z čeho odpověď vychází.

## Výchozí stav a rozdělení práce

Podle [technické dokumentace](technicka-dokumentace.md) běží editor a ukládání projektů v prohlížeči. Pro geometrii tras a výpočty smyček využít moduly `installations.js` a `installation-model.js`. Kontroly sítí a soupis materiálu napojit na `network-review.js` a `project-tools.js`. Před přidáním každé kontroly zjistit, jaké údaje projekt již obsahuje a které je třeba doplnit.

- **Panel AI projektant** zobrazí aktivní podlaží, vybranou síť, konverzaci a odkazy na prvky v půdorysu a 3D.
- **Model** převede pokyn na povolenou operaci, vyžádá si chybějící údaje a vysvětlí výsledky.
- **Editor** ověří identifikátory, jednotky a vazby mezi podlažími. Provede výpočty, vytvoří náhled a spravuje historii změn.
- **Serverová služba** ověří uživatele, drží klíče mimo prohlížeč, omezuje spotřebu a zprostředkuje volání poskytovatele. Běžné úpravy projektu zůstanou dostupné i při výpadku služby.

## Poskytovatelé a data

Připravit společné rozhraní pro OpenAI API, Google Gemini API a Anthropic Claude API. Konkrétní model vybírat podle úspěšnosti českých povelů, správnosti strukturovaných odpovědí, ceny a odezvy na stejných ukázkových projektech. Účtování API ověřit odděleně od předplatného chatu.

Před prvním odesláním ukázat uživateli poskytovatele a rozsah sdílených dat. Posílat jen potřebné údaje vybraných prvků. Pro vysvětlení kontroly obvykle stačí její výsledek, jednotky a anonymní ID. Vynechat adresu, podklady PDF a celý projekt, pokud je úloha nepotřebuje. Při výpadku neměnit poskytovatele bez souhlasu. Do provozních záznamů neukládat klíče ani obsah projektu.

## Ovládání a změny projektu

| Pokyn | Chování aplikace |
| --- | --- |
| „Zobraz jen vodu v přízemí.“ | Změní viditelnost vrstev a nabídne návrat k minulému pohledu. |
| „Kolik kabelu potřebuji v ložnici?“ | Sečte délky vybraných tras, ukáže zahrnuté úseky a zvlášť uvede případnou rezervu. |
| „Přidej čtyři dvojzásuvky.“ | Upřesní místnost a umístění, zobrazí čtyři nové prvky v náhledu a počká na potvrzení. |
| „Připrav PDF elektroinstalace.“ | Ukáže podlaží a vrstvy před místním exportem. |

Každý návrh změny obsahuje revizi projektu, typ operace, cílová ID a parametry s jednotkami. Editor přijímá pouze známé operace a kontroluje jejich parametry. Názvy místností a texty z podkladů považuje za data. Kód z odpovědi modelu nikdy nespouští.

Změny nejprve provést na kopii. Uživatel uvidí rozdíl, dotčené prvky a výsledky kontrol. Pokud mezitím upraví projekt, náhled přepočítat a znovu předložit. Potvrzenou sadu uložit jako jediný krok historie. Při chybě, odmítnutí nebo přerušení zachovat původní stav.

## Kontroly rozvodů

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

## Návrh a porovnání tras

Pro pilot zvolit přívod studené vody od známého vstupu ke dvěma odběrům v jednom podlaží. Uživatel vyznačí povolené prostupy, zakázané oblasti a případné pevné body. Geometrický modul sestaví možné trasy, vyloučí nepřípustné průchody a ověří napojení. Pokud cesta neexistuje, označí překážku a požádá o úpravu zadání.

Přípustné varianty porovnat podle délky, počtu tvarovek a prostupů. Zobrazit je přes původní výkres včetně rozdílu v soupisu materiálu. Orientační cenu doplnit pouze u položek se známou cenou, měnou a datem ceníku. Po výběru zopakovat kontroly nad celým dotčeným rozvodem.

## Pořadí vývoje a kritéria přijetí

1. **Chat a čtení projektu.** Pro stejné podlaží odpovídají délky v chatu soupisu editoru. Výpadek API neblokuje práci.
2. **Ovládání editoru.** Nejednoznačný povel vyvolá upřesnění. Odmítnutí náhledu nic nezmění a jeden krok zpět vrátí celou potvrzenou úpravu.
3. **Kontroly.** Na vzorových úsecích ověřit správný spád, opačný směr a chybějící výšku. Každý výsledek vede ke správnému úseku.
4. **Automatické trasování.** Ověřit volnou cestu, obcházení překážky a zcela uzavřenou trasu. Po uložení a načtení projektu zůstanou vazby zachované.
5. **Normy a rozpočty.** Odborně ověřit hraniční případy pravidel. Změna verze pravidla je dohledatelná a chybějící ceny jsou ve výkazu explicitně uvedeny.
