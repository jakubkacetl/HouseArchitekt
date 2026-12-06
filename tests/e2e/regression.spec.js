const {test, expect} = require('@playwright/test');
const fs = require('node:fs/promises');
const fixture = require('../fixtures/legacy-project.json');

async function start(page) {
  await page.goto('/');
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#plan')).toBeVisible();
}
async function menu(page,id) {
  await page.locator('#projectMenu').click();
  await page.locator('#'+id).click();
}
async function create(page,name) {
  await menu(page,'newProject');
  await page.locator('#dialog input[name=name]').fill(name);
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText(name);
  await expect(page.locator('#dialog')).not.toBeVisible();
}
async function exported(page) {
  const pending = page.waitForEvent('download');
  await menu(page,'exportProject');
  const download=await pending;
  return JSON.parse(await fs.readFile(await download.path(),'utf8'));
}
async function importFixture(page,data) {
  await page.locator('#fileInput').setInputFiles({name:'regression.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await expect(page.locator('#dialog')).toBeVisible();
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText(data.name);
}

test('@smoke startup without uncaught errors', async ({page})=>{
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await start(page);
  await expect(page.locator('#floorList .floor-row')).not.toHaveCount(0);
  await page.locator('#view3d').click();
  await expect(page.locator('#model')).toBeVisible();
  await page.locator('#view2d').click();
  await expect(page.locator('#plan')).toBeVisible();
  expect(errors).toEqual([]);
});

test('@smoke create, export and reload project', async ({page})=>{
  await start(page);
  await create(page,'CI prázdný dům');
  const data=await exported(page);
  expect(data.version).toBe(1);
  expect(data.floors).toHaveLength(1);
  expect(data.floors[0].walls).toEqual([]);
  await expect(page.locator('#saveState')).toContainText('Uloženo');
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#projectName')).toHaveText(data.name);
  expect(await exported(page)).toEqual(data);
});

test('legacy JSON round trip preserves geometry and floors', async ({page})=>{
  await start(page);
  await importFixture(page,fixture);
  const data=await exported(page);
  expect(data.floors.map(f=>f.id)).toEqual(fixture.floors.map(f=>f.id));
  expect(data.floors[0].walls[0]).toMatchObject(fixture.floors[0].walls[0]);
  await expect(page.locator('#floorList .floor-row')).toHaveCount(2);
  await page.locator('#floorList .floor-row').filter({hasText:'1. patro'}).locator('button').first().click();
  expect((await exported(page)).active).toBe('upper');
});

test('invalid JSON version does not replace active project', async ({page})=>{
  await start(page);
  const before=await exported(page);
  await page.locator('#fileInput').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...fixture,version:999}))});
  await expect(page.locator('#toast')).toContainText('Soubor se nepodařilo načíst');
  expect(await exported(page)).toEqual(before);
});

test('BUG-008 fallback projects can be listed and reopened', async ({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(IDBFactory.prototype,'open',{configurable:true,value(){throw Error('Simulated IndexedDB failure');}});});
  await start(page);
  await create(page,'Záložní A');
  await create(page,'Záložní B');
  await menu(page,'savedProjects');
  const select=page.locator('#dialog select[name=saved]');
  await expect(select.locator('option').filter({hasText:'Záložní A'})).toHaveCount(1);
  await select.selectOption({label:'Záložní A (záložní kopie)'});
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText('Záložní A');
  expect((await exported(page)).name).toBe('Záložní A');
});

test('rename supports undo and redo', async ({page})=>{
  await start(page);
  await create(page,'Původní');
  await page.locator('#projectName').click();
  await page.locator('#dialog input[name=name]').fill('Přejmenovaný');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText('Přejmenovaný');
  await page.locator('#undo').click();
  await expect(page.locator('#projectName')).toHaveText('Původní');
  await page.locator('#redo').click();
  await expect(page.locator('#projectName')).toHaveText('Přejmenovaný');
});
