# Uživatelská příručka HouseArchitektu

- [Projekty a zálohy](#projekty-a-zálohy)
- [Ovládání a vrstvy](#ovládání-a-vrstvy)
- [Podlaží a konstrukce](#podlaží-a-konstrukce)
- [Kótování](#kótování)
- [Návrh sítí](#návrh-sítí)
- [Kontrola a exporty](#kontrola-a-exporty)

## Projekty a zálohy

- **Projekt → Nový prázdný návrh** založí projekt s jedním prázdným přízemím. Kliknutím na název v horní liště projekt přejmenuješ.
- **Projekt → Projekty a varianty** přepíná uložené návrhy. Volba **Vytvořit variantu aktuálního projektu** vytvoří kopii pro samostatné úpravy.
- **Projekt → Stáhnout projekt JSON** uloží aktuální návrh do souboru. **Načíst soubor JSON** otevře platný soubor jako další projekt, pokud je dostupné úložiště více projektů.
- Automatické uložení platí pro aktuální prohlížeč, jeho profil a adresu aplikace. Před vymazáním dat webu nebo prací na jiném zařízení si stáhni JSON. PDF slouží ke sdílení nebo tisku výkresu.

V režimu **Přehled → Podklad podlaží** můžeš importovat obrázek PNG, JPEG či WebP nebo zvolenou stránku PDF. Po načtení zvol **Nastavit měřítko**, klikni na dva body se známou vzdáleností a zadej ji v milimetrech. Podklad můžeš přesunout, změnit jeho krytí nebo ho po zarovnání zamknout.

## Ovládání a vrstvy

| Ovládání | Funkce |
| --- | --- |
| `V`, `Z`, `O`, `D`, `M`, `K` v 2D | Výběr, zeď, okno, dveře, název místnosti a kóta |
| `Esc` / `Delete` | Zruší rozpracovanou akci / smaže vybraný prvek |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Zpět / znovu. Na macOS lze použít `⌘`. |
| Kolečko myši / `0` | Přiblížení nebo oddálení / přizpůsobení pohledu |
| Tažení levým tlačítkem v 2D pomocí **Výběru** | Posun prvku nebo jeho úchytu |
| Tažení pravým tlačítkem | Posun pohledu v 2D i 3D |
| Tažení levým tlačítkem v 3D | Otáčení modelu |

Vlevo jsou režimy **Přehled**, **Stavba** a **Sítě**. Pod nimi zůstává výběr podlaží. Vlevo zvolíš hlavní nástroj nebo profesi. Podrobnější volby a přesné rozměry jsou vpravo ve **Vlastnostech**.

V horní liště jsou **Půdorys 2D**, **Model 3D**, **Vrstvy výkresu**, **Legenda tras**, **Popisky** a **Zobrazit kóty**. Vrstvy můžeš zapínat v každém režimu, například zobrazit odpad při návrhu stěny. V nabídce vrstev mají **Trámy** a **Překlady** vlastní přepínače. Přepínač **Exteriér** ovládá ploty, brány, branky, trávníky, cesty a chodníky. Lze v ní také zobrazit legendu značek a filtrovat stav rekonstrukce. Skryté prvky zůstávají součástí projektu. V nabídce **Popisky** lze samostatně skrýt popisky místností, tras, prvků sítí, ploch podlahového topení, trámů, překladů a spřažení, rastru SDK podhledu a venkovních ploch. Nastavení se pamatuje v prohlížeči a platí i pro běžný tisk a export aktuálního výkresu. Kompletní výkresy zobrazují všechny popisky příslušného listu.

Ve 3D se standardně zobrazuje vybrané podlaží. Zapni **Všechna podlaží** pro celý dům. Volba **Řez** s posuvníkem odkryje vnitřek modelu, **Stropy** ovládají viditelnost stropů a **Sítě skrz konstrukce** zobrazí vedení zakryté konstrukcí.

## Podlaží a konstrukce

### Výšky a skladby

1. V části **Podlaží** zvol **Přidat podlaží**. Vyplň název, úroveň hotové podlahy vůči společné nule a světlou výšku. Pro sklep může být úroveň záporná.
2. Vyber podlaží a zruš výběr prvku. Ve **Vlastnostech** zvol **Skladba stropu** a zadej vrstvy zdola nahoru od spodního líce stropu po hotovou podlahu nad ním. U nejnižšího podlaží jsou také volby **Skladba nejnižší podlahy** a **Úrovně základů**.
3. Ve **Výškách podlah** si zobraz návrh přepočtu. Vybrané podlaží ponechá svou úroveň. Rozdíl sousedních úrovní je světlá výška spodního podlaží plus tloušťka jeho stropní skladby. Náhled potvrď volbou **Použít vypočtené úrovně**.

### Zdi, otvory, místnosti a exteriér

| Nástroj | Postup |
| --- | --- |
| **Zeď** | Vyber materiál a klikni na začátek a konec zdi. Shift umožní šikmý směr. Ve **Výběru** slouží krajní úchyty k úpravě délky a boční kosočtverec k úpravě tloušťky. Hodnoty lze zadat i ve **Vlastnostech**. |
| **Rozdělit stěnu** | Vyber zeď, otevři tuto volbu ve **Vlastnostech** a vyznač místo dělení. Poté uprav každý úsek samostatně. |
| **Okno** | Klikni do zdi. Ve **Vlastnostech** nastav typ včetně balkonových variant, šířku, výšku, parapet nebo horní hranu od podlahy. Ve **Výběru** můžeš rozměry měnit úchyty. |
| **Dveře** | Zvol interiérové, exteriérové nebo posuvné do pouzdra a klikni do zdi. **Nastavit stavební otvor** zpřístupní konfiguraci rozměrů, obložkové zárubně nebo pouzdra včetně podporovaných variant JAP. Křídlové dveře mají úchyt pro změnu směru otevírání. |
| **Název místnosti** | Klikni uvnitř místnosti. Uzavřené stěny umožní automaticky určit její obrys pro přehled ploch, trámy, podhled nebo podlahové topení. |
| **Schodiště** | V nižším patře vyznač oba konce ramene. Cílem je nejbližší vyšší podlaží. Ve **Výběru** se úchyty mění délka, šířka a natočení. Výšku a hloubku stupně ukáže aplikace podle geometrie a počtu výšek. |
| **Komín** | Klikni na dva protilehlé rohy. Ve **Vlastnostech** nastav rozměry, výšku a počet průduchů. |
| **Exteriér** | Vpravo zvol **Plot**, **Brána**, **Branka**, **Trávník**, **Cesta** nebo **Chodník**. Bránu nebo branku vlož do zakresleného plotu. |

### Trámy, překlady a rastry

- **Stropy a podhledy → Jednotlivý trám** zakreslí jeden trám mezi dva body. **Trámy podle místnosti** použij uvnitř uzavřeného prostoru. Zadej šířku, výšku, rozteč a směr. Délky jednotlivých trámů vycházejí z obrysu místnosti.
- **Překlad nad otvorem** lze vložit přes nástroj **Okno** nebo **Dveře** ve **Vlastnostech**, případně po výběru otvoru. Zadej materiál, typ ocelového profilu, průřez a přesah uložení na obou stranách. Tlačítko **Duplikovat** kopíruje zvolený prvek. V **Rozmístění ve zdi** můžeš kopie posouvat napříč tloušťkou stěny. **Upravit spřažení** umožní přiřadit společnou skupinu, popsat provedení a zadat počet závitových tyčí. Půdorys i výkres s překlady zobrazí tyče v pravidelných rozestupech po společné délce skupiny. Jde o schematické vyznačení. Překlady se posouvají spolu s oknem nebo dveřmi. Nastavené přesahy zůstanou stejné i při změně šířky otvoru. Překlady nad jedním otvorem mají společný popisek. Shodné kusy jsou uvedené jednou s počtem. Ve **Výběru** lze společný popisek přetáhnout, ve **Vlastnostech** otvoru skrýt nebo obnovit jeho polohu.
- **Rastr SDK příčky** se zakládá na zdi s materiálem **Sádrokarton**. **Rastr SDK podhledu** vybíráš pod **Stropy a podhledy** a vkládáš do uzavřené místnosti. Volba desky doplní její plošnou hmotnost. Nástroj navrhne základní rošt a výkaz pro podporované nastavení D112. U složitého obrysu nebo prostupů počítej s dopracováním místních detailů.

## Kótování

1. Zvol **Kóta** (`K`). První i druhý bod se poblíž hrany nebo rohu zdi, okna, dveří či dalších prvků přichytí. Přichycení označí zelený čtvereček. Mimo dosah se bod pohybuje volně. **Shift** umožní volné umístění i těsně u prvku.
2. Pro tloušťku stěny klikni na oba protilehlé líce. Je-li druhý bod poblíž kolmého průmětu prvního, přichytí se kolmo napříč zdí. Hodnota tloušťky se zobrazí uvnitř stěny ve směru zdi.
3. Třetím kliknutím nastav odsazení kóty. Pravým kliknutím kótování ukončíš. Tažení pravým tlačítkem posouvá pohled.
4. Hotovou kótu vyber a uprav její body nebo odsazení ve **Vlastnostech**. Kóta zaznamenává měřené souřadnice. Po posunu původního prvku zkontroluj body kóty.

V režimu **Sítě** lze kótovat i značky a trasy vybrané profese. Pro dokumentaci skutečného provedení si poznamenej vzdálenost od trvalého referenčního bodu (například od rohu) a výšku vůči hotové podlaze.

## Návrh sítí

### Profese a prvky

| Kategorie | Příklady |
| --- | --- |
| **Elektro** | Kabelové trasy, rozvaděče, zásuvky včetně skupin, vypínače, osvětlení, slaboproud, čidla |
| **Voda** | Studená a teplá voda, cirkulace, vývody, uzávěry a stoupačky |
| **Odpad** | Potrubí, napojení zařizovacích předmětů, vpusti, čisticí kusy a stoupačky |
| **Plyn** | Potrubí, HUP, plynoměr, uzávěry, stoupačky a připojení spotřebiče |
| **Topení** | Vpravo vyber radiátory s přívodem a zpátečkou nebo podlahové topení s rozdělovačem a vytápěnou plochou |

U značek můžeš nastavit přesnou polohu a výšku. Kruhový úchyt při otáčení přichytává po 90°, **Shift** vynutí kroky po 90° a **Ctrl** nebo **⌘** umožní volný úhel. Klávesa **R** otočí instalační prvek o 90°. Přetažení některých venkovních zařízení k plotu je přichytí k jeho úseku. Při umístění elektroměrového rozvaděče, HDS nebo plynoměru můžeš přichycení obejít Shiftem.

U elektroprvků lze zadat montáž **Ve zdi** nebo **Na zdi** a označení a barvu okruhu. Barva se použije na všechny prvky se stejným označením okruhu. Vlastnosti trasy zahrnují rozměry úseků a výšky jednotlivých bodů. Pro odpad lze uvést jmenovitou světlost **DN**, spád a úroveň dna na začátku. Do **Skutečného provedení** trasy můžeš uložit poznámku a fotografii.

### Kreslení a úpravy tras

1. Vyber typ trasy a klikni na zdrojový prvek nebo do volného místa. Dalšími kliknutími přidávej body. Běžně se úseky vedou vodorovně nebo svisle, se **Shiftem** mohou být šikmé.
2. Kliknutím na cílový prvek stejné sítě trasu uložíš. Ve volném místě ji ukonči pravým kliknutím nebo tlačítkem **Dokončit trasu** po zadání alespoň dvou bodů. Uloží se po poslední vložený bod. Další kliknutí může začít novou trasu.
3. Pro úpravu přepni na **Výběr**. Tažením posuneš úsek a upravíš délky navazujících úseků. Pravý klik na trasu vloží bod. Krajní body lze přesunout samostatně za čtvercové úchyty. Pokud je konec vázaný na prvek, můžeš upravit i polohu navazujícího prvku.
4. Značku trasy můžeš v půdorysu přetáhnout. Její pozice se použije i v PDF. Legenda řadí viditelné trasy podle podlaží. Kódy začínají **E** (elektro), **V** (voda), **K** (kanalizace), **P** (plyn) a **T** (topení). Číslování je v rámci podlaží.

**Příklad trasy ze sklepa do přízemí.** Ve sklepě začni u rozvaděče a trasu ukonči v místě budoucího prostupu. V přízemí zvol u kreslení trasy **Přichycení → Prostup sousedního podlaží** a začni nad tímto bodem. Po zakreslení horní trasy otevři ve vlastnostech spodní trasy **Propojení podlaží → Pokračování z konce** a vyber začátek trasy v přízemí. Spojení ověř v **Legendě tras** a v modelu se zapnutým zobrazením všech podlaží. Pokud mají konce odlišné půdorysné souřadnice, aplikace přidá vodorovný úsek u horního konce.

### Smyčky podlahového topení

Přidej rozdělovač a obdélníkovou **Vytápěnou plochu** nebo použij **Podlahovka podle místnosti** v uzavřené místnosti. Ve **Vlastnostech** nastav maximální rozteč, limit délky smyčky, směr řad a rozdělovač nebo ruční délku přívodu a zpátečky. U plochy odvozené z místnosti lze označit výluky. Aplikace rozdělí trasu na smyčky a zobrazí odhad délek včetně vedení k rozdělovači podle zvoleného nastavení.

## Kontrola a exporty

V režimu **Přehled** najdeš tabulku místností, kontrolu sítí, přehled elektro okruhů a soupis materiálu s exportem do CSV. Kontrola sítí pomáhá dohledat například volné konce nebo možné kolize. Jde o kontrolu zakresleného modelu. Výkazy, smyčky a konstrukční detaily slouží jako podklad ke kontrole a dopracování podle skutečného provedení.

| Volba v nabídce **Projekt** | Výstup |
| --- | --- |
| **Vytisknout výkres** | Tisk aktuálního pohledu přes dialog prohlížeče |
| **Stáhnout výkres PDF** | Aktuální půdorys nebo model 3D |
| **Stáhnout půdorysy všech podlaží (PDF)** | Půdorysy podlaží v jednom souboru |
| **Stáhnout kompletní výkresy (PDF)** | Půdorys, trámy a překlady a listy sítí všech podlaží |
| **Stáhnout řez budovy (PDF)** | Samostatný řez A–A |
| **Stáhnout PDF po profesích** | Zvolené profese pro vybrané nebo všechna podlaží |

Dialog PDF umožní zvolit formát A4 až A0 nebo automatický výběr. Pro 2D výkresy a řez lze nastavit měřítko a doplnit místo stavby, zpracovatele, verzi výkresu a poznámku. Vyplněné údaje se zobrazí v popisovém poli vpravo dole na každém listu exportu. Pro dodržení pevného měřítka tiskni PDF ve skutečné velikosti. Legendu tras hledej v pravém panelu výkresu, případně v příloze při větším počtu položek.

Pro slepení výkresu z menších listů vyber větší **Formát listu** (například A2) a v poli **Rozdělení pro tisk** zvol menší formát (například A4). PDF obsahuje očíslované díly s 10mm překryvem a ryskami uprostřed překryvu. Tiskni ve skutečné velikosti (100 %) a u každého spoje ořízni podle rysek jednu stranu. Tu pak přilož k neoříznuté straně sousedního dílu a zarovnej společnou část výkresu. Při automatickém výběru formátu lze dělit na A4.

Pro řez vyber směr A–A, polohu čáry v náhledu nebo v procentech a rozsah podlaží. Urči, zda chceš výškové kóty, názvy a světlé výšky místností, základy, skladby, trámy a překlady nebo přehled údajů. Můžeš přidat i půdorys s čárou řezu. Výška základů se zobrazí při zadání obou úrovní základů a zahrnutí nejnižšího podlaží.

[Zpět na README](../README.md)
