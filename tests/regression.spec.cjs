const { test, expect } = require('@playwright/test');
const fs = require('node:fs/promises');

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#floorList .floor-row').first()).toBeVisible();
});
test.afterEach(() => expect(errors).toEqual([]));

async function createProject(page, name = 'Regresní dům') {
  await page.locator('#projectMenu').click();
  await page.locator('#newProject').click();
  await page.locator('#dialog input[name=name]').fill(name);
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#dialog')).toBeHidden();
  await expect(page.locator('#projectName')).toHaveText(name);
  await expect(page.locator('#floorList .floor-row')).toHaveCount(1);
}
async function exportProject(page) {
  await page.locator('#projectMenu').click();
  const pending = page.waitForEvent('download');
  await page.locator('#exportProject').click();
  const download = await pending;
  return JSON.parse(await fs.readFile(await download.path(), 'utf8'));
}
async function worldClick(page, x, y, options = {}) {
  const pos = await page.evaluate(({x,y}) => planTransform().p({x:x+5,y:y+3}), {x,y});
  await page.locator('#plan').click({ position: pos, ...options });
}

test('PW-001 startup and sample project', async ({page}) => {
  await expect(page).toHaveTitle(/HouseArchitekt/);
  await expect(page.locator('#plan')).toBeVisible();
  await expect(page.locator('#floorList .floor-row')).toHaveCount(3);
  const data = await exportProject(page);
  expect(data.version).toBe(1);
  expect(data.floors.some(f => f.walls.length > 0)).toBe(true);
});

test('PW-002 new project and PW-003 floor lifecycle', async ({page}) => {
  await createProject(page);
  await page.locator('#addFloor').click();
  await page.locator('#dialog input[name=name]').fill('Testovací patro');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#floorList .floor-row')).toHaveCount(2);
  await expect(page.locator('#viewTitle')).toHaveText('Testovací patro');
  await page.locator('.floor-choice').filter({hasText:'Přízemí'}).click();
  await expect(page.locator('#viewTitle')).toHaveText('Přízemí');
  await page.getByRole('button',{name:'Upravit podlaží Testovací patro'}).click();
  await page.locator('#removeFloor').click();
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#floorList .floor-row')).toHaveCount(1);
  expect((await exportProject(page)).floors).toHaveLength(1);
});

test('PW-004 draw wall and PW-013 undo/redo', async ({page}) => {
  await createProject(page);
  await page.locator('#modeBuilding').click();
  await page.locator('[data-tool=wall]').click();
  await worldClick(page, -1, 0);
  await worldClick(page, 2, 0);
  let data = await exportProject(page);
  expect(data.floors[0].walls).toHaveLength(1);
  await page.locator('#undo').click();
  expect((await exportProject(page)).floors[0].walls).toHaveLength(0);
  await page.locator('#redo').click();
  expect((await exportProject(page)).floors[0].walls).toEqual(data.floors[0].walls);
});

test('PW-007 2D/3D and selected floors', async ({page}) => {
  await page.locator('#view3d').click();
  await expect(page.locator('#model')).toBeVisible();
  await expect(page.locator('#plan')).toBeHidden();
  await page.locator('#showAllFloors').check();
  await expect(page.locator('#viewTitle')).toHaveText('Všechna podlaží');
  await page.locator('.floor-choice').filter({hasText:'Sklep'}).click();
  await expect(page.locator('#showAllFloors')).not.toBeChecked();
  await expect(page.locator('#viewTitle')).toHaveText('Sklep');
  await page.locator('#view2d').click();
  await expect(page.locator('#plan')).toBeVisible();
  await expect(page.locator('#model')).toBeHidden();
});

test('PW-011 JSON export/import round trip', async ({page}) => {
  const original = await exportProject(page);
  await createProject(page);
  await page.locator('#fileInput').setInputFiles({
    name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(original)),
  });
  await expect(page.locator('#dialogTitle')).toHaveText('Načíst projekt?');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText(original.name);
  expect(await exportProject(page)).toEqual(original);
});

test('PW-012 project persistence after reload', async ({page}) => {
  await createProject(page, 'Trvalý projekt');
  await expect.poll(async () => page.evaluate(async () => {
    const id = localStorage.getItem(activeProjectKey);
    if (!id) return false;
    const record = projectDb ? await projectRecords('readonly', store => store.get(id)) : fallbackRecord(id);
    return record?.project?.name === 'Trvalý projekt';
  })).toBe(true);
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#projectName')).toHaveText('Trvalý projekt');
});

