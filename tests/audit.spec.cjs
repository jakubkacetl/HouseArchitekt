const {test, expect}=require('@playwright/test');
const fs=require('node:fs/promises');

async function ready(page) {
  await page.goto('/');
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('.floor-row').first()).toBeVisible();
}
async function persisted(page,id) {
  return page.evaluate(async id=>projectDb ? projectRecords('readonly',s=>s.get(id)) : fallbackRecord(id),id);
}
async function saveBad(page,id) {
  await page.evaluate(async id=>{
    await projectRecords('readwrite',s=>s.put({id,project:{version:999},modified:1}));
  },id);
}
async function exportPdf(page,button) {
  await page.locator('#projectMenu').click();
  await page.locator(button).click();
  await page.locator('#dialog select[name=format]').selectOption('A4');
  const pending=page.waitForEvent('download');
  await page.locator('#dialogSubmit').click();
  return fs.readFile(await (await pending).path());
}

test('BUG-001 damaged database record survives startup and valid backup recovery',async({page})=>{
  await ready(page);
  await saveBad(page,'damaged');
  await page.evaluate(()=>{
    const backup=sample(); backup.name='Recovered audit';
    writeFallback({id:'damaged',project:backup,modified:2});
  });
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#projectName')).toHaveText('Recovered audit');
  expect((await persisted(page,'damaged')).project).toEqual({version:999});
  expect(await page.evaluate(()=>localStorage.getItem(activeProjectKey))).not.toBe('damaged');
  await expect(page.locator('#saveState')).toContainText('Poškozený projekt byl zachován');
});

test('BUG-006 failed IndexedDB write creates separate recovery copy',async({page})=>{
  await ready(page);
  const result=await page.evaluate(async()=>{
    const old=projectSlot, oldRecord=await projectRecords('readonly',s=>s.get(old));
    const db=projectDb, original=db.transaction;
    projectSlot='audit-failed-write';
    project={...project,name:'Fallback audit'};
    db.transaction=function(name,mode,...args){
      if(mode==='readwrite') throw new Error('simulated write failure');
      return original.call(this,name,mode,...args);
    };
    try {
      const ok=await saveProjectSlot();
      return {ok,copy:fallbackRecord(projectSlot),old:await projectRecords('readonly',s=>s.get(old)),oldRecord};
    } finally {db.transaction=original;}
  });
  expect(result.ok).toBe(true);
  expect(result.copy.project.name).toBe('Fallback audit');
  expect(result.old).toEqual(result.oldRecord);
  await expect(page.locator('#saveState')).toContainText('záložního úložiště');
});

test('BUG-007 invalid saved project rejected through UI',async({page})=>{
  await ready(page);
  await saveBad(page,'audit-invalid');
  const before=await page.evaluate(()=>JSON.stringify(project));
  await page.locator('#projectMenu').click();
  await page.locator('#savedProjects').click();
  await page.locator('#dialog select[name=saved]').selectOption('audit-invalid');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#dialogError')).toContainText('neplatný');
  expect(await page.evaluate(()=>JSON.stringify(project))).toBe(before);
});

test('BUG-008 import without IndexedDB preserves and reopens original project',async({page})=>{
  await page.addInitScript(()=>{indexedDB.open=()=>{throw new Error('offline database');};});
  await ready(page);
  const old=await page.evaluate(()=>({id:projectSlot,data:structuredClone(project)}));
  const next={...old.data,name:'Audit imported'};
  await page.locator('#fileInput').setInputFiles({name:'audit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(next))});
  await expect(page.locator('#dialogTitle')).toHaveText('Načíst projekt?');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText('Audit imported');
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  await expect(page.locator('#projectName')).toHaveText('Audit imported');
  await page.locator('#projectMenu').click();
  await page.locator('#savedProjects').click();
  await page.locator('#dialog select[name=saved]').selectOption(old.id);
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#projectName')).toHaveText(old.data.name);
  expect((await persisted(page,old.id)).project).toEqual(old.data);
});

test('BUG-011 invalid legacy localStorage preserved with warning',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('skica-domu-project-v1','{broken'));
  await ready(page);
  await expect(page.locator('#saveState')).toContainText('Původní data nebyla přepsána');
  expect(await page.evaluate(()=>localStorage.getItem('skica-domu-project-v1'))).toBe('{broken');
});

