# Ruční kontrola a přejímka

[Spuštění](START.md) · [Bloky](BLOKY.md) · [Výchozí měření](reference/T01.md)

Pracuj na kopiích. Od rozhodnutí 29. 12. 2026 se všechny zbývající průběžné kontroly a nezávislá review evidují podle karty a provádějí až v závěrečné ověřovací fázi po dokončení implementace T36b-A. T37 až T40 společně ověří všechny scénáře na jediném sestavení z T36b; doplní všechny odložené vlastní scénáře a kontrolní úlohy. Kritéria a rozsah `scope` se nemění. Úspěch v dílčí kontrole nestačí k závěrečnému převzetí.

## Srovnatelné vstupy

| Vstup | Příprava |
| --- | --- |
| A · referenční dům | Vždy čerstvá kopie [dum-v1.json](reference/dum-v1.json). Přízemí, režim 2D a všechny fáze. U změny nastavení uveď odchylku. |
| B · více sítí | Přednostně anonymizovaný vzorek `qa.json` z dřívějšího měření. Pokud není dostupný, vytvoř a ulož opakovatelnou variantu A s alespoň dvěma trasami každé profese, prostupem a více okruhy. |
| C · starší data a přílohy | Přednostně odvozená varianta `legacy-underlay.json` z T01. Pokud není dostupná, použij A se starší polohou z K4 a zkušebním rastrem. Přidej snímek k trase. Původ podkladu a změny popiš. |

V T02 eviduj skutečný původ, velikost, počty prvků, otisky SHA-256 a dostupnost vstupů. Udrž stejné soubory pro T40. Náhradní vzorky výslovně označ. Srovnání pak platí pro tuto sadu. Soukromé zálohy domů, osobní údaje a fotografie do Gitu nevkládej. V případě ztráty vstupů obnov odpovídající měření na nové sadě v obou verzích.

## Jak měřit

- Délky v projektu porovnávej před zaokrouhlením. Pro referenční příklady navrhuji odchylku nejvýše 0,001 mm. Pro kresbu a tisk zapiš měřítko, způsob měření a přesnost odečtu zvlášť. Počty, ID, pořadí bodů, vazby a rozhodnutí o kolizi vyžadují přesnou shodu.
- Ve stejném prohlížeči na stejném stroji a při stejné velikosti okna proveď pro každý vstup pět měření studeného startu, importu, prvního 3D a stejného exportu. Ulož jednotlivé časy a medián, objem stažených souborů, špičku paměti při exportu a verzi prohlížeče. Při změně stroje přeměř současně i původní verzi.
- Sleduj 30 sekund tažení úseku a 30 sekund otáčení scény. Zaznamenej 95. percentil délky snímku. Opakované zhoršení o více než 10 % proti T02 je navržený podnět k rozboru přenosů dat, výpočtu a kreslení. Chybějící měření označ jako neověřené.
- Vyhodnocení každé části obsahuje vstup, očekávání, skutečnost, prostředí a odkaz na důkaz. Rozlišuj `PASS`, `FAIL` a `UNVERIFIED`. U rozdílu mezi chováním JS a cílovým stavem popiš obě hodnoty. Nové upozornění na nevyřešený spoj a ochrana před souběžným zápisem jsou záměrná vylepšení.
- Při kontrole tisku odliš měření rozměrů souboru PDF od fyzického tisku bez přizpůsobení. Papírovou zkoušku lze potvrdit až po skutečném změření. Předávej samostatné výsledky.

## Scénáře K1 až K13

### K1 · Přenos projektu

Otevřít dům, uložit variantu, stáhnout JSON a otevřít ho v původním editoru. Zopakovat přenos opačným směrem.

**Očekávaný výsledek**

Aktivní je přízemí. Úrovně jsou −2 600, 0 a 3 000 mm. Strop nad sklepem má 160 + 40 mm. Okno v patře si v JSON zachová `offset: 3.00025` odpovídající hodnotě 3 000,25 mm.

### K2 · Dveře, překlady a historie

V přízemí změnit výšku `lintel-2` ze 160 na 180 mm. Potom rozšířit dveře na 1 100 mm. Dvakrát použít Zpět a dvakrát Znovu.

**Očekávaný výsledek**

První změna zasáhne jen druhý díl. Po druhé změně měří oba 1 400 mm. První Zpět obnoví délku 1 300 mm, druhý i společnou výšku 160 mm. Zůstane S1, poznámka, tři tyče a odsazení −80 a +80 mm.

### K3 · Odmítnutí kolize

V původní variantě postupně zkusit šířku druhého překladu 240 a 310 mm při stejném odsazení. Zrušit také jedno tažení.

**Očekávaný výsledek**

Při 240 mm se díly překrývají o 10 mm. Při 310 mm druhý díl přesahuje líc zdi o 10 mm. Editor nic nezapíše a historie se nezmění.

### K4 · Starší soubory a vadné odkazy

V kopiích vyzkoušet starší polohu překladu, cizí pole uvnitř otvoru, neexistující cíl trasy, duplicitní ID a nepodporovanou verzi.