test('PW-015 layer switches', async ({page}) => {
  await page.locator('#showDimensions').uncheck();
  await page.locator('#installationVisibility summary').click();
  await page.locator('#showBeams').uncheck();
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#showDimensions')).not.toBeChecked();
  await page.locator('#installationVisibility summary').click();
  await expect(page.locator('#showBeams')).not.toBeChecked();
});

test('PW-018 cancel dimension with right click', async ({page}) => {
  await createProject(page);
  await page.locator('#modeBuilding').click();
  await page.locator('#dimensionTool').click();
  await worldClick(page, 0, 0);
  await worldClick(page, 1, 0, {button:'right'});
  expect((await exportProject(page)).floors[0].dimensions).toHaveLength(0);
  expect(await page.evaluate(() => draft)).toBeNull();
});

async function drawWall(page) {
  await page.locator('#modeBuilding').click();
  await page.locator('[data-tool=wall]').click();
  await worldClick(page, -2, 0);
  await worldClick(page, 2, 0);
}

test('PW-005 insert window and door', async ({page}) => {
  await createProject(page);
  await drawWall(page);
  await page.locator('[data-tool=window]').click();
  await worldClick(page, -1, 0);
  await page.locator('[data-tool=door]').click();
  await worldClick(page, 1, 0);
  await expect(page.locator('#dialog')).toBeVisible();
  await page.locator('#dialog select[name=system]').selectOption('manual');
  await page.locator('#dialog input[name=width]').fill('900');
  await page.locator('#dialog input[name=height]').fill('2050');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#dialog')).toBeHidden();
  const data = await exportProject(page);
  const openings = data.floors[0].walls[0].openings;
  expect(openings.map(o => o.type).sort()).toEqual(['door','window']);
  expect(openings.find(o => o.type === 'door').width).toBeCloseTo(.9);
});

test('PW-006 create dimension with measured length', async ({page}) => {
  await createProject(page);
  await page.locator('#modeBuilding').click();
  await page.locator('#dimensionTool').click();
  await worldClick(page, -1, 0);
  await worldClick(page, 1, 0);
  await worldClick(page, 0, 1);
  const {dimensions} = (await exportProject(page)).floors[0];
  expect(dimensions).toHaveLength(1);
  expect(Math.hypot(dimensions[0].b.x-dimensions[0].a.x,dimensions[0].b.y-dimensions[0].a.y)).toBeCloseTo(2,1);
});

for (const [system,type] of [['electricity','socket'],['water','outlet'],['drain','fixture'],['gas','valve'],['heating','radiator']]) {
  test('PW-008 place installation: '+system, async ({page}) => {
    await createProject(page);
    await page.locator('#modeNetworks').click();
    await page.locator('#networkTools [data-system="'+system+'"]').click();
    if(system==='heating') await page.locator('#electricalCategory').selectOption('radiator');
    if(system==='electricity') await page.locator('#electricalCategory').selectOption('Silnoproud');
    await page.locator('#installationPalette [data-type="'+type+'"]').click();
    await worldClick(page, 0, 0);
    const items=(await exportProject(page)).floors[0].installations;
    expect(items).toHaveLength(1);
    expect(items[0].type).toBe(type);
    expect(items[0].system).toBe(system==='heating'?'radiator':system);
  });
}

test('PW-009 create and finish water route', async ({page}) => {
  await createProject(page);
  await page.locator('#modeNetworks').click();
  await page.locator('#networkTools [data-system=water]').click();
  await page.locator('#installationPalette [data-type=cold]').click();
  await worldClick(page, -1, -1);
  await worldClick(page, 1, -1);
  await worldClick(page, 1, 1);
  await page.locator('#finishRoute').click();
  const route=(await exportProject(page)).floors[0].installations[0];
  expect(route.type).toBe('cold');
  expect(route.points).toHaveLength(3);
  expect(await page.evaluate(points => routeLength(points),route.points)).toBeCloseTo(4,1);
});