test('BUG-002 different route elevations and legitimate vertical device connection',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const f=floor('Test',0,2.8);
    const a={id:'a',system:'water',type:'cold',name:'',mountHeight:0,points:[{x:0,y:0},{x:1,y:0}]};
    const b={...a,id:'b',mountHeight:1,points:[{x:1,y:0},{x:2,y:0}]};
    f.installations=[a,b];
    const separated=routeConnections(a,f,[a,b],new Set());
    b.mountHeight=0;
    const same=routeConnections(a,f,[a,b],new Set());
    b.mountHeight=1;
    f.installations.push({id:'device',system:'water',type:'outlet',name:'',p:{x:1,y:0},mountHeight:1});
    return {separated,same,drop:routeConnections(a,f,[a,b],new Set()),path:routeWithDeviceDrops(a,f)};
  });
  expect(result.separated).toEqual([false,false]);
  expect(result.same).toEqual([false,true]);
  expect(result.drop).toEqual([false,true]);
  expect(result.path.at(-1)).toEqual([1,0,1]);
});

test('BUG-003 linked routes still report spatial overlap outside joint',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const lower=floor('Lower',0,2.8),upper=floor('Upper',3,2.8);
    lower.installations=[{id:'lower',system:'water',type:'cold',name:'Lower route',mountHeight:3,points:[{x:0,y:0},{x:2,y:0}],endLink:{id:'upper',end:'start'}}];
    upper.installations=[{id:'upper',system:'water',type:'cold',name:'Upper route',mountHeight:0,points:[{x:2,y:0},{x:0,y:0}]}];
    project={version:1,name:'Audit',floors:[lower,upper],active:lower.id};
    return {links:reviewedLinks().length,rows:reviewNetworks().map(r=>r.title)};
  });
  expect(result.links).toBe(1);
  expect(result.rows.some(t=>t.includes('Prostorový překryv'))).toBe(true);
});

test('BUG-004 overlapping shared endpoint vs legal right-angle joint',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const seg=(a,b)=>({a,b,r:.02});
    const a=seg([0,0,0],[1,0,0]);
    return [segmentOverlapOutsideJoint(a,seg([0,0,0],[.5,0,0]),true),segmentOverlapOutsideJoint(a,seg([0,0,0],[0,1,0]),true)];
  });
  expect(result[0]).not.toBeNull();
  expect(result[1]).toBeNull();
});

test('BUG-012 named circuits and panel exception',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const a={system:'electricity',type:'cable',circuit:'E1'};
    return [
      compatibleRouteCircuit(a,{...a,circuit:''}),
      compatibleRouteCircuit(a,{...a,circuit:'E2'}),
      compatibleRouteCircuit(a,{...a,circuit:' e1 '}),
      compatibleRouteCircuit(a,{type:'panel',circuit:''}),
      compatibleRouteCircuit({...a,circuit:''},{...a,circuit:''})
    ];
  });
  expect(result).toEqual([false,false,true,true,true]);
});

