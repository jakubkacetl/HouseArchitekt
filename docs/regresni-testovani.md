# Regresní testování

Testy jsou verzovány společně s aplikací. Na pracovních větvích se spouští základní kontroly; na develop a PR do main kompletní dostupná sada ve třech prohlížečích. Samostatná větev test se nepoužívá. Experimenty lze založit z main, která zatím nemusí obsahovat testovací infrastrukturu; před integrací do develop ji převezmi a spusť kontroly. Workflow nemá práva k zápisu a neprovádí merge ani nasazení.

## Lokální spuštění
Vyžaduje Node.js 22 a Python 3.
- npm install
- npx playwright install
- npm run test:syntax
- npm run test:unit
- npm test
- npx playwright show-report

Počáteční pokrytí: start, 2D/3D přepnutí, vytvoření projektu, perzistence, import/export JSON, podlaží, odmítnutí neplatného formátu, BUG-008, undo/redo a základní geometrie. Testovací data nejsou produkční data. HTML report a diagnostika jsou artefakty GitHub Actions.

Další práce: kreslení stěn a otvorů, technické sítě, PDF, SDK, exteriér, vizuální baseline a výkon; přidávat regresní test ke každé reprodukovatelné opravě. Vizuální baseline vyžadují kontrolované prostředí a ruční schválení. Povinné status checks je nutno nastavit v pravidlech ochrany main až po ověření workflow. Nepovažovat neověřenou sadu za úspěšně provedené testy.