**Očekávaný výsledek**

Pro původní `lintel-1` lze místo přesahů zadat `position` v podobě `{"start":2.35,"length":1.3,"bottom":2.05}`. Obnoví se dva přesahy 150 mm. Cizí pole přežije zápis, nevyřešený odkaz vyvolá upozornění. Duplicitní ID a nepodporovaná verze nenahradí otevřený projekt.

### K5 · Uložení a obnova

V odděleném profilu ověřit dvě varianty, změnu při probíhajícím zápisu, konflikt dvou karet, nedostupnou databázi, plnou zálohu a poškozený záznam.

**Očekávaný výsledek**

Pozdní odpověď nezmění stav jiného projektu. Při chybě zápisu funguje záloha nebo zůstane možnost stáhnout JSON. Poškozený záznam zůstane zachovaný.

### K6 · Zdi, otvory, kóty a patra

Přidat šikmou zeď, změnit délku a tloušťku úchytem, rozdělit ji, vložit dveře do pouzdra a balkonovou sestavu. Přichytit kótu k lícům, zkusit Shift a pravý klik. Přepočítat úrovně podlaží. Na dvou kopiích vyzkoušet dělení na 2 325 mm podle T14.

**Očekávaný výsledek**

Rozdělení neodřízne otvor ani překlad. Prázdná výška zdi se řídí podlažím. Pravý klik ukončí kótování, tažení posouvá pohled. Schodiště vede do vyššího patra. Po rozšíření dveří se dělení na 2 325 mm odmítne. Po Zpět bude znovu povoleno.

### K7 · Konstrukce a exteriér

V uzavřené místnosti přidat trámy, rastr SDK a komín. Doplnit plot, bránu, zařízení na plotě, cestu a chodník. Přepínat fáze a vrstvy jednotlivě.

**Očekávaný výsledek**

Obrys místnosti, rozteče, otvory ve stropě, poloha zařízení a vzory povrchů odpovídají výchozí verzi. Trámy lze skrýt samostatně. Skryté prvky zůstanou v JSON. Neplatný posun plotu, který by vytvořil připojený úsek pod 20 mm, nezmění ani jeden objekt.

### K8 · Kabel mezi patry

V přízemí posunout prostřední svislý úsek `cable-g` o 200 mm doprava. Pravým klikem vložit bod, pak změnu vrátit. Zkontrolovat spoj se sklepem.

**Očekávaný výsledek**

Oba vnitřní body mají X = 3 500 mm. Konce zůstanou na (2 300, 1 000) a (6 000, 2 000) mm. Posun sám nevloží další bod. `cable-b.endLink` stále míří na začátek `cable-g`. Délka je 9 600 mm.

### K9 · Profese a napojení

Doplnit vodu, odpad se spádem a jednotlivou výškou bodu, plyn a radiátory. Zkusit trasu ukončit na prvku i pravým klikem, změnit okruh a odebrat cíl propojení.

**Očekávaný výsledek**

Souhlasí výšky, barvy, konce, kódy legend E/V/K/P/T a výkaz bez dvojího započtení. Po smazání cíle nezůstane aktivní spoj. Zpět obnoví i vazbu.

### K10 · Topení a přílohy

Zkontrolovat `heat-1`, pak vytvořit další plochu podle místnosti s výlukou a rozdělovačem. Přidat k trase fotografii a poznámku, uložit a načíst.

**Očekávaný výsledek**

Výchozí plocha má 6 m², jednu smyčku, 14 řad a 46 917,193178 mm včetně přívodů. Nová plocha respektuje výluku a započítá přívody právě jednou. Po opětovném otevření souhlasí soupis, soubor CSV i záznam skutečného provedení.

### K11 · 3D a kamera

Přepínat jednotlivá podlaží, celý dům, stropy, sítě skrz konstrukce a řez. Otočit model, posunout pravým tlačítkem a vyzkoušet bez WebGL.

**Očekávaný výsledek**

Viditelné prvky náleží správným podlažím. Změny z půdorysu se promítnou do modelu. Bez WebGL zůstane dostupný náhradní pohled.

### K12 · Řez a tisk

Zopakovat první změnu z K2. Vložit a kalibrovat PDF podklad. Vytvořit kompletní výkresy a řez podél Y v 50 % s překlady. Zkusit tisk 1 : 50, dělení A2 na A4, poznámku a verzi.

**Očekávaný výsledek**

V řezu souhlasí horní hrany 2 210 a 2 230 mm po úpravě z K2. Na papíru při 100 % má kóta 6 000 mm délku 120 mm. Dělené listy mají překryv 10 mm. Legenda, popisové pole a společný popisek jsou čitelné.

### K13 · Rychlost a návrat

Porovnat start, načtení, práci myší, přepnutí 3D, paměť a export podle postupu měření v tomto dokumentu. Zkusit neúspěšný start WASM a otevření poslední zálohy ve výchozí verzi.

**Očekávaný výsledek**

Jsou zaznamenány výkonnostní rozdíly, původní projekt je po návratu použitelný a neúspěšný start nic nepřepsal.
