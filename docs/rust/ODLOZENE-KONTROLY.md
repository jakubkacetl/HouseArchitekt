# Odložené kontroly a technické překážky

Každou podobnou překážku zapiš pod stabilním ID podle polí níže. Připoj odkaz z protokolu a u odkladu také z `deferred_blocks` ve [stavu](stav.yaml). Evidence sama nedává výjimku. Odložení povinného kritéria vyžaduje výslovný souhlas. Uzavřené záznamy ponech s datem a odkazem na důkaz. Před závěrečným přijetím projdi všechny záznamy podle [návodu](START.md).

## Režim závěrečného ověření (29. 12. 2026 12:41 CET)

Jakub výslovně schválil odložení všech zbývajících kontrol až po dokončení celého přepisu. Od této chvíle eviduj nejen technické překážky, ale každé odložené povinné kritérium a nezávislou úlohu podle karet. Pro každou kartu uveď implementační SHA, protokol, ID, přesná zbývající očekávání a závěrečné přiřazení. Nezapisuj PASS bez důkazu. Dřívější omezené výjimky jsou rozšířeny tímto souhlasem; T12, T13b a T15 zůstávají otevřené a do závěrečné fáze se jejich kontroly už nespouštějí. T16 je implementovaný, ale nepřijatý; další blok T17 je povolen. K1–K13, předepsaná nezávislá review a všechny zde evidované scénáře musí být doloženy před T40/COMPLETE bez nasazení.

## T16-FINAL

- **T16-A · K1/K6, všechny ruční scénáře UNVERIFIED.** Implementace a sestavení `0e50b6dc6072ab534700a75deb398b87e9570a74`, WASM `3e471823cd1bed4eaad4a697c85ef1a0afd6d2bd9297425ee317e1ecfecfd4b6`; dokumentační checkpoint `6b31e4d70aa1a7f65c712245dab241e5b53fc03e`. [Protokol T16](protokoly/T16.md) zachovává všechny doklady a scénáře. Kompilace, sestavení a statický HTTP PASS, ne ruční UI.
- K1: skutečný obousměrný export/reopen JSON, aktivní přízemí, úrovně −2600/0/+3000 mm, strop 160+40 mm, window-1 offset 3.00025 m. K6: přepnutí patra/plánu, výchozí výška stěny, přidání/úprava/smazání patra, skladby, základy, izolovaná změna 40→60 a následný explicitní přepočet +3020, Cancel a Undo, hraniční z i světlá výška 2000/2100 mm, zachování vazeb a historie. Na samostatných kopiích smazat upper (stairs-1 odstraněno, cable-b.endLink zachován) a ground (cable-b zachován, endLink null); Undo obnoví přesné vazby. Porovnat původní UI i následný import (2100 mm může být rozdílné), zdi, kóty a varianty. Přesná očekávání v protokolu a kartě.
- **29. 12. 12:40:** pokus o obnovu ověřovacího cloudu selhal při zřízení kontejneru `caas_session_limit_reached` (HTTP 429), stav failed, prohlížeč ani build nebyly znovu otevřeny. Nejde o FAIL aplikace. **29. 12. 12:41:** výslovný souhlas odložit všechny kontroly; T16 dokončeno implementačně, K1/K6 UNVERIFIED, pokračovat T17. Obnovit v závěrečné fázi na kandidátu, nezaměňovat kopii JSON panelu za skutečné stažení.

## T16-CHROMIUM