test('BUG-005 undo and redo invalidate actual 3D geometry and JSON state',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const before=scene(), rev=meshRevision, f=getFloor();
    const snapshot=JSON.stringify(project);
    commit(()=>f.walls.push(wall(point(12,0),point(15,0),.3)));
    const after=scene(), changed=JSON.stringify(project);
    history(undoStack,redoStack);
    const undone=scene(), undoJson=JSON.stringify(project);
    history(redoStack,undoStack);
    const redone=scene(), redoJson=JSON.stringify(project);
    return {rev,final:meshRevision,before:before.faces.length,after:after.faces.length,undone:undone.faces.length,redone:redone.faces.length,undoEqual:snapshot===undoJson,redoEqual:changed===redoJson};
  });
  expect(result.final).toBeGreaterThanOrEqual(result.rev+3);
  expect(result.after).toBeGreaterThan(result.before);
  expect(result.undone).toBe(result.before);
  expect(result.redone).toBe(result.after);
  expect(result.undoEqual&&result.redoEqual).toBe(true);
});

test('BUG-009 deduplicates raster history and restores exact data after 100 edits',async({page})=>{
  await ready(page);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  const before=await cdp.send('Runtime.getHeapUsage');
  const result=await page.evaluate(()=>{
    const stack=[],p=sample();
    const image='data:image/png;base64,'+'a'.repeat(500000);
    p.floors[0].underlay={image,origin:{x:0,y:0},ratio:1,opacity:.5,locked:false,visible:false};
    for(let i=0;i<100;i++){p.name='Edit '+i;pushHistory(stack,historySnapshot(p));}
    return {count:stack.length,bytes:historyRetainedBytes(stack),
      oldBytes:100*JSON.stringify(p).length*2,first:restoreHistory(stack[0]).name,
      latest:restoreHistory(stack.at(-1)).name,exact:restoreHistory(stack.at(-1)).floors[0].underlay.image===image};
  });
  await cdp.send('HeapProfiler.collectGarbage');
  const after=await cdp.send('Runtime.getHeapUsage');
  console.log('BUG-009 heap before/after',before.usedSize,after.usedSize,'retained bytes',result.bytes,'old estimate',result.oldBytes);
  expect(result.count).toBe(100);
  expect(result.bytes).toBeLessThan(result.oldBytes/10);
  expect(result.first).toBe('Edit 0');
  expect(result.latest).toBe('Edit 99');
  expect(result.exact).toBe(true);
});
test('BUG-009 changed raster versions restore independently and obey budget',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const stack=[],p=sample();
    for(let i=0;i<100;i++){
      p.floors[0].underlay={image:String(i)+'a'.repeat(500000)};
      pushHistory(stack,historySnapshot(p));
    }
    return {count:stack.length,bytes:historyRetainedBytes(stack),budget:historyBudget,
      last:restoreHistory(stack.at(-1)).floors[0].underlay.image.startsWith('99')};
  });
  expect(result.count).toBeLessThan(100);
  expect(result.bytes).toBeLessThanOrEqual(result.budget);
  expect(result.last).toBe(true);
});

test('BUG-010 real multipage PDF export and memory guard',async({page})=>{
  await ready(page);
  const pdf=await exportPdf(page,'#exportFloorsPdf');
  expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toMatch(/\/Type \/Pages[^\n]*\/Count [3-9]/);
  await page.evaluate(()=>{
    HTMLCanvasElement.prototype.toBlob=function(callback){callback({size:129*1024*1024});};
  });
  let downloaded=false;
  page.on('download',()=>downloaded=true);
  await page.locator('#projectMenu').click();
  await page.locator('#exportPdf').click();
  await page.locator('#dialog select[name=format]').selectOption('A4');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#toast')).toContainText('128 MiB');
  expect(downloaded).toBe(false);
});

test('BUG-010 sequential writer produces readable PDF with correct xref and disk sink',async({page})=>{
  await ready(page);
  const result=await page.evaluate(async()=>{
    const sink=await createPdfSink();
    const parts=[];
    const writer=createPdfWriter(async part=>{parts.push(part);await sink.write(part);});
    await writer.start();
    const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;
    const jpeg=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
    for(let i=0;i<20;i++) await writer.addPage({jpeg,pixelWidth:32,pixelHeight:32,widthMm:210,heightMm:297});
    await writer.finish();
    const blob=new Blob(parts),raw=new TextDecoder('latin1').decode(await blob.arrayBuffer());
    const xref=Number(/startxref\n(\d+)/.exec(raw)[1]);
    const valid=raw.slice(xref,xref+4)==='xref';
    const disk=sink.disk;
    await sink.abort();
    return {valid,disk,count:raw.includes('/Count 20'),size:blob.size};
  });
  expect(result.valid&&result.count).toBe(true);
  expect(result.disk).toBe(true);
  expect(result.size).toBeGreaterThan(1000);
});