test('PW-010 linked routes between floors survive JSON import', async ({page}) => {
  const data=await exportProject(page);
  const lower=data.floors[0], upper=data.floors[1];
  const points=[{x:1,y:1},{x:2,y:1}];
  lower.installations=[{id:'lower-test-route',system:'water',type:'cold',name:'',points,endLink:{id:'upper-test-route',end:'start'}}];
  upper.installations=[{id:'upper-test-route',system:'water',type:'cold',name:'',points}];
  await page.locator('#fileInput').setInputFiles({name:'linked.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await expect(page.locator('#dialogTitle')).toHaveText('Načíst projekt?');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#dialog')).toBeHidden();
  expect(await page.evaluate(() => projectRouteLinks(project.floors).length)).toBe(1);
  expect((await exportProject(page)).floors[0].installations[0].endLink).toEqual({id:'upper-test-route',end:'start'});
});

test('PW-014 download actual PDF drawing', async ({page}) => {
  await page.locator('#projectMenu').click();
  await page.locator('#exportPdf').click();
  await page.locator('#dialog select[name=format]').selectOption('A4');
  const pending=page.waitForEvent('download');
  await page.locator('#dialogSubmit').click();
  const file=await pending;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
  const bytes=await fs.readFile(await file.path());
  expect(bytes.subarray(0,5).toString()).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(1000);
  expect(bytes.toString('latin1')).toContain('%%EOF');
});

test('PW-016 add individual ceiling beam', async ({page}) => {
  await createProject(page);
  await page.locator('#modeBuilding').click();
  await page.locator('[data-tool=ceilingTools]').click();
  await page.locator('[data-tool=beam]').click();
  await worldClick(page,-1,0);
  await worldClick(page,1,0);
  await expect(page.locator('#dialogTitle')).toHaveText('Stropní trám');
  await page.locator('#dialog input[name=width]').fill('160');
  await page.locator('#dialog input[name=height]').fill('200');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#dialog')).toBeHidden();
  const beams=(await exportProject(page)).floors[0].beams;
  expect(beams).toHaveLength(1);
  expect(beams[0].width).toBeCloseTo(.16);
  expect(beams[0].height).toBeCloseTo(.2);
  expect(Math.hypot(beams[0].b.x-beams[0].a.x,beams[0].b.y-beams[0].a.y)).toBeCloseTo(2,1);
});

test('PW-019 draw fence and lawn', async ({page}) => {
  await createProject(page);
  await page.locator('#modeBuilding').click();
  await page.locator('[data-tool=outdoorTools]').click();
  await page.locator('[data-tool=fence]').click();
  await worldClick(page,-1,-1);
  await worldClick(page,1,-1);
  await page.locator('[data-tool=outdoorTools]').click();
  await page.locator('[data-tool=lawn]').click();
  await worldClick(page,-1,0);
  await worldClick(page,1,0);
  await worldClick(page,1,1);
  await worldClick(page,-1,1);
  await worldClick(page,-1,1,{button:'right'});
  const floor=(await exportProject(page)).floors[0];
  expect(floor.fences).toHaveLength(1);
  expect(floor.outdoor).toHaveLength(1);
  expect(floor.outdoor[0].kind).toBe('lawn');
});

test('PW-020 visual smoke: rendered plan is not blank and survives view switch', async ({page},testInfo) => {
  const canvas=page.locator('#plan');
  await expect.poll(() => canvas.evaluate(c => {
    const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const colors=new Set();
    for(let i=0;i<d.length;i+=64) colors.add(d.slice(i,i+4).join(','));
    return colors.size;
  })).toBeGreaterThan(10);
  await page.mouse.move(1,1);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const before=await canvas.screenshot({animations:'disabled'});
  await page.locator('#view3d').click();
  await expect(page.locator('#model')).toBeVisible();
  await page.locator('#view2d').click();
  await page.mouse.move(1,1);
  await expect.poll(async () => (await canvas.screenshot({animations:'disabled'})).equals(before)).toBe(true);
  await testInfo.attach('plan',{body:before,contentType:'image/png'});
});

test('Unit: geometry and project validation', async ({page}) => {
  const result=await page.evaluate(() => {
    const a={x:0,y:0},b={x:3,y:4};
    const valid=sample(),broken=structuredClone(valid);
    broken.floors[0].height=-1;
    const tx=fittedPlanTransform(800,600,{minX:0,maxX:10,minY:0,maxY:6});
    return {
      distance:distance(a,b),
      length:routeLength([a,{x:3,y:0},b]),
      offset:signedOffset(a,{x:3,y:0},{x:1,y:2}),
      ends:dimensionEnds({a,b:{x:3,y:0},offset:2}),
      inverse:tx.inverse(tx.p({x:2,y:3})),
      valid:validProject(valid),invalid:validProject(broken),
      thickness:layerThickness([{mm:150},{mm:50}]),
    };
  });
  expect(result.distance).toBe(5);
  expect(result.length).toBe(7);
  expect(result.offset).toBe(2);
  expect(result.ends).toEqual([{x:0,y:2},{x:3,y:2}]);
  expect(result.inverse.x).toBeCloseTo(2);
  expect(result.inverse.y).toBeCloseTo(3);
  expect(result.valid).toBe(true);
  expect(result.invalid).toBe(false);
  expect(result.thickness).toBeCloseTo(.2);
});
