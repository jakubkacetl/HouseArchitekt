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
  const pos = await page.evaluate(({x,y}) => planTransform().p({x,y}), {x,y});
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