test('BUG-001/006/011 damaged fallback survives later database write failure',async({page})=>{
  await ready(page);
  const old=await page.evaluate(()=>{
    const id=projectSlot;
    localStorage.setItem(fallbackProjectKey(id),'{broken');
    return id;
  });
  await page.reload();
  await expect(page.locator('#projectMenu')).toBeEnabled();
  const result=await page.evaluate(async old=>{
    const db=projectDb,original=db.transaction;
    db.transaction=function(name,mode,...args){
      if(mode==='readwrite') throw new Error('forced failure');
      return original.call(this,name,mode,...args);
    };
    try{
      project.name='Recovery test';
      const ok=await saveProjectSlot();
      return {ok,old:localStorage.getItem(fallbackProjectKey(old)),id:projectSlot,copy:fallbackRecord(projectSlot)?.project.name};
    }finally{db.transaction=original;}
  },old);
  expect(result.ok).toBe(true);
  expect(result.old).toBe('{broken');
  expect(result.id).not.toBe(old);
  expect(result.copy).toBe('Recovery test');
});
test('BUG-009 actual project commits retain raster and undo/redo across 100 edits',async({page})=>{
  await ready(page);
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  const before=await cdp.send('Runtime.getHeapUsage');
  const result=await page.evaluate(()=>{
    const image='data:image/png;base64,'+'a'.repeat(1000000);
    getFloor().underlay={image,origin:{x:0,y:0},ratio:1,opacity:.5,locked:false,visible:false};
    for(let i=0;i<100;i++) commit(()=>{project.name='Audit '+i;});
    return {count:undoStack.length,bytes:historyRetainedBytes(undoStack),name:project.name};
  });
  await cdp.send('HeapProfiler.collectGarbage');
  const retained=await cdp.send('Runtime.getHeapUsage');
  console.log('BUG-009 live history JS heap bytes',before.usedSize,retained.usedSize,result.bytes);
  expect(result.count).toBe(100);
  expect(result.bytes).toBeLessThan(32*1024*1024);
  const restored=await page.evaluate(()=>{
    history(undoStack,redoStack);
    const undo=project.name;
    history(redoStack,undoStack);
    return {undo,redo:project.name,image:getFloor().underlay.image.length};
  });
  expect(restored.undo).toBe('Audit 98');
  expect(restored.redo).toBe('Audit 99');
  expect(restored.image).toBe(1000022);
});
test('BUG-010 memory fallback exports valid PDF without OPFS',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{navigator.storage.getDirectory=async()=>{throw new Error('OPFS unavailable');};});
  const pdf=await exportPdf(page,'#exportFloorsPdf');
  expect(pdf.subarray(0,5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toMatch(/\/Type \/Pages[^\n]*\/Count [3-9]/);
});
test('BUG-010 rejects changed floor during asynchronous export',async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const original=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,...args){
      return original.call(this,blob=>{
        project.active=project.floors.find(f=>f.id!==project.active).id;
        cb(blob);
      },...args);
    };
  });
  let downloaded=false;page.on('download',()=>downloaded=true);
  await page.locator('#projectMenu').click();
  await page.locator('#exportPdf').click();
  await page.locator('#dialog select[name=format]').selectOption('A4');
  await page.locator('#dialogSubmit').click();
  await expect(page.locator('#toast')).toContainText('Výkres byl během exportu změněn');
  expect(downloaded).toBe(false);
});