- **28. 12. 2026 · T16-A · otevřená technická překážka, bez schváleného odkladu.** Na zdrojovém sestavení `0e50b6d` a dokumentačním základu `53c83c7` odpovídají `/rust/` i WASM přes místní server 8771 HTTP 200; WASM SHA-256 zůstává `3e471823cd1bed4eaad4a697c85ef1a0afd6d2bd9297425ee317e1ecfecfd4b6`. Obě podporované cesty spuštění nativního Chromia (`cua.computer.launch_app`, `sky.launch_app`) nezpřístupnily okno podle následných inventářů. Ruční Rust i původní UI, K1/K6, Undo a vazby zůstávají **UNVERIFIED**. Nejde o FAIL aplikace. Podrobnosti jsou v [osmém dílu protokolu T16](protokoly/T16.md#osmý-omezený-díl--preflight-ručního-ui--28-12-2026). Zopakovat až při dostupném podporovaném cloudovém okně; bez důkazů T16-A/T16 nepřijímat. Tento záznam neposkytuje výjimku pro další blok.
- **Následná zkouška ve stejné nové relaci.** Místní server znovu vrátil HTTP 200 pro `/rust/` i WASM. Jediná standardní spravovaná navigace na `http://127.0.0.1:8771/rust/` skončila `Browser Use could not read requirements`; viditelné vykreslení nevzniklo. Pokus není FAIL aplikace a neopakuje se bez změny podmínek. [Přesný záznam](protokoly/T16.md#jediná-následná-zkouška-spravované-navigace); K1/K6 a T16-A zůstávají **UNVERIFIED**.

## T12-Q

| Pole | Záznam |
| --- | --- |
| ID, blok a kontrola | T12-Q · T12 · nezávislá kontrola K1 a K5 |
| Stav a datum | **Otevřeno** od 24. 12. 2026. K1 a K5 **UNVERIFIED**. |
| Ověřená revize | [3ce4a1a4fbfca0a97851e5f1cffd7695daf0ba38](https://github.com/jakubkacetl/HouseArchitekt/commit/3ce4a1a4fbfca0a97851e5f1cffd7695daf0ba38) · [protokol včetně revizí jednotlivých průchodů](protokoly/T12.md). Strom `dist/` shodný s f565865. |
| Hotovo | T12-A přijata. K2/K3 PASS. U K5 doloženy izolace variant, přejmenování ve druhé kartě, konflikt, poškozený záznam, výpadek databáze a plná záloha. |
| Chybí K1 | Skutečně stáhnout uloženou variantu z `/rust/`, potvrdit otevření v původním editoru a zopakovat přenos opačně. V obou směrech doložit aktivní přízemí, úrovně −2 600/0/3 000 mm, strop 160 + 40 mm a okno s `offset: 3.00025`. |
| Chybí K5 | V odděleném profilu doložit, že pozdní odpověď zápisu A po aktivaci B nezmění stav B. Při selhání zápisu i zálohy skutečně stáhnout JSON a otevřít ho importem. |
| Omezení a postupy | Spravované Chromium odmítlo výběr souboru, stažení nevzniklo. Ručně zkopírovaný JSON nepotvrdil načtení. Firefox ESR chyběl, instalaci Firefoxu blokovalo HTTP 403. DevTools zakázány. Zámek IndexedDB zablokoval i čtení B, takže nevytvořil potřebné pořadí. Stejné pokusy bez změny podmínek neopakovat ani omezení neobcházet. |
| Dopad | Jakub 24. 12. 2026 v 11:27 povolil kvůli omezení cloudového prohlížeče pouze zahájení T13a bez přijetí T12 v `needs`. T12 zůstává nepřijatý. |
| Podmínka uzavření | Jakmile to povolený cloud umožní, samostatná T12-Q podle [karty](bloky/T12.yaml) doloží chybějící scénáře a dotčené kontroly po změnách. Po přijetí T12 Astrou aktualizovat stav i tento záznam. Do té doby nelze uzavřít T40 ani vydat. |
| Datum a důkaz uzavření | Dosud chybí. |

### Jednotlivé doklady T12-Q

Pro všechny tři položky platí výše uvedená revize, datum, protokol, omezení a podmínky. U každé zvlášť doplň datum a odkaz na výsledek nezávislé T12-Q i doklad z kandidáta. Při dřívějším přijetí T12 zůstává závěrečné ověření povinné.

| ID | Stav | Co musí kontrolor doložit | Plán pro kandidáta | Datum a důkazy |
| --- | --- | --- | --- | --- |
| T12-K1 | Otevřeno · UNVERIFIED | Skutečné stažení a import v obou směrech mezi Rustem a původním editorem s hodnotami K1 výše. | [T37-A](bloky/T37.yaml) | Chybí |
| T12-K5a | Otevřeno · UNVERIFIED | A dokončí zápis, B se aktivuje před návratem odpovědi A. Po pozdní odpovědi zůstane B beze změny. | [T37-B](bloky/T37.yaml) | Chybí |
| T12-K5b | Otevřeno · UNVERIFIED | Při výpadku databáze i lokální zálohy skutečně stáhnout záchranný JSON a znovu ho otevřít importem. | [T37-B](bloky/T37.yaml) | Chybí |

**T12-K5a, neprovedená hypotéza.** Na oddělené stránce by šlo přes parametr `openStorage` funkce [startProjects](../../web/ui/projects/projects.js) pozdržet pouze předání výsledku již dokončeného skutečného zápisu A. Transakce tak skončí před ruční aktivací B. Poté uvolnit odpověď A a porovnat stav B. Pouze v povoleném prostředí bez úpravy produkční aplikace či obcházení omezení. Takový doplňkový pokus nenahrazuje K5b ani závěrečnou kontrolu.

Před zmrazením kandidáta [T36b](bloky/T36b.yaml) prověř v cloudovém prohlížeči skutečné stažení a otevření syntetického souboru. [T40](bloky/T40.yaml) ověří uzavření registru a u každé povinné položky důkaz ze stejného kandidáta jako K1–K13.

## T13b-manual-input

Jakub 24. 12. 2026 ve 21:53 CET výslovně schválil „Ano, pokračovat a ověření T13b odložit“. Výjimka dovoluje **jen T14 přes `needs: [T13b]`**; T13b-A ani T13b nejsou přijaty. Otevřený T13b-A je uložen v [deferred_blocks](stav.yaml) s checkpointem `2b3762ff6cdb5e672cbd74f27df618c982182c63`; zdrojové commity, WASM otisk a dílčí důkazy jsou archivovány také v [protokolu](protokoly/T13b.md). Všech osm následujících jednotlivých scénářů zůstává **UNVERIFIED** v K6, nikoli prominutých. Původní ruční průchod proběhl 24. 12. 2026 na revizi `6b9594afe7e5444d46232f68352cb8b8b867c2bf`.

| ID | Překážka / neúplný důkaz | Podmínka uzavření |
| --- | --- | --- |
| T13b-PAN-ALT | Alt+levé tažení na cloudové ploše zachytil správce oken XFCE a přesunul celé okno Chromia. Browser rozhraní stejné relace nenavázalo spojení (`Browser Use could not read requirements`). | Podporovaným vstupem, který doručí Alt+pointer do plánu, ověřit transformaci bez změny dat a historie. |
| T13b-PAN-RIGHT | Držené pravé tlačítko s přesunem ukazatele neukázalo posun plánu; doručení pohybu při držení nebylo doloženo. | Pozorovat živý pohyb plánu při skutečném pravém tažení a nezměněnou historii. |
| T13b-PAN-MIDDLE | Prostřední tažení nebylo v relaci samostatně provedeno. | Pozorovat živý pohyb plánu při skutečném prostředním tažení a nezměněnou historii. |
| T13b-ESCAPE-LIVE | Při drženém tlačítku se po přesunu a Escape geometrie nezměnila, ale živý náhled před Escape nebyl snímkem zachycen. | Prokázat aktivní náhled před Escape a jeho zrušení bez historie. |
| T13b-INVALID-LIVE | Po trajektorii přes prodloužení a pak neplatné zkrácení UI odmítlo poslední návrh kvůli `lintel-1`, bez historie. Platný mezistav nebyl zachycen. | Prokázat viditelný platný mezistav, následné neplatné místo a žádný commit starého návrhu. |
| T13b-POINTERCANCEL | Běžný myší vstup cloudové plochy nevyvolal samostatný `pointercancel`. | Doložit aktivní gesto, doručený `pointercancel` povoleným způsobem a žádný commit. |
| T13b-LOSTCAPTURE | Aktivní `lostpointercapture` se běžným vstupem samostatně nevyvolal. Automatická ztráta po dokončeném mouse-up není jeho ekvivalent. | Doložit aktivní gesto, ztrátu capture před dokončením a žádný commit. |
| T13b-SWITCH-LIVE | Přepnutí patra či varianty za aktivního zachycení nebylo v průchodu doloženo. | Doložit zrušení starého gesta před přepnutím bez potvrzení či zápisu do nové varianty. |

**Stav vstupů:** Dot cloud prohlížeč je dostupný, ale jeho dokumentace neposkytuje samostatný pointer down/up ani modifikované tažení. K oddělené lokální syntetické stránce se nepřipojil (`ERR_CONNECTION_REFUSED`). Starší cloudové Chromium dovolilo dílčí ruční průchod, ale Alt tažení zachytil XFCE a ostatní aktivní události nemají potřebné mezidůkazy. Bez změny schopností stejné pokusy neopakovat ani omezení neobcházet. Před T36b znovu ověřit dostupnost povolených cloudových vstupů.

**Povinný návrat:** Dokončit všech osm scénářů podle tabulky a po změně sestavení zopakovat dotčené kontroly. V T38-A doložit pro K6 všech osm také na jednom kandidátu; vlastní K2/K3/K6 bloku T14 zůstávají povinné. Po ověření a výslovném přijetí T13b Astrou doplnit `accepted_blocks` a uzavřít tento záznam s datem a důkazy. Bez toho nelze přijmout T40, nastavit `COMPLETE` ani vydat. Žádná další výjimka tím nevznikla.

## T15-PAN-RIGHT

**Schválený odklad 28. 12. 2026 ve 22:14 CET.** Jakub odpověděl „Ano, pokračovat a ověření T15 odložit“. Výjimka platí jen pro zahájení T16 přes `needs: [T15]`. T15-A ani T15 nejsou přijaty, K6 zůstává **UNVERIFIED** a počet přijatých bloků je 16/47. Dílčí důkazy a WASM SHA-256 `5f36383cbdbcc3b8ecdeb5797228459fe97e4d3da4528a9c0eaa79756a75dea6` zůstávají zachovány. Jediný otevřený scénář T15 vyžaduje skutečný držený pravý tah alespoň 5 CSS px při aktivní rozpracované kótě, posun pohledu bez změny nástroje, návrhu, dat a historie; samostatný pravý klik nástroj ukončí. Před T36b prověřit jen nově podporované schopnosti povoleného vstupu, v T38-A doložit K6 na jediném kandidátu. Bez uzavření nepřijímat T40 ani `COMPLETE` a nevydávat. [Protokol T15](protokoly/T15.md).

- **Otevřeno 25. 12. 2026 · T15-A · K6 UNVERIFIED.** Technické omezení bez schváleného odkladu. [Ruční reference a reprodukce](protokoly/T15.md#ruční-reference-a-omezení) na původním editoru `272402139385bf7e327c979d5ea66f1be68390bd`. Vlastní zadávání v Rustu v tomto úseku dosud chybí.
- Otevření přes cloudové browser rozhraní vrátilo `Browser Use could not read requirements`. Nativní Chromium přes Sky otevřelo místní server. Klik umí zvolit pravé tlačítko, dokumentované tažení má cestu a klávesu, bez volby tlačítka. Pravý klik a běžné levé tažení v originálu fungovaly. Levé tažení nekontroluje pravé posouvání. Bez změny vstupů neopakovat neúspěšné pokusy T13b.
- K uzavření doložit v Rustu na sestavení s nástrojem skutečné pravé tažení alespoň 5 CSS px, posun pohledu, zachovaný nástroj i návrh a nezměněná data a historie. Zvlášť doložit ukončení pravým klikem pod prahem a ostatní vlastní scénáře K6. Výsledek a datum sem doplnit po ověření. Do té doby T15 nepřijímat.
- **Aktualizace 25. 12. 2026, stále otevřeno.** [T15-input-v1](protokoly/T15.md#důkazy-t15-input-v1) na zdroji `556f90a8ba59aa3542310caab8ecf515951596fa` má implementované zadávání i rozlišení kliknutí od tahu. V Rustu doloženy líce, Shift, běžný pravý klik, zrušení a jeden krok historie. Samotné pravé tažení dosud UNVERIFIED, nevhodné vstupy neopakovány.
- **Preflight 25. 12. 2026 na 1308d62 · stále otevřeno.** Dokumentace dostupného nativního ovládání nabízí dokončený pravý klik, časově držený pravý klik s uvolněním před návratem, samostatný pohyb a tažení bez volby tlačítka; neumožňuje jednu podporovanou sekvenci pravý stisk–pohyb–uvolnění. Ovládání počítače jinou technologií je výslovně omezeno na konkrétní uživatelský požadavek, proto `xdotool` nebyl použit ani zkoumán jako obchvat. Inventář nové relace neukázal otevřené Chromium, ale není to hlavní překážka. Nebyl proveden nový pohyb ani vznikl důkaz o chování aplikace. Přesný [preflight v protokolu](protokoly/T15.md) ponechává T15-PAN-RIGHT a K6 **UNVERIFIED**; obnovit až s výslovně podporovaným vstupem.

## T15-CHROMIUM

- 25. 12. 2026, T15-A, technická překážka bez odkladu. Na sestavení d94c4f7 HTTP 200 pro /rust/ i WASM na portu 8770. Browser Use hlásí `Browser Use could not read requirements`, po spuštění Chromium přes Sky i ikonu zůstala plocha bez okna. Spuštění aplikace i ostění UNVERIFIED. Po obnově cloudového okna otevřít /rust/ a doložit ground door-1 dle protokolu T15. Pravý tah má samostatný záznam.
- **25. 12. 2026 · diagnostika na 01dec86 · otevřeno.** Xorg, správce oken i Chromium běží. Sky nevidí žádné okno Chromia. Spravovaná relace má prázdnou kartu `chrome://newtab/`. Připojení ke kartě uspělo, navigace na `http://127.0.0.1:8770/rust/` skončila chybou `Browser Use could not read requirements` bez nového GET /rust/ v serverovém logu. Samostatné interní hlášení chyby na prázdné kartě zamítla zásada URL (povoleno pouze HTTP/HTTPS). Zamítnutí se týkalo hlášení, příčina nedostupnosti požadavků navigace není známá.
- **25. 12. 2026 · nová čistá cloudová relace na f42a7e8 · dílčí obnovení.** Spravované otevření nové karty stále skončilo `Browser Use could not read requirements`. Nativní okno Chromia tentokrát bylo dostupné; zadání `http://127.0.0.1:8770/rust/` do adresního řádku načetlo Rust UI. Na sestavení d94c4f7 byl v přízemí referenčního domu potvrzen rozměr 1 000 mm mezi ostěními `door-1` na 2 500 a 3 500 mm od A; následně změna šířky na 1 200 mm a jedno Zpět vrátily překlady z 2 250–3 750 na 2 350–3 650 mm. Přesné kliky a viditelné hodnoty jsou v [protokolu T15](protokoly/T15.md). Tím odpadá překážka nativního okna pro tento úzký průchod; spravovaná navigace zůstává nedostupná. Další scénáře T15-A a samostatný [T15-PAN-RIGHT](#t15-pan-right) zůstávají otevřené. Neměnit profil ani pravidla; bez nové možnosti neopakovat chybu spravované navigace.
- **25. 12. 2026 · syntetické otvory · dílčí UI PASS.** V nativním Chromiu na již načtené variantě byly na sestavení d94c4f7 ručně změřeny všechny čtyři části obou balkonových sestav a všechny čtyři části obou pouzder, s A/B v JSON a Zpět/Znovu poslední kóty; přesné důkazy jsou v [protokolu T15](protokoly/T15.md). Původní lokální server 8770 při tomto navázání vracel prázdnou odpověď, nový běžný server 8771 pro stejné `dist/` vrátil 200. Otevřená karta držela aplikaci bez znovunačtení. Spravovaná navigace se neopakovala; její dostupnost nyní nebyla ověřena. Přenos v1 a samostatný [T15-PAN-RIGHT](#t15-pan-right) zůstávají otevřené.
- **25. 12. 2026 · návrat k variantě · dílčí PASS.** Na stejném sestavení byly v nativním Chromiu po otevření `T15-door-check` a návratu pomocí „Otevřít“ k `T15 synthetic openings import` znovu vidět všechny čtyři balkonové a čtyři pouzdrové kóty. [Přesný průchod](protokoly/T15.md#patnáctý-úsek--znovuotevření-potvrzených-kót--25-12-2026) potvrzuje zachování při přepnutí uložené varianty v téže kartě, nikoli souborový přenos či reload. Přenos v1 a [T15-PAN-RIGHT](#t15-pan-right) zůstávají neověřené.
- **25. 12. 2026 · veřejný JSON a T-spoj · dílčí PASS.** [Šestnáctý úsek protokolu](protokoly/T15.md) dokládá kopírování přes veřejný panel, uložení v Mousepadu, nativní import nové kopie a všech osm přenesených kót. Nejde o stažený soubor aplikace ani uzavření T12-K1. Na odděleném syntetickém T-spoji bylo potvrzeno 2 625/300/2 625 mm na odkrytých lících. [T15-PAN-RIGHT](#t15-pan-right) zůstává neověřené; spravovaná navigace se neopakovala.
