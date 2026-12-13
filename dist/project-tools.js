'use strict';

const activeProjectKey='housearchitekt-active-project';
let projectSlot,projectDb,persistenceRevision=0;
const fallbackProjectPrefix='housearchitekt-recovery-';
const fallbackProjectKey=id=>fallbackProjectPrefix+id;
function fallbackProjects() {
  const entries=[];
  try {
    for(let i=0;i<localStorage.length;i++) {
      const key=localStorage.key(i);
      if(!key?.startsWith(fallbackProjectPrefix)) continue;
      const id=key.slice(fallbackProjectPrefix.length),record=fallbackRecord(id);
      if(record?.id===id && validSavedRecord(record)) entries.push(record);
    }
  } catch {}
  return entries;
}
function mergeProjectEntries(databaseEntries,backupEntries) {
  const entries=new Map(databaseEntries.map(record=>[record.id,{...record,openId:record.id}]));
  for(const backup of backupEntries) {
    const saved=entries.get(backup.id);
    // Keep an invalid database record intact when recovering a valid copy.
    if(saved && !validSavedRecord(saved)) {
      entries.set(backup.id,{...backup,openId:null,recovery:true});
    } else if(!saved || backup.modified>=saved.modified) {
      entries.set(backup.id,{...backup,openId:backup.id,recovery:true});
    }
  }
  return [...entries.values()].sort((a,b)=>(b.modified||0)-(a.modified||0));
}
async function availableProjects() {
  let records=[];
  if(projectDb) {
    try {records=await projectRecords('readonly',store=>store.getAll());}
    catch {toast('Databázi nelze načíst; zobrazeny dostupné záložní projekty.');}
  }
  return mergeProjectEntries(records,fallbackProjects());
}
function validSavedRecord(record) {
  try {return !!record && validProject(record.project);} catch {return false;}
}
function fallbackRecord(id) {
  if(!id) return null;
  try {return JSON.parse(localStorage.getItem(fallbackProjectKey(id)));} catch {return null;}
}
function writeFallback(record) {
  localStorage.setItem(fallbackProjectKey(record.id),JSON.stringify(record));
  localStorage.setItem(activeProjectKey,record.id);
}
function removeFallback(id,modified) {
  try {
    const fallback=fallbackRecord(id);
    if(fallback && validSavedRecord(fallback) && fallback.modified<=modified)
      localStorage.removeItem(fallbackProjectKey(id));
  } catch {}
}
function projectRecords(mode,action) {
  return new Promise((resolve,reject)=>{
    const tx=projectDb.transaction('projects',mode),request=action(tx.objectStore('projects'));
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
}
async function saveProjectSlot() {
  const revision=++persistenceRevision;
  const record={id:projectSlot,project,modified:Date.now()};
  try {
    if(projectDb) {
      await projectRecords('readwrite',store=>store.put(record));
      removeFallback(record.id,record.modified);
    } else writeFallback(record);
    if(revision===persistenceRevision) $('saveState').innerHTML='<i></i> Uloženo v prohlížeči';
    return true;
  } catch {
    // Only the latest active write may change the recovery pointer.
    if(revision===persistenceRevision) {
      try {
        writeFallback(record);
        $('saveState').textContent='Uloženo do záložního úložiště';
        return true;
      } catch {
        $('saveState').textContent='Uložení selhalo – stáhni JSON zálohu';
      }
    }
    return false;
  }
}
async function initWorkspaceStorage() {
  document.querySelector('main').inert=true;
  $('projectMenu').disabled=$('projectName').disabled=true;
  let warning=legacyProjectWarning?'Starší uložený projekt nelze načíst. Původní data nebyla přepsána.':'';
  let id=null,saved=null;
  try {id=localStorage.getItem(activeProjectKey);} catch {}
  const fallback=fallbackRecord(id);
  let damagedFallback=false;
  try {damagedFallback=!!id && localStorage.getItem(fallbackProjectKey(id))!==null && !validSavedRecord(fallback);} catch {}
  try {
    projectDb=await new Promise((resolve,reject)=>{
      const request=indexedDB.open('HouseArchitekt',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('projects',{keyPath:'id'});
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(new Error('Úložiště je zablokované.'));
    });
    saved=id?await projectRecords('readonly',store=>store.get(id)):null;
  } catch {projectDb=null;}
  const dbValid=validSavedRecord(saved),fallbackValid=validSavedRecord(fallback);
  if(dbValid || fallbackValid) {
    const chosen=fallbackValid && (!dbValid || fallback.modified>=saved.modified)?fallback:saved;
    // Do not overwrite an invalid database record even if a recovery copy is available.
    projectSlot=(saved && !dbValid || damagedFallback)?uid():id;
    project=linkStoredLintels(chosen.project);
    if(saved && !dbValid) warning='Poškozený projekt byl zachován; otevřena záložní kopie.';
    else if(damagedFallback) warning='Poškozená záložní kopie byla zachována; otevřen platný projekt.';
  } else {
    projectSlot=uid();
    if(saved || fallback || id) warning='Původní projekt nebylo možné načíst. Nebyl přepsán; otevřen samostatný návrh.';
  }
  try {localStorage.setItem(activeProjectKey,projectSlot);} catch {}
  try {await saveProjectSlot();}
  finally {
    document.querySelector('main').inert=false;
    $('projectMenu').disabled=$('projectName').disabled=false;
    refresh();
    if(warning) {
      $('saveState').textContent=warning;
      toast(warning);
    }
  }
}
function openSavedProject(next,id=uid()) {
  if(!validSavedRecord({project:next})) return 'Projekt je neplatný. Aktuální návrh nebyl změněn.';
  linkStoredLintels(next);
  projectSlot=id;
  try {localStorage.setItem(activeProjectKey,id);} catch {}
  project=next;
  project.active=getFloor().id;
  undoStack.length=redoStack.length=0;
  selection=null;
  tool='select';
  highlightedCircuit='';
  cancelDraft();
  resetPlan();
  resetModel();
  meshRevision++;
  save();
  refresh();
}
async function projectsDialog() {
  setMenu(false);
  try {
    const entries=await availableProjects();
    if(!entries.length) {toast('Žádné uložené projekty nejsou dostupné. Nejprve ulož nebo exportuj aktuální projekt.');return;}
    openDialog('Projekty a varianty','<label class="field wide">Uložený projekt<select name="saved">'+entries.map(item=>
      '<option value="'+escapeHtml(item.id)+'"'+(item.id===projectSlot?' selected':'')+'>'+escapeHtml((validSavedRecord(item)?item.project.name:'Neplatný projekt – '+item.id)+(item.recovery?' (záložní kopie)':''))+'</option>').join('')+
      '</select></label>','Otevřít',data=>{
        const entry=entries.find(item=>item.id===data.get('saved'));
        if(entry && entry.id!==projectSlot) return openSavedProject(entry.project,entry.openId??uid());
      },'<div class="form-actions"><button id="duplicateProject" type="button" class="secondary">Vytvořit variantu aktuálního projektu</button></div>');
    $('duplicateProject').onclick=()=>{
      $('dialog').close();
      openDialog('Vytvořit variantu',grid(textField('name','Název varianty',(project.name+' – varianta').slice(0,80))),'Vytvořit',data=>{
        const name=data.get('name').trim();
        if(!validName(name)) return 'Zadej název varianty.';
        return openSavedProject({...structuredClone(project),name});
      });
    };
  } catch {toast('Uložené projekty se nepodařilo načíst.');}
}

const validEmbeddedImage=value=>typeof value==='string' && value.length<=2_000_000 &&
  /^data:image\/(?:jpeg|png|webp);base64,[a-z\d+/]+=*$/i.test(value);
function validUnderlay(u) {
  return u && validEmbeddedImage(u.image) && validPoint(u.origin) && finite(u.ratio,.000001,100) &&
    finite(u.opacity,.05,1) && typeof u.locked==='boolean' && typeof u.visible==='boolean';
}
const embeddedImages=new Map();
function embeddedImage(source) {
  if(!embeddedImages.has(source)) {
    if(embeddedImages.size>=16) embeddedImages.delete(embeddedImages.keys().next().value);
    const image=new Image();
    image.onload=requestDraw;
    image.src=source;
    embeddedImages.set(source,image);
  }
  return embeddedImages.get(source);
}
async function importRaster(file,pageNumber=1) {
  if(!file || file.size>35_000_000) throw new Error('Vyber soubor do 35 MB.');
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{alpha:false});
  if(file.type==='application/pdf' || /\.pdf$/i.test(file.name)) {
    const base=new URL('vendor/pdf/',document.baseURI),pdfjs=await import(new URL('pdf.min.mjs',base).href);
    pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href;
    const source=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,
      wasmUrl:new URL('wasm/',base).href,cMapUrl:new URL('cmaps/',base).href,cMapPacked:true,
      standardFontDataUrl:new URL('standard_fonts/',base).href});
    try {
      const pdf=await source.promise;
      if(pageNumber>pdf.numPages) throw new Error('PDF má pouze '+pdf.numPages+' stran.');
      const page=await pdf.getPage(pageNumber),size=page.getViewport({scale:1});
      const viewport=page.getViewport({scale:1800/Math.max(size.width,size.height)});
      canvas.width=Math.ceil(viewport.width);
      canvas.height=Math.ceil(viewport.height);
      await page.render({canvas,canvasContext:context,viewport}).promise;
    } finally {await source.destroy();}
  } else {
    const bitmap=await createImageBitmap(file);
    try {
      const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      context.fillStyle='#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    } finally {bitmap.close();}
  }
  for(const quality of [.76,.58,.4,.25]) {
    const image=canvas.toDataURL('image/jpeg',quality);
    if(validEmbeddedImage(image)) return {image,width:canvas.width};
  }
  throw new Error('Obrázek je příliš velký.');
}
function underlayDialog() {
  const f=getFloor(),u=f.underlay;
  const settings=u?numberField('opacity','Krytí (%)',u.opacity*100,5,100,true,1)+
    '<label class="toolbar-check"><input type="checkbox" name="visible"'+(u.visible?' checked':'')+'> Zobrazit podklad</label> '+
    '<label class="toolbar-check"><input type="checkbox" name="locked"'+(u.locked?' checked':'')+'> Zamknout podklad</label>':'';
  openDialog('Podklad · '+escapeHtml(f.name),
    '<label class="field wide">Obrázek nebo PDF<input name="image" type="file" accept="image/png,image/jpeg,image/webp,.pdf,application/pdf"></label>'+
    numberField('page','Strana PDF',1,1,10000,true,1)+settings,'Použít',data=>{
      const file=data.get('image');
      if(!file.size) {
        if(!u) return 'Vyber obrázek nebo PDF.';
        commit(()=>Object.assign(u,{opacity:Number(data.get('opacity'))/100,visible:data.has('visible'),locked:data.has('locked')}));
        return;
      }
      const source=project;
      importRaster(file,Number(data.get('page'))).then(result=>{
        if(project!==source || !source.floors.includes(f)) return;
        const bounds=bounds2(f),ratio=Math.max(4,bounds.maxX-bounds.minX)/result.width;
        commit(()=>{f.underlay={image:result.image,origin:point(bounds.minX,bounds.minY),ratio,opacity:.45,locked:false,visible:true};});
        toast('Podklad je načtený. Nastav měřítko dvěma body.');
      }).catch(error=>toast('Podklad se nepodařilo načíst. '+(error.message??'')));
    },u?'<div class="form-actions"><button id="calibrateUnderlay" class="secondary" type="button">Nastavit měřítko</button>'+
      '<button id="moveUnderlay" class="secondary" type="button">Přesunout</button><button id="deleteUnderlay" class="danger" type="button">Odebrat</button></div>':'');
  if(!u) return;
  function start(name) {
    if(u.locked || !u.visible) {toast('Podklad nejdřív zobraz a odemkni.');return;}
    $('dialog').close();
    setTool(name);
  }
  $('calibrateUnderlay').onclick=()=>start('calibrateUnderlay');
  $('moveUnderlay').onclick=()=>start('moveUnderlay');
  $('deleteUnderlay').onclick=()=>{$('dialog').close();commit(()=>{delete f.underlay;});};
}
function underlayClick(f,p) {
  const u=f.underlay;
  if(!u || u.locked || !u.visible || !validPoint(p)) return;
  if(!draft) {freezePlan();draft={a:p};refreshControls();return;}
  const a=draft.a,span=distance(a,p);
  if(span<.001) return;
  if(tool==='moveUnderlay') {
    const origin=point(u.origin.x+p.x-a.x,u.origin.y+p.y-a.y);
    if(!validPoint(origin)) {toast('Podklad by byl mimo rozsah půdorysu.');return;}
    commit(()=>{u.origin=origin;tool='select';cancelDraft();});
    return;
  }
  openDialog('Skutečná vzdálenost',grid(lengthField('length','Vzdálenost mezi body',span,.001,2000,true)),'Nastavit',data=>{
    const factor=readLength(data,'length')/span;
    const origin=point(a.x+(u.origin.x-a.x)*factor,a.y+(u.origin.y-a.y)*factor),ratio=u.ratio*factor;
    if(!finite(ratio,.000001,100) || !validPoint(origin)) return 'Výsledné měřítko nebo poloha jsou mimo rozsah.';
    commit(()=>{Object.assign(u,{origin,ratio});tool='select';cancelDraft();});
  });
}
function drawUnderlay(f,tx) {
  const u=f.underlay;
  if(!u?.visible) return;
  const image=embeddedImage(u.image);
  if(!image.complete || !image.naturalWidth) return;
  const start=tx.p(u.origin),scale=u.ratio*tx.s;
  ctx.save();
  ctx.globalAlpha=u.opacity;
  ctx.drawImage(image,start.x,start.y,image.naturalWidth*scale,image.naturalHeight*scale);
  ctx.restore();
}
function validRouteRecord(record) {
  return record && (record.photo==null || validEmbeddedImage(record.photo)) &&
    typeof record.note==='string' && record.note.length<=1000 &&
    (record.cornerDistance==null || finite(record.cornerDistance,0,2000)) &&
    (record.floorHeight==null || finite(record.floorHeight,-500,500));
}
function routeRecordDialog(route,f) {
  const record=route.record??{};
  openDialog('Skutečné provedení',grid(
    '<label class="field wide">Poznámka nebo označení rohu<textarea name="note" maxlength="1000" rows="3">'+escapeHtml(record.note??'')+'</textarea></label>'+
    lengthField('cornerDistance','Skutečná vzdálenost od rohu',record.cornerDistance,0,2000,false,{optional:true})+
    lengthField('floorHeight','Skutečná výška od hotové podlahy',record.floorHeight,-500,500,false,{optional:true})+
    '<label class="field wide">Fotka před zakrytím<input type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label>'+
    (record.photo?'<figure><img class="route-photo" src="'+escapeHtml(record.photo)+'" alt="Fotka skutečného provedení"></figure>'+
      '<label class="toolbar-check"><input type="checkbox" name="removePhoto"> Odebrat fotografii</label>':'')),'Uložit',data=>{
    const next={note:data.get('note').trim(),photo:data.has('removePhoto')?null:record.photo??null,
      cornerDistance:readLength(data,'cornerDistance'),floorHeight:readLength(data,'floorHeight')};
    if(!validRouteRecord(next)) return 'Zkontroluj zadané kóty.';
    const photo=data.get('photo'),source=project;
    if(!photo.size) {commit(()=>{route.record=next;});return;}
    importRaster(photo).then(result=>{
      if(project===source && source.floors.includes(f) && installationOn(f).includes(route)) {
        commit(()=>{route.record={...next,photo:result.image};});
      }
    }).catch(()=>toast('Fotku se nepodařilo načíst.'));
  });
}
