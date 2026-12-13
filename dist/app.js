'use strict';
const $ = id => document.getElementById(id);
const icons = {
  cube:'M12 3 21 8v8l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v8',
  layers:'M12 3 22 8l-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  plus:'M12 5v14 M5 12h14',minus:'M5 12h14',close:'M6 6l12 12 M18 6 6 18',
  edit:'m4 16 11-11 4 4L8 20H4z M13 7l4 4', undo:'M9 5 4 10l5 5 M4 10h10a5 5 0 0 1 0 10',
  redo:'m15 5 5 5-5 5 M20 10H10a5 5 0 0 0 0 10', down:'m6 9 6 6 6-6',
  folder:'M3 6h7l2 3h9v11H3z',upload:'M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4',
  download:'M12 4v12 M7 11l5 5 5-5 M4 16v4h16v-4',
  print:'M7 8V3h10v5 M7 17H4V8h16v9h-3 M7 14h10v7H7z M16 11h1',
  pointer:'m5 3 14 10-7 1-4 6z',wall:'M3 5h18v14H3z M3 12h18 M12 5v7 M8 12v7 M16 12v7',
  window:'M4 4h16v16H4z M12 4v16 M4 12h16',door:'M4 21h16 M7 21V4h10v17 M14 13h.01',
  fence:'M3 6v13 M9 6v13 M15 6v13 M21 6v13 M3 10h18 M3 16h18',
  lawn:'M3 19h18 M8 19 5 10 M8 19l2-7 M15 19l-2-12 M15 19l4-10',
  path:'M4 20l7-16h4l5 16 M13 8v2 M12 14v3',
  beam:'M4 5h16v3h-6v8h6v3H4v-3h6V8H4z',
  stairs:'M3 19h5v-5h5V9h5V4h3',
  chimney:'M6 4h12v4H6z M7 8v12h10V8 M7 15h10 M12 8v7',
  installation:'M6 3v5a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v7 M3 3h6 M15 21h6',
  ruler:'m3 15 12-12 6 6L9 21z M7 11l3 3 M11 7l3 3 M15 3l3 3',
  label:'M4 5h11l5 7-5 7H4z M8 11h.01',
  plan:'M4 4h16v16H4z M4 11h9 M13 4v7 M10 20v-5h10',
  fit:'M9 4H4v5 M15 4h5v5 M4 15v5h5 M20 15v5h-5',
  sliders:'M4 7h16 M4 12h16 M4 17h16 M8 5v4 M16 10v4 M10 15v4'
};
function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + icons[name] + '"/></svg>';
}
function hydrateIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
  for (const el of root.querySelectorAll('[data-icon-before]')) el.insertAdjacentHTML('afterbegin',icon(el.dataset.iconBefore));
  for (const el of root.querySelectorAll('[data-icon-after]')) el.insertAdjacentHTML('beforeend',icon(el.dataset.iconAfter));
}
const digits = new Intl.NumberFormat('cs-CZ', {minimumFractionDigits:2,maximumFractionDigits:2});
const millimetersPerMeter=1000;
const toMillimeters=n=>Number((n*millimetersPerMeter).toFixed(6));
const fromMillimeters=value=>Number(value)/millimetersPerMeter;
const millimeterFormat=new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:1});
const lengthText=n=>millimeterFormat.format(toMillimeters(n))+'\u00a0mm';
const elevation=n=>(n>=.00005?'+':'')+lengthText(n);
const escapeHtml = s => String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const uid = () => crypto.randomUUID();
const point = (x,y) => ({x,y});
const distance = (a,b) => Math.hypot(b.x-a.x,b.y-a.y);
const clamp = (v,min,max) => Math.min(max,Math.max(min,v));
const round = (v,step=.01) => Number((Math.round(v/step)*step).toFixed(4));
const minimumDimensionLength=.01,dimensionLengthTolerance=.00001;
const labels = {wall:'Zeď',window:'Okno',door:'Dveře',dimension:'Kóta',stair:'Schodiště'};
const storageKey = 'skica-domu-project-v1';

function wall(a,b,thickness=.3) { return {id:uid(),a,b,thickness,openings:[]}; }
function floor(name,z,height,walls=[]) { return {id:uid(),name,z,height,walls,dimensions:[],ceiling:[],stairs:[]}; }
function perimeter(x1,y1,x2,y2,thickness) {
  const points=[point(x1,y1),point(x2,y1),point(x2,y2),point(x1,y2)];
  return points.map((p,i)=>wall(p,points[(i+1)%4],thickness));
}
function opening(type,offset,width,height,sill=0) { return {id:uid(),type,offset,width,height,sill}; }
function sample() {
  const basement = floor('Sklep',-2.45,2.45,perimeter(0,0,4.5,4.5,.3));
  const ground = floor('Přízemí',0,2.8,perimeter(0,0,10,6,.3));
  const upper = floor('1. patro',2.8,2.65,perimeter(0,0,10,6,.3));
  ground.walls[0].openings.push(opening('window',2.25,1.7,1.3,.9),opening('window',7.6,1.7,1.3,.9));
  ground.walls[1].openings.push(opening('window',2.15,1.45,1.3,.9));
  ground.walls[2].openings.push(opening('door',1.65,1,2.05),opening('window',7.75,1.85,1.3,.9));
  ground.walls[3].openings.push(opening('window',2.25,1.25,1.3,.9));
  const division=wall(point(5.75,0),point(5.75,6),.15);
  division.openings.push(opening('door',3.95,.9,2.05));
  const hall=wall(point(5.75,3.05),point(10,3.05),.15);
  hall.openings.push(opening('door',2.4,.8,2.05));
  ground.walls.push(division,hall);
  upper.walls[0].openings.push(opening('window',2.5,1.45,1.25,.9),opening('window',7.45,1.45,1.25,.9));
  upper.walls[1].openings.push(opening('window',2.4,1.45,1.25,.9));
  upper.walls[2].openings.push(opening('window',2.35,1.45,1.25,.9),opening('window',7.6,1.45,1.25,.9));
  const upperDivision=wall(point(5,0),point(5,6),.15);
  upperDivision.openings.push(opening('door',4,.85,2.05));
  upper.walls.push(upperDivision);
  ground.dimensions.push({id:uid(),a:point(0,0),b:point(10,0),offset:-.95},{id:uid(),a:point(10,0),b:point(10,6),offset:-.95});
  return {version:1,name:'Rodinný dům',floors:[basement,ground,upper],active:ground.id};
}
const finite = (v,min,max) => Number.isFinite(v) && v>=min && v<=max;
const validPoint = p => !!p && finite(p.x,-1000,1000) && finite(p.y,-1000,1000);
const validName = s => typeof s==='string' && s.trim().length>0 && s.length<=80;
const stairsOn = f => f.stairs??[];
const ceilingLayers = f => f.ceiling??[];
const baseFloorLayers = f => f.floorBase??[];
const layerThickness = layers => layers.reduce((sum,layer)=>sum+layer.mm,0)/1000;
const ceilingThickness = f => layerThickness(ceilingLayers(f));
const ceilingLevel = f => f.z+f.height;
const assemblyTop = f => ceilingLevel(f)+ceilingThickness(f);
const wallHeight = (w,f) => w.height??f.height;
const orderedFloors = floors => [...floors].sort((a,b)=>a.z-b.z);
function nextFloor(f) {
  return orderedFloors(project.floors).find(upper=>upper.z>f.z);
}
function stairMetrics(s,f,run=distance(s.a,s.b)) {
  const upstairs=project.floors.find(upper=>upper.id===s.toFloorId);
  const rise=upstairs.z-f.z;
  const riser=rise/s.rises,tread=run/(s.rises-1);
  return {upstairs,rise,riser,tread,angle:Math.atan2(riser,tread)*180/Math.PI};
}
function openingProblem(o,w,f) {
  if (o.offset-o.width/2 < -.00001 || o.offset+o.width/2 > distance(w.a,w.b)+.00001) return 'Otvor musí ležet celý uvnitř zdi.';
  if (o.sill+o.height > wallHeight(w,f)+.00001) return 'Otvor přesahuje výšku zdi.';
  if (!validOpeningVariant(o)) return 'Zkontroluj šířku dveří, šířku okna a výšku parapetu.';
  const parts=openingParts(o);
  if (w.openings.some(other=>other.id!==o.id && openingParts(other).some(b=>parts.some(a=>
    a.left<b.right-.00001 && b.left<a.right-.00001 && a.low<b.top-.00001 && b.low<a.top-.00001)))) {
    return 'Otvor se překrývá s jiným otvorem.';
  }
  return openingStructureProblem(o,w,f);
}
const validPhase=e=>e.phase===undefined || Object.hasOwn(phases,e.phase);
function validProject(p) {
  if (!p || p.version!==1 || !validName(p.name) || !Array.isArray(p.floors) || !p.floors.length || p.floors.length>50) return false;
  if(p.foundation!==undefined && (!p.foundation || !finite(p.foundation.bottom,-500,500) ||
    !finite(p.foundation.top,-500,500) || p.foundation.top<=p.foundation.bottom)) return false;
  if(p.circuitColors!==undefined && (!p.circuitColors || typeof p.circuitColors!=='object' ||
    Array.isArray(p.circuitColors) || Object.entries(p.circuitColors).some(([key,color])=>
      !key || key.length>80 || key!==circuitKey(key) || typeof color!=='string' || !Object.hasOwn(circuitPalette,color)))) return false;
  const ids=new Set();
  const unique = id => typeof id==='string' && id.length>0 && id.length<=80 && !ids.has(id) && !!ids.add(id);
  const floorLevels=new Map(p.floors.map(f=>[f?.id,f?.z]));
  return p.floors.every(f=>f && unique(f.id) && validName(f.name) && finite(f.z,-500,500) && finite(f.height,.2,30)
    && (f.installations===undefined || (Array.isArray(f.installations) && f.installations.length<=installationLimit &&
      f.installations.every(e=>validInstallation(e) && unique(e.id))))
    && (f.outdoor===undefined || Array.isArray(f.outdoor) && f.outdoor.length<=outdoorLimit &&
      f.outdoor.every(e=>validOutdoor(e,unique)))
    && (f.ceilingGrids===undefined || Array.isArray(f.ceilingGrids) && f.ceilingGrids.length<=100 &&
      f.ceilingGrids.every(e=>validCeilingGrid(e) && unique(e.id)))
    && (f.beams===undefined || Array.isArray(f.beams) && f.beams.length<=beamLimit &&
      f.beams.every(e=>validBeam(e) && unique(e.id)))
    && (f.fences===undefined || Array.isArray(f.fences) && f.fences.length<=fenceLimit &&
      f.fences.every(fence=>validFence(fence,unique)))
    && installationOn(f).every(e=>{
      if(e.fenceId==null) return true;
      const fence=fencesOn(f).find(item=>item.id===e.fenceId);
      return fence && !fenceMountProblem(e,fence);
    })
    && [f.ceiling,f.floorBase].every(layers=>layers===undefined || (Array.isArray(layers) && layers.length<=16
      && layers.every(layer=>layer && validName(layer.name) && Number.isInteger(layer.mm) && finite(layer.mm,1,2000))))
    && (f.chimneys===undefined || (Array.isArray(f.chimneys) && f.chimneys.length<=100 &&
      f.chimneys.every(c=>validChimney(c) && unique(c.id))))
    && (f.stairs===undefined || (Array.isArray(f.stairs) && f.stairs.length<=100
      && f.stairs.every(s=>s && unique(s.id) && validPoint(s.a) && validPoint(s.b) && distance(s.a,s.b)>=.09999
        && finite(s.width,.1,20) && Number.isInteger(s.rises) && finite(s.rises,2,200) && floorLevels.get(s.toFloorId)>f.z)))
    && (f.underlay===undefined || validUnderlay(f.underlay))
    && (f.roomLabels===undefined || (Array.isArray(f.roomLabels) && f.roomLabels.length<=roomLabelLimit &&
      f.roomLabels.every(label=>label && unique(label.id) && validName(label.name) && validPoint(label.p))))
    && Array.isArray(f.walls) && f.walls.length<=600 && Array.isArray(f.dimensions) && f.dimensions.length<=600
    && f.dimensions.every(d=>d && unique(d.id) && validPoint(d.a) && validPoint(d.b) &&
      distance(d.a,d.b)>=minimumDimensionLength-dimensionLengthTolerance && finite(d.offset,-50,50) &&
      (d.system===undefined || Object.hasOwn(installationSystems,d.system)))
    && f.walls.every(w=>w && validPhase(w) && unique(w.id) && validPoint(w.a) && validPoint(w.b) && distance(w.a,w.b)>=.04999
      && (w.material===undefined || Object.hasOwn(wallMaterials,w.material)) &&
      (w.sdkGrid===undefined || validWallGrid(w.sdkGrid)) && finite(w.thickness,.03,5) && (w.height==null || finite(w.height,.05,30))
      && Array.isArray(w.openings) && w.openings.length<=30
      && w.openings.every(o=>o && validPhase(o) && unique(o.id) && ['window','door'].includes(o.type) && finite(o.offset,0,3000)
        && finite(o.width,.05,30) && finite(o.height,.05,30) && finite(o.sill,0,30) && validOpeningVariant(o) &&
        (o.lintels===undefined || Array.isArray(o.lintels) && o.lintels.length<=lintelLimit &&
          o.lintels.every(e=>validLintel(e) && unique(e.id)) && !lintelCouplingProblem(o.lintels.map(e=>e.coupling))) &&
        validLintelCouplingNotes(o) && validLintelRodCounts(o) &&
        (o.lintelLabelOffset===undefined || validPoint(o.lintelLabelOffset)) &&
        (o.lintelLabelHidden===undefined || typeof o.lintelLabelHidden==='boolean'))
      && w.openings.every(o=>!openingProblem(o,w,f))));
}
let legacyProjectWarning=false;
function readProject() {
  try {
    const raw=localStorage.getItem(storageKey);
    if(raw!==null) {
      const saved=JSON.parse(raw);
      if(validProject(saved)) return linkStoredLintels(saved);
      legacyProjectWarning=true;
    }
  } catch {legacyProjectWarning=true;}
  return sample();
}
let project=readProject();
let selection=null, tool='select', view='2d', draft=null, hover=null, interaction=null;
const undoStack=[], redoStack=[];
const historyBudget=32*1024*1024;
// Keep immutable image strings once per distinct value across retained snapshots.
// Snapshot text contains ordinary project JSON minus the large raster payloads.
function historySnapshot(p) {
  const images=[];
  const floors=p.floors.map(f=>{
    if(!f.underlay || typeof f.underlay.image!=='string') return f;
    const image=f.underlay.image;
    let index=images.indexOf(image);
    if(index<0) {index=images.length;images.push(image);}
    return {...f,underlay:{...f.underlay,image:index}};
  });
  return {json:JSON.stringify({...p,floors}),images};
}
function restoreHistory(entry) {
  const p=JSON.parse(entry.json);
  for(const f of p.floors) if(f.underlay && typeof f.underlay.image==='number')
    f.underlay.image=entry.images[f.underlay.image];
  return p;
}
function historyRetainedBytes(stack) {
  const images=new Set();
  let bytes=0;
  for(const entry of stack) {
    bytes+=entry.json.length*2;
    for(const image of entry.images) images.add(image);
  }
  for(const image of images) bytes+=image.length*2;
  return bytes;
}
function pushHistory(stack,value) {
  // Retain the newest entry even if a single project exceeds the budget.
  stack.push(value);
  while(stack.length>1 && (stack.length>100 || historyRetainedBytes(stack)>historyBudget))
    stack.shift();
}
const planView={zoom:1,x:0,y:0};
const defaultCamera={zoom:1,yaw:-.65,pitch:.63,x:0,y:0};
const camera={...defaultCamera};
let frameId=0;
const getFloor=()=>project.floors.find(f=>f.id===project.active) || project.floors[0];
project.active=getFloor().id;
const visibleFloors=()=> $('showAllFloors').checked ? project.floors : [getFloor()];
function save() {return saveProjectSlot();}
function commit(change) {
  cancelElementDrag();
  pushHistory(undoStack,historySnapshot(project));
  redoStack.length=0;
  change();
  meshRevision++;
  save();
  refresh();
}
function history(from,to) {
  if (!from.length) return;
  cancelElementDrag();
  const previous=restoreHistory(from[from.length-1]);
  pushHistory(to,historySnapshot(project));
  from.pop();
  project=previous;
  meshRevision++;
  selection=null;
  cancelDraft();
  save();
  refresh();
}
let toastTimer;
function toast(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}
function elementsOn(f) {
  return {installation:installationOn(f),stair:stairsOn(f),dimension:f.dimensions,chimney:chimneysOn(f),room:roomLabelsOn(f),outdoor:outdoorOn(f),beam:beamsOn(f),ceilingGrid:ceilingGridsOn(f)};
}
function selected(hit=selection) {
  if (!hit) return null;
  const f=getFloor();
  if(hit.type==='fence' || isGate(hit.type)) {
    const fence=fencesOn(f).find(item=>item.id===(hit.fenceId??hit.id));
    const entity=hit.type==='fence'?fence:fence?.gates.find(gate=>gate.id===hit.id);
    return entity?{entity,fence,f}:null;
  }
  const list=elementsOn(f)[hit.type];
  if (list) {
    const entity=list.find(d=>d.id===hit.id);
    return entity ? {entity,f} : null;
  }
  const w=f.walls.find(w=>w.id===(hit.wallId || hit.id));
  if (!w) return null;
  if (hit.type==='wall') return {entity:w,w,f};
  const entity=w.openings.find(o=>o.id===hit.id);
  return entity ? {entity,w,f} : null;
}
function refresh() {
  $('projectName').textContent=project.name;
  $('projectName').insertAdjacentHTML('beforeend',icon('edit'));
  $('undo').disabled=!undoStack.length;
  $('redo').disabled=!redoStack.length;
  renderFloors();
  renderProperties();
  refreshControls();
}
function renderFloors() {
  const list=$('floorList');
  list.replaceChildren();
  for (const f of [...project.floors].sort((a,b)=>b.z-a.z)) {
    const row=document.createElement('div');
    row.className='floor-row'+(f.id===project.active?' active':'');
    const choose=document.createElement('button');
    choose.type='button';
    choose.className='floor-choice';
    choose.setAttribute('aria-pressed',String(f.id===project.active));
    choose.innerHTML=icon('layers')+'<span><strong>'+escapeHtml(f.name)+'</strong><small>'+elevation(f.z)+'</small></span>';
    choose.onclick=()=>chooseFloor(f);
    const edit=document.createElement('button');
    edit.className='icon-button';
    edit.type='button';
    edit.title='Upravit podlaží';
    edit.setAttribute('aria-label','Upravit podlaží '+f.name);
    edit.innerHTML=icon('edit');
    edit.onclick=()=>floorDialog(f);
    row.append(choose,edit);
    list.append(row);
  }
}
function chooseFloor(f) {
  const allFloors=$('showAllFloors');
  const leaveOverview=allFloors.checked;
  allFloors.checked=false;
  if (f.id===project.active) {
    if (selection) {
      selection=null;
      cancelDraft();
      renderProperties();
      requestDraw();
    }
    if (leaveOverview && view==='3d') refreshControls();
    return;
  }
  project.active=f.id;
  selection=null;
  cancelDraft();
  resetPlan();
  save();
  refresh();
}
function numberField(name,label,value,min,max,wide=false,step=.01,{optional=false}={}) {
  return '<label class="field'+(wide?' wide':'')+'">'+label+'<input '+(optional?'':value==null?'placeholder="Dle podlaží"':'required')+
    ' type="number" step="'+step+'" name="'+name+'" value="'+(value==null?'':step==='any'?value:round(value,step))+'" min="'+min+'" max="'+max+'"></label>';
}
// Dimensions in forms use millimeters. Geometry and version 1 project files use meters.
function lengthField(name,label,value,min,max,wide=false,{optional=false}={}) {
  return numberField(name,label+' (mm)',value==null?null:toMillimeters(value),
    toMillimeters(min),toMillimeters(max),wide,'any',{optional});
}
function readLength(data,key) {
  const value=data.get(key);
  return value===null || value===''?null:fromMillimeters(value);
}
function textField(name,label,value) {
  return '<label class="field wide">'+label+'<input required maxlength="80" name="'+name+'" value="'+escapeHtml(value)+'"></label>';
}
function grid(fields) {return '<div class="field-grid">'+fields+'</div>';}
function fieldPoint(prefix,p) {
  const end=prefix==='a'?'začátku':'konce';
  return lengthField(prefix+'x','X '+end,p.x,-1000,1000)+lengthField(prefix+'y','Y '+end,p.y,-1000,1000);
}
const readPoint=(values,key)=>point(readLength(values,key+'x'),readLength(values,key+'y'));
function renderProperties() {
  refreshPropertyVisibility();
  const f=getFloor(), current=selected();
  if (!current) {
    const outlineNote=f.walls.length && !floorOutline(f).length
      ? '<p class="form-note">Pro zobrazení stropu ve 3D uzavři obvod podlaží navazujícími zdmi.</p>' : '';
    $('properties').innerHTML='<strong class="inspector-title">'+escapeHtml(f.name)+'</strong>'+
      floorLevelsMarkup(f)+outlineNote+'<div class="form-actions"><button id="editCurrentFloor" class="secondary">Upravit podlaží</button>'+
      '<button id="editCeiling" class="secondary">Skladba stropu</button><button id="showLevels" class="secondary">Výšky podlah</button>'+
      (f===orderedFloors(project.floors)[0]?'<button id="editBaseFloor" class="secondary">Skladba nejnižší podlahy</button>'+
        '<button id="editFoundation" class="secondary">Úrovně základů</button>':'')+'</div>';
    $('editCurrentFloor').onclick=()=>floorDialog(f);
    $('editCeiling').onclick=()=>ceilingDialog(f);
    $('showLevels').onclick=()=>levelsDialog(f);
    if($('editBaseFloor')) $('editBaseFloor').onclick=()=>ceilingDialog(f,true);
    if($('editFoundation')) $('editFoundation').onclick=foundationDialog;
    return;
  }
  const {entity,w}=current;
  const type=selection.type;
  if (type==='installation') {renderInstallationProperties(entity);return;}
  if (type==='chimney') {renderChimneyProperties(entity,f);return;}
  if (type==='room') {renderRoomProperties(entity);return;}
  if (current.fence) {renderFenceProperties(current);return;}
  if (type==='outdoor') {renderOutdoorProperties(entity);return;}
  if (type==='beam') {renderBeamProperties(entity,f);return;}
  if (type==='ceilingGrid') {renderCeilingGridProperties(entity,f);return;}
  const networkDimension=type==='dimension' && entity.system;
  const minimumLength=type==='stair'?.1:type==='dimension'?minimumDimensionLength:.05;
  let fields, note='';
  if (type==='wall' || type==='dimension' || type==='stair') {
    const length=distance(entity.a,entity.b);
    fields=fieldPoint('a',entity.a)+fieldPoint('b',entity.b);
    fields+=lengthField('length',type==='stair'?'Délka ramene':'Délka',length,minimumLength,2829,true);
    if (type==='wall') {
      fields+=wallMaterialField(entity)+lengthField('thickness','Tloušťka',entity.thickness,.03,5)+lengthField('wallHeight','Výška stěny',entity.height,.05,30);
      note='Čtvercové úchyty mění délku, kosočtverec na boku mění tloušťku. Prázdná výška převezme výšku podlaží.';
    } else if (type==='dimension') {
      fields+=lengthField('offset','Odsazení',entity.offset,-50,50);
      note=networkDimension
        ?'Kóta zaznamenává polohu při vložení. Po přesunu prvku můžeš upravit měřené body.'
        :'Záporné odsazení přesune kótu na druhou stranu.';
    } else {
      fields+=lengthField('width','Šířka',entity.width,.1,20)+numberField('rises','Počet výšek',entity.rises,2,200,false,1);
      note='Čtverce mění délku, kosočtverec šířku a kruhová šipka natočení kolem dolního konce. Při otáčení drž Shift pro kroky po 90° nebo Ctrl či ⌘ pro volný úhel.';
    }
  } else {
    const topLabel='Horní hrana od podlahy';
    fields=lengthField('width','Šířka',entity.width,.05,30,type==='door')+
      lengthField('height',type==='door'?topLabel:'Výška',entity.height,.05,30,type==='door');
    if (type==='window') fields=openingVariantFields(entity)+fields+
      lengthField('openingTop',topLabel,entity.sill+entity.height,.05,wallHeight(w,f),true);
    if(entity.pocket) {
      const {system,clearWidth,clearHeight}=entity.pocket;
      const {width,height,caseWidth,caseHeight}=doorDimensions('pocket',system,clearWidth,clearHeight);
      fields=levelList([['Systém',pocketSystems[system]],['Čistý průchod',mmSize(clearWidth,clearHeight)],
          ['Celkový rozměr pouzdra',mmSize(caseWidth,caseHeight)],
          ...(system!=='sdk'?[['Stavební otvor',mmSize(width,height)]]:[]),
          ...(isJapPocket(system)?[['Dokončená příčka',entity.pocket.wallThickness+' mm']]:[])]);
    }
    fields+=lengthField('offset','Střed od začátku zdi',entity.offset,0,3000,true);
    if(!entity.pocket) fields+=doorSwingField(entity);
    note=openingHasDoor(entity)
      ?'Krajní čtverce mění šířku. Středový úchyt mění tažením do stran šířku a tažením nahoru či dolů výšku. Kruhovou šipkou změníš směr otevírání po 90°.'
      :entity.pocket?'Přetažením posuneš celé pouzdro podél zdi. Rozměry změníš v nastavení dveří.':
        'Krajní čtverce mění šířku. Tažením úchytu se svislou šipkou změníš výšku.';
  }
  if(['wall','window','door'].includes(type)) fields+=phaseFields(entity);
  const title=type==='window'?windowVariants[windowVariant(entity)]:networkDimension?'Kóta sítě · '+installationSystems[entity.system].label:doorCategories[entity.doorCategory]??labels[type];
  $('properties').innerHTML='<strong class="inspector-title">'+title+'</strong><form id="propertyForm">'+grid(fields)+
    (type==='stair'?'<div id="stairMetrics"></div>':'')+(note?'<p class="form-note">'+note+'</p>':'')+
    '<p class="form-error" id="propertyError" role="alert"></p><div class="form-actions"><button class="primary">Použít</button><button id="deleteElement" type="button" class="danger">Smazat</button></div></form>'+
    (type==='door'?'<div class="form-actions"><button id="editDoorSetup" type="button" class="secondary">Nastavit stavební otvor</button></div>':'')+
    (type==='wall'?'<div class="form-actions"><button id="splitWall" type="button" class="secondary">Rozdělit stěnu</button>'+
      (entity.material==='drywall'?'<button id="editWallGrid" type="button" class="secondary">Rastr SDK příčky</button>':'')+'</div>':'');
  if (type==='door') $('editDoorSetup').onclick=()=>doorSetup(f,w,entity.offset,entity.doorCategory??'interior',entity);
  if (type==='wall') {
    $('splitWall').onclick=()=>wallSplitDialog(f,entity);
    if(entity.material==='drywall') $('editWallGrid').onclick=()=>wallGridDialog(entity,f);
  }
  if (type==='window') bindOpeningVariant($('propertyForm'));
  // Keep endpoint edits and the displayed length synchronized.
  if (type==='wall' || type==='dimension' || type==='stair') {
    const form=$('propertyForm');
    for (const key of ['ax','ay','bx','by']) form.elements[key].addEventListener('input',()=>{
      const values=new FormData(form);
      form.elements.namedItem('length').value=toMillimeters(distance(readPoint(values,'a'),readPoint(values,'b')));
    });
    form.elements.namedItem('length').addEventListener('change',()=>{
      const values=new FormData(form);
      const a=readPoint(values,'a'),b=readPoint(values,'b'),old=distance(a,b),len=readLength(values,'length');
      if (len<minimumLength) return;
      form.elements.bx.value=toMillimeters(a.x+(old ? (b.x-a.x)/old : 1)*len);
      form.elements.by.value=toMillimeters(a.y+(old ? (b.y-a.y)/old : 0)*len);
      if(type==='stair') showStairMetrics();
    });
  }
  let showStairMetrics;
  if (type==='stair') {
    const form=$('propertyForm');
    showStairMetrics=()=>{
      const data=new FormData(form), rises=Number(data.get('rises')), length=readLength(data,'length');
      const metrics=stairMetrics(entity,f);
      const lines=[['Cílové podlaží',escapeHtml(metrics.upstairs.name)],['Převýšení',lengthText(metrics.rise)]];
      if (Number.isInteger(rises) && finite(rises,2,200) && finite(length,.1,2829)) {
        const {riser,tread,angle}=stairMetrics({...entity,rises},f,length);
        lines.push(['Výška stupně',round(riser*1000,1)+' mm'],['Nášlap',round(tread*1000,1)+' mm'],
          ['Sklon',digits.format(angle)+'°']);
      }
      $('stairMetrics').innerHTML=levelList(lines);
    };
    form.addEventListener('input',showStairMetrics);
    showStairMetrics();
  }
  $('propertyForm').onsubmit=e=>{
    e.preventDefault();
    const values=new FormData(e.currentTarget);
    const size=key=>readLength(values,key);
    let changes, error='';
    if (type==='wall' || type==='dimension' || type==='stair') {
      changes={a:readPoint(values,'a'),b:readPoint(values,'b')};
      if (!validPoint(changes.a) || !validPoint(changes.b) || distance(changes.a,changes.b)<minimumLength-.00001) error='Minimální délka je '+lengthText(minimumLength)+'.';
      if (type==='wall') {
        changes.material=values.get('material');
        changes.thickness=size('thickness');
        changes.height=size('wallHeight');
        for(const o of w.openings) error ||= openingProblem(o,{...w,...changes},f);
      } else if (type==='stair') {
        changes.width=size('width');
        changes.rises=Number(values.get('rises'));
      } else changes.offset=size('offset');
    } else {
      changes={offset:size('offset'),width:entity.pocket?entity.width:size('width'),
        height:entity.pocket?entity.height:size('height'),sill:0};
      if(type==='window') {
        const variant=values.get('variant');
        Object.assign(changes,{variant,sill:isBalcony(variant)?0:size('sill'),doorWidth:isAssembly(variant)?size('doorWidth'):null,
          windowSill:isAssembly(variant)?size('windowSill'):null});
      }
      changes.swing=openingHasDoor({...entity,...changes})?values.get('swing'):undefined;
      error=openingProblem({...entity,...changes},w,f);
    }
    if (error) {$('propertyError').textContent=error;return;}
    if(values.has('phase')) changes.phase=values.get('phase');
    commit(()=>{Object.assign(entity,changes);if(!phaseVisible(entity)) selection=null;});
  };
  $('deleteElement').onclick=deleteSelection;
  if(type==='window' || type==='door') renderLintelControls(entity,w,f);
}
function deleteSelection() {
  const current=selected();
  if (!current) return;
  const {entity,w,f,fence}=current;
  const list=fence?(entity===fence?f.fences:fence.gates):
    selection.type==='wall'?f.walls:elementsOn(f)[selection.type]??w.openings;
  commit(()=>{
    list.splice(list.indexOf(entity),1);
    if(entity===fence) for(const device of fenceDevicesOn(f,fence)) delete device.fenceId;
    if(selection.type==='installation') removeInstallationReferences(new Set([entity.id]));
    selection=null;
  });
}
let dialogHandler;
function openDialog(title,fields,button,onSubmit,extra='') {
  $('dialogTitle').textContent=title;
  $('dialogFields').innerHTML=fields+extra;
  $('dialogSubmit').textContent=button;
  $('dialogError').textContent='';
  dialogHandler=onSubmit;
  $('dialog').showModal();
}
function levelList(rows) {
  return '<dl class="level-list">'+rows.map(([label,value])=>'<dt>'+label+'</dt><dd>'+value+'</dd>').join('')+'</dl>';
}
function floorLevelsMarkup(f) {
  const above=nextFloor(f);
  const rows=[['Hotová podlaha',elevation(f.z)],['Světlá výška',lengthText(f.height)],
    ['Spodní líc stropu',elevation(ceilingLevel(f))],['Tloušťka skladby',Math.round(ceilingThickness(f)*1000)+' mm'],
    ['Horní líc skladby',elevation(assemblyTop(f))]];
  if (above) rows.push(['Podlaha o patro výš',elevation(above.z)]);
  return levelList(rows);
}
function foundationDialog() {
  const {bottom,top}=project.foundation??{};
  openDialog('Úrovně základů',
    '<p class="form-note">Zadej výškové úrovně vůči stejné nule jako podlaží. V řezu se zobrazí kóta, poloha základových pásů se nezakresluje.</p>'+
    grid(lengthField('bottom','Spodní hrana',bottom,-500,500)+
      lengthField('top','Horní hrana',top,-500,500)),
    'Uložit',data=>{
      const low=data.get('bottom'),high=data.get('top');
      if(!low && !high) {if(project.foundation) commit(()=>delete project.foundation);return;}
      if(!low || !high || Number(high)<=Number(low)) return 'Zadej obě úrovně. Horní hrana musí být výš než spodní.';
      commit(()=>project.foundation={bottom:fromMillimeters(low),top:fromMillimeters(high)});
    });
}
function ceilingDialog(f,base=false) {
  const title=base?'Skladba nejnižší podlahy':'Skladba stropu';
  const instruction=base?'Zadej vrstvy zdola nahoru až po povrch hotové podlahy.':
    'Zadej vrstvy zdola nahoru od spodního líce stropu až po povrch podlahy nad ním.';
  openDialog(title+' · '+f.name,
    '<p class="form-note">'+instruction+'</p>'+
    '<div id="ceilingRows" class="ceiling-rows"></div><div class="form-actions"><button id="addLayer" class="secondary" type="button">Přidat vrstvu</button></div>'+
    '<div id="ceilingTotal" aria-live="polite"></div>','Uložit',()=>{
      const ceiling=[...$('ceilingRows').children].map(row=>({
        name:row.querySelector('input[type=text]').value.trim(),mm:Number(row.querySelector('input[type=number]').value)
      }));
      if (ceiling.some(layer=>!validName(layer.name))) return 'Zadej název každé vrstvy.';
      commit(()=>{f[base?'floorBase':'ceiling']=ceiling;});
    });
  const rows=$('ceilingRows'),add=$('addLayer');
  const update=()=>{
    const mm=[...rows.querySelectorAll('input[type=number]')].reduce((sum,input)=>sum+(input.valueAsNumber||0),0);
    $('ceilingTotal').innerHTML=levelList([['Tloušťka skladby',mm+' mm'],
      base?['Spodní líc skladby',elevation(f.z-mm/1000)]:['Horní líc skladby',elevation(ceilingLevel(f)+mm/1000)]]);
    add.disabled=rows.children.length>=16;
  };
  const addRow=(name='',mm=10)=>{
    const row=document.createElement('div');
    row.className='ceiling-row';
    row.innerHTML='<label class="field">Vrstva<input type="text" required maxlength="80" value="'+escapeHtml(name)+'"></label>'+
      numberField('layerThickness','Tloušťka (mm)',mm,1,2000,false,1)+
      '<button type="button" class="danger" aria-label="Odebrat vrstvu" title="Odebrat vrstvu">×</button>';
    row.lastElementChild.onclick=()=>{row.remove();update();};
    rows.append(row);
    update();
    return row.querySelector('input');
  };
  rows.addEventListener('input',update);
  add.onclick=()=>addRow().focus();
  for (const layer of (base?baseFloorLayers(f):ceilingLayers(f))) addRow(layer.name,layer.mm);
  update();
}
function calculatedLevels(anchor) {
  const floors=orderedFloors(project.floors), start=floors.indexOf(anchor);
  const levels=new Map([[anchor.id,anchor.z]]);
  for(let i=start+1;i<floors.length;i++) {
    const lower=floors[i-1];
    levels.set(floors[i].id,round(levels.get(lower.id)+lower.height+ceilingThickness(lower),.001));
  }
  for(let i=start-1;i>=0;i--) {
    const f=floors[i];
    levels.set(f.id,round(levels.get(floors[i+1].id)-f.height-ceilingThickness(f),.001));
  }
  return levels;
}
function stairLevelsValid(levels) {
  return project.floors.every(f=>stairsOn(f).every(s=>levels.get(s.toFloorId)>levels.get(f.id)));
}
function routeLevelsValid(levels) {
  return projectRouteLinks(project.floors).every(({floor,target})=>levels.get(target.floor.id)>levels.get(floor.id));
}
function levelsDialog(anchor) {
  const levels=calculatedLevels(anchor);
  const rows=orderedFloors(project.floors).map(f=>'<tr><th scope="row">'+escapeHtml(f.name)+'</th><td>'+elevation(f.z)+
    '</td><td>'+lengthText(f.height)+'</td><td>'+lengthText(ceilingThickness(f))+'</td><td>'+
    elevation(levels.get(f.id))+'</td></tr>').join('');
  openDialog('Výšky hotových podlah','<p class="form-note">Výchozí úroveň zůstane '+escapeHtml(anchor.name)+
    ' ('+elevation(anchor.z)+'). Rozdíl sousedních úrovní je světlá výška spodního podlaží plus jeho skladba stropu.</p>'+
    '<div class="table-scroll"><table class="levels-table"><thead><tr><th>Podlaží</th><th>Aktuální</th><th>Světlá výška</th>'+
    '<th>Skladba nad</th><th>Vypočtená</th></tr></thead><tbody>'+rows+'</tbody></table></div>','Použít vypočtené úrovně',()=>{
      if ([...levels.values()].some(z=>!finite(z,-500,500))) return 'Vypočtená úroveň musí být v rozsahu −500 000 až +500 000 mm.';
      if (!stairLevelsValid(levels)) return 'Přepočet by umístil cílové podlaží některého schodiště příliš nízko.';
      if (!routeLevelsValid(levels)) return 'Přepočet by změnil pořadí podlaží propojených trasou sítě.';
      if (project.floors.some(f=>f.z!==levels.get(f.id))) commit(()=>{
        for (const f of project.floors) f.z=levels.get(f.id);
      });
    });
}
function floorDialog(f) {
  if (!f && project.floors.length>=50) {toast("Projekt už má 50 podlaží.");return;}
  const top=project.floors.reduce((highest,item)=>item.z>highest.z?item:highest,getFloor());
  openDialog(f?'Upravit podlaží':'Přidat podlaží',grid(textField('name','Název',f?.name??'')+
    lengthField('z','Úroveň hotové podlahy',f?.z??clamp(assemblyTop(top),-500,500),-500,500)+
    lengthField('height','Světlá výška',f?.height??2.7,.2,30)),
  'Uložit',data=>{
    const name=data.get('name').trim(),z=readLength(data,'z'),height=readLength(data,'height');
    if (!name) return 'Zadej název podlaží.';
    if (f?.walls.some(w=>w.openings.some(o=>o.sill+o.height>wallHeight(w,{height})+.00001))) return 'Některý otvor je vyšší než zadaná výška stěny.';
    if(f) {
      const levels=new Map(project.floors.map(item=>[item.id,item===f?z:item.z]));
      if(!stairLevelsValid(levels)) return 'Cílové podlaží schodiště musí zůstat výše než jeho začátek.';
      if(!routeLevelsValid(levels)) return 'Změna by obrátila pořadí podlaží propojených trasou sítě.';
    }
    commit(()=>{
      if (f) Object.assign(f,{name,z,height});
      else {const newFloor=floor(name,z,height);project.floors.push(newFloor);project.active=newFloor.id;selection=null;cancelDraft();resetPlan();}
    });
  },f && project.floors.length>1?'<div class="form-actions"><button type="button" id="removeFloor" class="danger">Smazat podlaží</button></div>':'');
  if ($('removeFloor')) $('removeFloor').onclick=()=>{
    $('dialog').close();
    openDialog('Smazat podlaží?', '<p class="form-note">Odstraní se podlaží '+escapeHtml(f.name)+' včetně prvků a všech schodišť, která do něj vedou.</p>', 'Smazat',()=>{
      commit(()=>{
        project.floors=project.floors.filter(item=>item!==f);
        removeInstallationReferences(new Set(installationOn(f).map(e=>e.id)));
        for (const item of project.floors) if (item.stairs) item.stairs=item.stairs.filter(s=>s.toFloorId!==f.id);
        if (project.active===f.id) {project.active=getFloor().id;selection=null;cancelDraft();resetPlan();}
      });
    });
  };
}
$('dialogForm').onsubmit=e=>{
  e.preventDefault();
  const error=dialogHandler(new FormData(e.currentTarget));
  if(error) $('dialogError').textContent=error;
  else $('dialog').close();
};
for(const id of ['closeDialog','cancelDialog']) $(id).onclick=()=>$('dialog').close();
$('addFloor').onclick=$('addFloorText').onclick=()=>floorDialog(null);
$('projectName').onclick=()=>openDialog('Přejmenovat projekt',grid(textField('name','Název projektu',project.name)),'Uložit',data=>{
  const name=data.get('name').trim();
  if (!name) return 'Zadej název projektu.';
  commit(()=>project.name=name);
});
function setMenu(open) {
  $('fileMenu').hidden=!open;
  $('projectMenu').setAttribute('aria-expanded',String(open));
}
$('projectMenu').onclick=() => setMenu($('fileMenu').hidden);
document.addEventListener('click', e=>{if(!e.target.closest('.top-actions')) setMenu(false);});
function replaceProject(next) {
  commit(()=>{
    project=next;
    project.active=getFloor().id;
    selection=null;
    cancelDraft();
    resetPlan();
    resetModel();
  });
}
$('newProject').onclick=()=>{
  setMenu(false);
  openDialog('Nový prázdný návrh',grid(textField('name','Název projektu','Nový dům'))+
    '<p class="form-note">'+(projectDb?'Nový návrh se zobrazí v seznamu Projektů a variant.':'IndexedDB není dostupná. Nový návrh se uloží samostatně do záložního úložiště, pokud je dostatek místa. Doporučujeme také JSON zálohu.')+'</p>','Vytvořit',data=>{
      const name=data.get('name').trim();
      if (!name) return 'Zadej název projektu.';
      const ground=floor('Přízemí',0,2.8);
      const error=openSavedProject({version:1,name,floors:[ground],active:ground.id});
      if(error) return error;
      setView('2d');
    });
};
$('exportProject').onclick=()=>{
  setMenu(false);
  downloadFile(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}),projectFilename(project.name)+'.json');
};
function projectFilename(name) {
  return name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-') || 'skica-domu';
}
function downloadFile(blob,name) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
}
$('importProject').onclick=()=>{setMenu(false);$('fileInput').click();};
$('fileInput').onchange=async e=>{
  const input=e.currentTarget, file=input.files[0];
  input.value='';
  if(!file) return;
  try{
    if (file.size>80_000_000) throw new Error();
    const data=JSON.parse(await file.text());
    if (!validProject(data)) throw new Error();
    openDialog('Načíst projekt?', '<p class="form-note">Soubor '+escapeHtml(file.name)+(projectDb?' se otevře jako další projekt.':' se otevře jako samostatný záložní projekt, pokud je dostatek místa. Doporučujeme také stáhnout JSON zálohu aktuálního návrhu.')+'</p>','Načíst',()=>openSavedProject(data),projectDb?'':'<button type="button" class="secondary" onclick="downloadFile(new Blob([JSON.stringify(project,null,2)],{type:\'application/json\'}),projectFilename(project.name)+\'.json\')">Zálohovat aktuální projekt</button>');
  } catch {toast('Soubor se nepodařilo načíst. Vyber platný projekt ve formátu JSON.');}
};
$('undo').onclick=()=>history(undoStack,redoStack);
$('redo').onclick=()=>history(redoStack,undoStack);

const viewport=$('viewport');
const plan=$('plan'), model=$('model'), modelAnnotations=$('modelAnnotations');
const modelAnnotationContext=modelAnnotations.getContext('2d');
let ctx=plan.getContext('2d');
const toolHints={
  select:'Kliknutím vyber prvek v půdorysu, přetažením ho posuneš.',
  wall:'Klikni na začátek a konec zdi. Shift zapne volný úhel.',
  fence:'Klikni na začátek a konec úseku plotu. Shift zapne volný úhel.',
  gate:'Klikni na úsek plotu, kam chceš umístit bránu.',
  lawn:'Klikni na první roh trávníku.',
  driveway:'Klikni na začátek osy cesty.',
  sidewalk:'Klikni na začátek osy chodníku.',
  wicket:'Klikni na úsek plotu, kam chceš umístit branku.',
  window:'Klikni do zdi a umísti okno.',
  door:'Klikni do zdi a umísti dveře.',
  stair:'Klikni na spodní začátek schodiště.',
  chimney:'Klikni na první roh komína.',
  beam:'Klikni na začátek osy trámu. Shift umožní šikmý směr.',
  wallGrid:'Klikni na sádrokartonovou stěnu pro návrh rastru příčky.',
  ceilingTools:'Vyber nástroj pro stropy a podhledy v panelu Vlastnosti.',
  ceilingGrid:'Klikni dovnitř místnosti pro návrh křížového roštu SDK podhledu.',
  beamRoom:'Klikni dovnitř uzavřené místnosti pro zadání směru a rozteče trámů.',
  lintel:'Klikni na existující okno nebo dveře, nad které chceš přidat překlad.',
  room:'Klikni do místnosti na místo, kde má být její název.',
  outdoorTools:'Vyber nástroj pro exteriér v panelu Vlastnosti.',
  roomHeat:'Klikni dovnitř uzavřené místnosti.',
  heatExclusion:'Klikni na první roh výluky.',
  calibrateUnderlay:'Klikni na první bod známé vzdálenosti na podkladu.',
  moveUnderlay:'Klikni na výchozí bod podkladu.',
  dimension:'Klikni na první bod kóty. U hran a rohů se bod přichytí. Shift vypne přichycení, pravý klik ukončí kótování.'
};
function cancelDraft() {
  cancelElementDrag();
  if(tool==='split') tool='select';
  draft=null;
  hover=null;
}
let workspaceMode='building';
const workspaceModes={modeBuilding:'building',modeNetworks:'networks',modeOverview:'overview'};
const drawingLayersKey='housearchitekt-drawing-layers-v1';
function readDrawingLayers() {
  try {
    const saved=JSON.parse(localStorage.getItem(drawingLayersKey));
    if(saved && typeof saved==='object' && !Array.isArray(saved)) return saved;
  } catch {}
  return {};
}
const drawingLayers=readDrawingLayers();
const dimensionsVisible=()=>completeDrawingPrint || $('showDimensions').checked;
const planLabelKey=category=>'labels.'+category;
const planLabelsVisible=category=>completeDrawingPrint || drawingLayers[planLabelKey(category)]!==false;
const exteriorVisible=()=>completeDrawingPrint || $('showExterior').checked;
const exteriorTool=name=>name==='fence' || isGate(name) || isOutdoorTool(name);
const ceilingGridsVisible=()=>$('showCeilingGrid').checked && (printProfession===null || printProfession==='building');
for(const input of $('planLabels').querySelectorAll('[data-plan-label]')) {
  const category=input.dataset.planLabel,key=planLabelKey(category);
  const oldNetworkCategory=['routes','devices','heatingAreas'].includes(category);
  drawingLayers[key]??=!oldNetworkCategory || drawingLayers.networkLabels!==false;
  input.checked=planLabelsVisible(category);
  input.onchange=()=>{
    changeDrawingLayer(key,input);
    $('hint').textContent=controlHint();
  };
}
const dimensionSystem=()=>workspaceMode==='networks'?activeNetworkSystem:null;
const visibleDimensions=f=>dimensionsVisible()?f.dimensions.filter(d=>printProfession===null
  ?!d.system || networkVisible(d.system):['building','floorPlan','structure'].includes(printProfession)?!d.system:d.system && networkVisible(d.system)):[];
$('showDimensions').checked=drawingLayers.dimensions!==false;
$('showBeams').checked=(drawingLayers.beams??drawingLayers.structure)!==false;
$('showLintels').checked=(drawingLayers.lintels??drawingLayers.structure)!==false;
drawingLayers.ceilingGrid??=drawingLayers.structure!==false;
$('showCeilingGrid').checked=drawingLayers.ceilingGrid!==false;
$('showExterior').checked=drawingLayers.exterior!==false;

function setDrawingLayer(key,input,visible) {
  if(input.checked===visible && drawingLayers[key]===visible) return;
  // Keep the current drawing anchored while layers are toggled.
  if(view==='2d') freezePlan();
  input.checked=visible;
  drawingLayers[key]=visible;
  try {localStorage.setItem(drawingLayersKey,JSON.stringify(drawingLayers));} catch {}
  requestDraw();
}
function changeDrawingLayer(key,input) {
  const visible=input.checked;
  // The browser already changed the checkbox before firing change.
  // Restore its prior value while capturing the view bounds.
  input.checked=!visible;
  setDrawingLayer(key,input,visible);
  if(visible) return;
  const type=selection?.type;
  const hideSelection=key==='exterior' && (type==='outdoor' || type==='fence' || isGate(type)) ||
    key==='beams' && type==='beam' || key==='ceilingGrid' && type==='ceilingGrid' ||
    (type==='installation'?selected()?.entity.system===key:type==='dimension' && (key==='dimensions' || key===selected()?.entity.system));
  const hideDraft=key==='exterior' && exteriorTool(tool) ||
    key==='beams' && (tool==='beam' || tool==='beamRoom') || key==='lintels' && tool==='lintel' ||
    key==='ceilingGrid' && tool==='ceilingGrid' ||
    (tool==='installation'?currentInstallationType().system===key:tool==='dimension' && (key==='dimensions' || key===dimensionSystem()));
  if(hideDraft) {
    tool='select';
    cancelDraft();
    refreshControls();
  }
  if(hideSelection) {
    cancelElementDrag();
    selection=null;
    renderProperties();
  }
}
for(const [id,mode] of Object.entries(workspaceModes)) $(id).onclick=()=>{
  workspaceMode=mode;
  selection=null;
  tool='select';
  cancelDraft();
  renderProperties();
  refreshControls();
  $(id).closest('.left').scrollTop=0;
};
const toolbarDropdowns=[$('installationVisibility'),$('routeLegendDropdown'),$('planLabels')];
const buildingToolOptions=$('buildingToolOptions');
const buildingToolGroups=Array.from(buildingToolOptions.querySelectorAll('[data-tools-for]'));
const toolButtons=document.querySelectorAll('#tools [data-tool], #buildingToolOptions [data-tool]');
const isToolGroup=name=>name==='ceilingTools' || name==='outdoorTools';
const planCursor=()=>tool==='select' || isToolGroup(tool)?'default':'crosshair';
let openingTool='window';
$('routeLegendDropdown').ontoggle=event=>{if(event.currentTarget.open) renderRouteLegend();};
$('showDimensions').onchange=event=>changeDrawingLayer('dimensions',event.currentTarget);
$('showBeams').onchange=event=>changeDrawingLayer('beams',event.currentTarget);
$('showLintels').onchange=event=>changeDrawingLayer('lintels',event.currentTarget);
$('showCeilingGrid').onchange=event=>changeDrawingLayer('ceilingGrid',event.currentTarget);
$('showExterior').onchange=event=>changeDrawingLayer('exterior',event.currentTarget);
document.addEventListener('click',event=>{
  for(const menu of toolbarDropdowns) if(menu.open && !menu.contains(event.target)) menu.open=false;
});
function setTool(name) {
  if(view!=='2d') setView('2d');
  if(name==='window' || name==='door') openingTool=name;
  tool=name;
  cancelDraft();
  if (name==='installation') {
    workspaceMode='networks';
    revealInstallationLayer(currentInstallationType().system);
  } else if (name==='dimension') {
    if(dimensionSystem()) revealInstallationLayer(dimensionSystem());
    else workspaceMode='building';
    if(!dimensionsVisible()) setDrawingLayer('dimensions',$('showDimensions'),true);
  } else if (name==='roomHeat' || name==='heatExclusion') {
    workspaceMode='networks';
    setInstallationSystem('underfloor');
    revealInstallationLayer('underfloor');
  } else if (name!=='select') {
    workspaceMode='building';
  }
  if((name==='beam' || name==='beamRoom') && !beamsVisible()) setDrawingLayer('beams',$('showBeams'),true);
  if(name==='lintel' && !lintelsVisible()) setDrawingLayer('lintels',$('showLintels'),true);
  if(exteriorTool(name) && !exteriorVisible()) setDrawingLayer('exterior',$('showExterior'),true);
  if(name==='ceilingGrid' && !ceilingGridsVisible()) setDrawingLayer('ceilingGrid',$('showCeilingGrid'),true);
  if (name!=='select' && name!=='heatExclusion') {selection=null;renderProperties();}
  refreshControls();
}
function setView(next) {
  view=next;
  cancelDraft();
  $('coordinates').textContent='';
  refreshControls();
}
$('view2d').onclick=()=>setView('2d');
$('view3d').onclick=()=>setView('3d');
$('showAllFloors').onchange=()=>{resetModel();refreshControls();};
$('showCeilings').onchange=$('showHiddenNetworks').onchange=requestDraw;
for(const b of toolButtons) b.onclick=()=>setTool(b.dataset.tool);
$('ceilingAssemblyTool').onclick=()=>ceilingDialog(getFloor());

function controlHint() {
  if (view==='3d') return 'Levým tlačítkem otáčej, pravým posouvej a kolečkem přibližuj.';
  if (tool==='installation') return installationHint();
  if(draft && tool==='calibrateUnderlay') return 'Klikni na druhý bod známé vzdálenosti.';
  if(draft && tool==='moveUnderlay') return 'Klikni na nové místo výchozího bodu.';
  if(draft && tool==='heatExclusion') return 'Klikni na protilehlý roh výluky.';
  if (tool==='split') return 'Klikni do vybrané stěny v místě rozdělení. Esc akci zruší.';
  if (tool==='chimney' && draft) return 'Klikni na protilehlý roh komína.';
  if (tool==='wall' && draft) return 'Klikni na konec zdi. Esc zruší kreslení.';
  if (tool==='beam' && draft) return 'Klikni na konec osy trámu a zadej jeho průřez.';
  if (tool==='fence' && draft) return 'Klikni na konec úseku plotu.';
  if(draft?.outdoorPoints) return tool==='lawn'?
    'Přidej další roh. Trávník uzavřeš kliknutím na první roh, pravým kliknutím nebo klávesou Enter.':
    'Přidej další bod osy. Trasu dokončíš pravým kliknutím nebo klávesou Enter.';
  if (tool==='stair' && draft) return 'Klikni na horní konec schodiště. Cíl je nejbližší vyšší podlaží.';
  if (tool==='dimension' && draft?.b) return 'Kliknutím urči odsazení kóty. Pravý klik ukončí kótování.';
  if (tool==='dimension' && draft) return 'Klikni na druhý bod, u tloušťky stěny na protější líc. Shift vypne přichycení, pravý klik ukončí kótování.';
  if (tool==='dimension' && dimensionSystem()) return 'Klikni na první bod kóty. Bod se přichytí ke značce, trase nebo stavebnímu prvku v blízkosti. Shift vypne přichycení, pravý klik ukončí kótování.';
  if(tool==='select' && workspaceMode==='networks' && planLabelsVisible('routes')) return 'Přetažením kódu trasy posuneš její značku. Kliknutím vybereš prvek.';
  return toolHints[tool];
}
function refreshBuildingToolOptions(modelMode) {
  const group=!modelMode && workspaceMode==='building'
    ? buildingToolGroups.find(section=>section.dataset.toolsFor.split(' ').includes(tool))
    : null;
  for(const section of buildingToolGroups) section.hidden=section!==group;
  buildingToolOptions.hidden=!group;
  $('wallMaterialOption').hidden=tool!=='wall';
  $('doorCategoryOption').hidden=tool!=='door';
  $('openingToolTitle').textContent=openingTool==='door'?'Dveře':'Okno';
  if(group===$('openingToolOptions')) return openingTool;
  return group?.dataset.primaryTool??tool;
}
function refreshPropertyVisibility() {
  $('properties').hidden=!selection && (!$('buildingToolOptions').hidden || !$('installationTools').hidden);
}
function refreshControls() {
  const modelMode=view==='3d';
  for(const [id,mode] of Object.entries(workspaceModes)) {
    $(id).classList.toggle('active',workspaceMode===mode);
    $(id).setAttribute('aria-pressed',String(workspaceMode===mode));
  }
  for(const [id,active] of [['view2d',!modelMode],['view3d',modelMode]]) {
    $(id).classList.toggle('active',active);
    $(id).setAttribute('aria-pressed',String(active));
  }
  plan.hidden=modelMode;
  model.hidden=modelAnnotations.hidden=!modelMode;
  $('scale').hidden=modelMode;
  $('modelOptions').hidden=!modelMode;
  $('modelSectionOptions').hidden=!modelMode;
  const routeLegend=$('routeLegendDropdown');
  routeLegend.hidden=modelMode;
  if(modelMode) routeLegend.open=false;
  else if(routeLegend.open) renderRouteLegend();
  $('buildingTools').hidden=workspaceMode!=='building';
  $('networkTools').hidden=workspaceMode!=='networks';
  const primaryTool=refreshBuildingToolOptions(modelMode);
  $('overviewTools').hidden=workspaceMode!=='overview';
  $('roomNameTool').hidden=workspaceMode!=='building';
  $('dimensionTool').hidden=modelMode || workspaceMode==='overview';
  $('installationTools').hidden=modelMode || workspaceMode!=='networks';
  refreshPropertyVisibility();
  $('heatRoom').hidden=activeNetworkSystem!=='underfloor';
  $('finishRoute').hidden=modelMode || tool!=='installation' || (draft?.points?.length??0)<2;
  refreshInstallationPalette();
  for (const b of toolButtons) {
    const active=!modelMode && b.dataset.tool===(buildingToolOptions.contains(b)?tool:primaryTool);
    b.classList.toggle('active',active);
    b.setAttribute('aria-pressed',String(active));
  }
  plan.style.cursor=planCursor();
  model.style.cursor='grab';
  $('viewTitle').textContent=modelMode && $('showAllFloors').checked ? 'Všechna podlaží' : getFloor().name;
  $('viewElevation').textContent=modelMode && $('showAllFloors').checked ? '' : elevation(getFloor().z);
  $('hint').textContent=controlHint();
  $('help').innerHTML=modelMode
    ? '<dt>Levé tlačítko</dt><dd>Otočení modelu</dd><dt>Pravé tlačítko</dt><dd>Posun pohledu</dd><dt>Kolečko</dt><dd>Přiblížení</dd><dt>0</dt><dd>Výchozí pohled</dd><dt>Kóty</dt><dd>Na úrovni podlaží</dd>'
    : '<dt>Tažení ve výběru</dt><dd>Posun prvku</dd><dt>Kolečko</dt><dd>Přiblížení</dd><dt>Pravé tlačítko</dt><dd>Bod na trase / tažením posun výkresu</dd><dt>Esc</dt><dd>Zrušit akci</dd><dt>Del</dt><dd>Smazat výběr</dd>';
  requestDraw();
}
function requestDraw() {
  if (frameId) return;
  frameId=requestAnimationFrame(()=>{
    frameId=0;
    if(view==='2d') drawPlan(); else drawModel();
    $('zoomValue').textContent=Math.round((view==='2d'?planView.zoom:camera.zoom)*100)+' %';
  });
}
function resetPlan() {planAnchor=null;Object.assign(planView,{zoom:1,x:0,y:0});}
function resetModel() {Object.assign(camera,defaultCamera);}
function fitView() {cancelElementDrag();if(view==='2d') resetPlan();else resetModel();requestDraw();}
$('fit').onclick=fitView;
$('zoomOut').onclick=()=>zoomBy(1/1.25);
$('zoomIn').onclick=()=>zoomBy(1.25);
function sizeCanvas(canvas,context) {
  const w=viewport.clientWidth,h=viewport.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==width || canvas.height!==height) {canvas.width=width;canvas.height=height;}
  context.setTransform(dpr,0,0,dpr,0,0);
  return {w,h};
}
function bounds2(f,{doorSwing=false}={}) {
  const points=[];
  for(const w of f.walls.filter(phaseVisible)) {
    const lw=w.thickness/2;
    for (const p of [w.a,w.b]) points.push(point(p.x-lw,p.y-lw),point(p.x+lw,p.y+lw));
    if(lintelsVisible() && planLabelsVisible('lintels')) for(const o of w.openings.filter(phaseVisible)) {
      const entries=lintelsOn(o).filter(phaseVisible);
      if(entries.length && !lintelLabelHidden(o)) {
        const {position}=lintelLabelPlacement(o,w,entries);
        if(position) points.push(position);
      }
    }
    if (doorSwing) {
      const u=unit(w.a,w.b),n=point(-u.y,u.x);
      for(const o of w.openings) for(const part of openingParts(o)) {
        if(!part.leaves || part.role==='window') continue;
        const reach=lw+(part.right-part.left)/part.leaves;
        for(const edge of [part.left,part.right]) points.push(offsetPoint(offsetPoint(w.a,u,edge),n,doorOpensRight(o)?reach:-reach));
      }
    }
  }
  if(beamsVisible()) for(const beam of beamsOn(f).filter(phaseVisible)) {
    for(const segment of beamLayout(beam,f).segments) points.push(...stairCorners({...segment,width:beam.width}));
  }
  for(const fence of visibleFences(f)) points.push(...fenceDrawingBounds(fence));
  for(const e of visibleOutdoor(f)) for(const part of outdoorParts(e)) points.push(...part);
  for(const d of visibleDimensions(f)) points.push(d.a,d.b,...dimensionEnds(d));
  for (const s of [...stairsOn(f),...incomingStairs(f)]) points.push(...stairCorners(s));
  for (const c of chimneysOn(f)) points.push(c.a,c.b);
  if(planLabelsVisible('rooms')) for(const label of roomLabelsOn(f)) points.push(label.p);
  for (const e of installationOn(f)) {
    if(!networkVisible(e.system) || !phaseVisible(e)) continue;
    points.push(...installationBounds(e,f));
    if(planLabelsVisible('routes') && e.labelPosition) points.push(e.labelPosition);
  }
  for(const {e,floor,end,target} of projectRouteLinks(project.floors)) {
    if(!networkVisible(e.system) || !phaseVisible(e) || !phaseVisible(target.e) || f.z<floor.z || f.z>target.floor.z) continue;
    points.push(e.points[endpointIndex(e,end)]);
    if(f===target.floor) points.push(target.e.points[endpointIndex(target.e,target.end)]);
  }
  if(f.underlay?.visible && printProfession===null) {
    const u=f.underlay,image=embeddedImage(u.image);
    points.push(u.origin);
    if(image.naturalWidth) points.push(point(u.origin.x+u.ratio*image.naturalWidth,u.origin.y+u.ratio*image.naturalHeight));
  }
  if (!points.length) return {minX:0,maxX:10,minY:0,maxY:6};
  return points.reduce((b,p)=>({
    minX:Math.min(b.minX,p.x),maxX:Math.max(b.maxX,p.x),
    minY:Math.min(b.minY,p.y),maxY:Math.max(b.maxY,p.y)
  }),{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity});
}
let planAnchor=null;
function planTransform() {
  return fittedPlanTransform(viewport.clientWidth,viewport.clientHeight,planAnchor??bounds2(getFloor()),planView);
}
function fittedPlanTransform(w,h,b,{x=0,y=0,zoom=1,maxScale=100,fixedScale=null}={}) {
  const base=Math.min(maxScale,Math.max(80,w-100)/Math.max(4,b.maxX-b.minX),Math.max(80,h-110)/Math.max(4,b.maxY-b.minY));
  const s=fixedScale??base*zoom;
  const ox=w/2+x-(b.minX+b.maxX)*s/2;
  const oy=h/2+y-(b.minY+b.maxY)*s/2;
  return {w,h,s,zoom,p:p=>point(ox+p.x*s,oy+p.y*s),inverse:p=>point((p.x-ox)/s,(p.y-oy)/s)};
}
function freezePlan() {planAnchor??=bounds2(getFloor());}
function zoomBy(factor,anchor) {
  cancelElementDrag();
  if (view==='3d') camera.zoom=clamp(camera.zoom*factor,.28,8);
  else {
    const previous=planView.zoom;
    planView.zoom=clamp(previous*factor,.18,12);
    if (anchor) {
      const ratio=planView.zoom/previous;
      const cx=anchor.x-viewport.clientWidth/2,cy=anchor.y-viewport.clientHeight/2;
      planView.x=cx+(planView.x-cx)*ratio;
      planView.y=cy+(planView.y-cy)*ratio;
    }
  }
  requestDraw();
}
for (const canvas of [plan,model]) canvas.addEventListener('wheel',e=>{
  e.preventDefault();
  zoomBy(Math.exp(clamp(-e.deltaY,-250,250)*.0015),eventPoint(e,canvas));
},{passive:false});
function unit(a,b) {
  const len=distance(a,b);
  return len ? point((b.x-a.x)/len,(b.y-a.y)/len) : point(1,0);
}
function offsetPoint(p,u,length) {return point(p.x+u.x*length,p.y+u.y*length);}
function incomingStairs(f) {
  return project.floors.flatMap(lower=>stairsOn(lower)).filter(s=>s.toFloorId===f.id);
}
function stairCorners(s) {
  const u=unit(s.a,s.b), n=point(-u.y,u.x), half=s.width/2;
  return [offsetPoint(s.a,n,-half),offsetPoint(s.b,n,-half),offsetPoint(s.b,n,half),offsetPoint(s.a,n,half)];
}
function stair2d(s,tx,{cutout=false,active=false,preview=false}={}) {
  const [a,b,c,d]=stairCorners(s).map(tx.p);
  const start=tx.p(s.a), end=tx.p(s.b), length=distance(start,end);
  if(length<1) return;
  ctx.save();
  ctx.strokeStyle=active?'#087059':'#427968';
  ctx.fillStyle=active?'#cce9dc':'#e3f0e9';
  ctx.lineWidth=active?2:1.1;
  if(cutout || preview) ctx.setLineDash([5,4]);
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  for(const p of [b,c,d]) ctx.lineTo(p.x,p.y);
  ctx.closePath();
  if(!cutout && !preview) ctx.fill();
  ctx.stroke();
  if(!cutout && !preview) {
    const u=unit(start,end);
    if (length/(s.rises-1)>=3) for(let i=1;i<s.rises-1;i++) {
      const step=length*i/(s.rises-1);
      line(offsetPoint(a,u,step),offsetPoint(d,u,step));
    }
    const arrowStart=offsetPoint(start,u,length*.12), arrowEnd=offsetPoint(start,u,length*.85);
    const n=point(-u.y,u.x), back=offsetPoint(arrowEnd,u,-7);
    ctx.strokeStyle='#095842';
    ctx.lineWidth=1.7;
    line(arrowStart,arrowEnd);
    line(offsetPoint(back,n,-4),arrowEnd);
    line(offsetPoint(back,n,4),arrowEnd);
  }
  ctx.restore();
}
function dimensionEnds(d) {
  const u=unit(d.a,d.b), n=point(-u.y,u.x);
  return [offsetPoint(d.a,n,d.offset),offsetPoint(d.b,n,d.offset)];
}
function line(a,b) {
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.stroke();
}
function measuredWallThickness(d,walls) {
  // A wall thickness spans opposite faces at the same station along the wall.
  const tolerance=.0015;
  return walls.find(w=>{
    const axis=unit(w.a,w.b),length=distance(w.a,w.b);
    const a=delta2(w.a,d.a),b=delta2(w.a,d.b);
    const alongA=a.x*axis.x+a.y*axis.y,alongB=b.x*axis.x+b.y*axis.y;
    if(Math.abs(alongA-alongB)>tolerance || Math.min(alongA,alongB)<-tolerance ||
      Math.max(alongA,alongB)>length+tolerance) return false;
    const acrossA=axis.x*a.y-axis.y*a.x,acrossB=axis.x*b.y-axis.y*b.x,half=w.thickness/2;
    return Math.abs(Math.min(acrossA,acrossB)+half)<=tolerance && Math.abs(Math.max(acrossA,acrossB)-half)<=tolerance;
  });
}
function dimension2d(d,tx,active=false,preview=false,walls=[]) {
  const [a,b]=dimensionEnds(d).map(tx.p);
  if (distance(a,b)<.01) return;
  const u=unit(a,b), n=point(-u.y,u.x);
  const sign=d.offset<0?-1:1;
  ctx.save();
  const inkColor=d.system?installationSystems[d.system].color:null;
  ctx.strokeStyle=inkColor??(active?'#128062':'#557d6f');
  ctx.fillStyle=inkColor??(active?'#095940':'#34594e');
  ctx.lineWidth=active?1.65:1;
  if (preview) ctx.setLineDash([5,4]);
  line(offsetPoint(tx.p(d.a),n,sign*4),offsetPoint(a,n,sign*8));
  line(offsetPoint(tx.p(d.b),n,sign*4),offsetPoint(b,n,sign*8));
  line(a,b);
  ctx.setLineDash([]);
  const mark=point((u.x+n.x)*.72,(u.y+n.y)*.72);
  for (const p of [a,b]) line(offsetPoint(p,mark,-4),offsetPoint(p,mark,4));
  const length=distance(d.a,d.b);
  const label=lengthText(length);
  let middle=point((a.x+b.x)/2,(a.y+b.y)/2),axis=u;
  const wall=measuredWallThickness(d,walls);
  const fontSize=wall?clamp(Math.floor(distance(a,b))-5,9,13):13;
  const halfHeight=fontSize/2+2.5;
  ctx.font='600 '+fontSize+'px system-ui';
  const width=ctx.measureText(label).width;
  if(wall) {
    const start=tx.p(wall.a),end=tx.p(wall.b);
    axis=unit(start,end);
    const wallLength=distance(start,end),padding=Math.min(width/2+4,wallLength/2);
    const offset=clamp(nearest(middle,start,end).offset,padding,wallLength-padding);
    middle=offsetPoint(start,axis,offset);
  }
  const angle=Math.atan2(axis.y,axis.x);
  ctx.translate(middle.x,middle.y);
  ctx.rotate(angle>Math.PI/2?angle-Math.PI:angle< -Math.PI/2?angle+Math.PI:angle);
  if(planAnnotations) {
    const halfX=Math.abs(Math.cos(angle))*(width/2+4)+Math.abs(Math.sin(angle))*halfHeight;
    const halfY=Math.abs(Math.sin(angle))*(width/2+4)+Math.abs(Math.cos(angle))*halfHeight;
    planAnnotations.occupied.push({x:middle.x-halfX,y:middle.y-halfY,w:2*halfX,h:2*halfY});
  }
  const ink=ctx.fillStyle;
  ctx.fillStyle='#f8fbf9';
  ctx.fillRect(-width/2-4,-halfHeight,width+8,2*halfHeight);
  ctx.fillStyle=ink;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(label,0,0);
  ctx.restore();
}
function drawWalls2d(walls,tx,chosen) {
  const {profiles,joints}=wallProfiles(walls);
  const polygons=profiles.map(p=>wallRectangle(p)).concat(joints.map(j=>j.polygon));
  const regions=polygons.map((polygon,i)=>wallRegion(polygon,i));
  const trace=polygon=>{
    const [a,...rest]=polygon.map(tx.p);
    ctx.moveTo(a.x,a.y);
    for(const p of rest) ctx.lineTo(p.x,p.y);
    ctx.closePath();
  };
  ctx.save();
  ctx.fillStyle='#8ba299';
  ctx.beginPath();
  for(const polygon of polygons) trace(polygon);
  ctx.fill();
  for(const [i,{w}] of profiles.entries()) {
    if(phaseOf(w)==='existing') continue;
    ctx.fillStyle=phaseOf(w)==='removed'?'#d9a3a3':'#9cc2dc';
    ctx.beginPath();
    trace(polygons[i]);
    ctx.fill();
  }
  const selected=chosen?.type==='wall'?profiles.findIndex(p=>p.w.id===chosen.id):-1;
  if(selected>=0) {
    ctx.fillStyle='#89c9ae';
    ctx.beginPath();
    trace(polygons[selected]);
    ctx.fill();
  }
  ctx.strokeStyle='#2c4a43';
  ctx.lineWidth=1.5;
  ctx.lineCap='round';
  ctx.beginPath();
  for(const {a,b} of exposedWallEdges(regions)) {
    const p=tx.p(a),q=tx.p(b);
    ctx.moveTo(p.x,p.y);
    ctx.lineTo(q.x,q.y);
  }
  ctx.stroke();
  ctx.restore();
}
function* exposedWallEdges(regions) {
  for(const region of regions) {
    const neighbors=regions.filter(other=>wallRegionsMeet(region,other));
    for(let i=0;i<region.polygon.length;i++) {
      const a=region.polygon[i],b=region.polygon[(i+1)%region.polygon.length],d=delta2(a,b);
      const covered=neighbors.map(other=>wallEdgeOverlap(a,b,region,other)).filter(Boolean);
      for(const [start,end] of wallExposedIntervals(0,1,covered)) {
        yield {a:offsetPoint(a,d,start),b:offsetPoint(a,d,end),index:region.index};
      }
    }
  }
}
function drawOpenings2d(w,tx,chosen) {
  const a=tx.p(w.a),b=tx.p(w.b);
  const t=Math.max(1,w.thickness*tx.s);
  ctx.save();
  ctx.translate(a.x,a.y);
  ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
  for (const o of w.openings) {
    const active=chosen?.id===o.id;
    const parts=openingParts(o);
    for(const part of parts) {
      const left=part.left*tx.s,right=part.right*tx.s,width=right-left;
      ctx.fillStyle=phaseOf(o)==='removed'?'#f0cdcd':phaseOf(o)==='new'?'#cee5fa':part.role==='window'?'#cde9eb':'#f3f8f5';
      ctx.fillRect(left,-t/2-1,width,t+2);
      ctx.lineWidth=active?2:1.2;
      ctx.strokeStyle=active?'#058260':part.role==='door'?'#638779':'#367d91';
      if(part.role==='sliding' || part.role==='pocket') {
        ctx.save();
        if(part.role==='pocket') ctx.setLineDash([5,3]);
        ctx.strokeRect(left,-t/2,width,t);
        line(point(left,0),point(right,0));
        ctx.restore();
      } else if(part.role==='window') {
        ctx.strokeRect(left,-t/2,width,t);
        const glass=Math.max(0,(t-2)/6);
        for(const y of glass>.6?[-glass,glass]:[0]) line(point(left,y),point(right,y));
        for(let i=1;i<part.leaves;i++) {
          const x=left+i*width/part.leaves;
          line(point(x,-t/2),point(x,t/2));
        }
        if(part.leaves===1 && t>3 && width>12) {
          const mid=left+width/2;
          line(point(mid-4,glass),point(mid+4,-glass));
        }
      } else {
        const leafWidth=width/part.leaves,side=doorOpensRight(o)?1:-1;
        const hingeAtEnd=doorHingeAtEnd(o);
        doorSwing2d(hingeAtEnd?right:left,side*t/2,leafWidth,hingeAtEnd?-1:1,side);
        if(part.leaves===2) doorSwing2d(hingeAtEnd?left:right,side*t/2,leafWidth,hingeAtEnd?1:-1,side);
        if(part.role==='balcony') ctx.strokeRect(left,-t/2,width,t);
      }
    }
    if (active) ctx.strokeRect(o.offset*tx.s-o.width*tx.s/2,-t/2,o.width*tx.s,t);
  }
  ctx.restore();
}
function doorSwing2d(x,y,width,direction,side) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(direction,-side);
  line(point(0,0),point(0,-width));
  ctx.beginPath();
  ctx.arc(0,0,width,-Math.PI/2,0);
  ctx.stroke();
  ctx.restore();
}
function drawGrid(w,h,tx,background) {
  ctx.fillStyle=background;
  ctx.fillRect(0,0,w,h);
  const origin=tx.p(point(0,0));
  let major=1;
  while (major*tx.s<27) major*=5;
  const minor=major/5;
  for(const [step,color] of [[minor,'#e9f0eb'],[major,'#dbe8e0']]) {
    const size=step*tx.s;
    if (size<5) continue;
    const shiftX=((origin.x%size)+size)%size, shiftY=((origin.y%size)+size)%size;
    ctx.strokeStyle=color;ctx.lineWidth=1;
    ctx.beginPath();
    for(let x=shiftX;x<w;x+=size) {ctx.moveTo(x,0);ctx.lineTo(x,h);}
    for(let y=shiftY;y<h;y+=size) {ctx.moveTo(0,y);ctx.lineTo(w,y);}
    ctx.stroke();
  }
  return tx.s<26?major:tx.s>135?minor:1;
}
let planLabelHitboxes=[];
let planLabelFloor=null;
function planLabelAt(p) {
  if(planLabelFloor!==getFloor()) return null;
  return planLabelHitboxes.findLast(({x,y,w,h,lintelOpening})=>
    (lintelOpening?lintelsVisible() && planLabelsVisible('lintels'):planLabelsVisible('routes')) && p.x>=x && p.x<=x+w && p.y>=y && p.y<=y+h)??null;
}
function drawPlan() {
  const {w,h}=sizeCanvas(plan,ctx),tx=planTransform(),f=getFloor();
  $('modelEmpty').hidden=true;
  planLabelHitboxes=[];
  planLabelFloor=f;
  const annotations={labels:[],occupied:[],labelBoxes:planLabelHitboxes,
    routeReferences:planLabelsVisible('routes')?routeReferencesOn(f):new Map()};
  planAnnotations=annotations;
  let bar;
  try {
    bar=drawPlanArtwork(w,h,tx,f,true);
    drawPlanLabels(ctx,w,h,annotations);
    if(tool==='select' && selection?.type==='stair') {
      const stair=selected()?.entity,drag=interaction?.drag;
      if(stair) drawStairHandles(drag?.entity===stair?{...stair,...drag.changes}:stair,tx);
    }
  } finally {
    planAnnotations=null;
  }
  $('scale').children[1].style.width=Math.round(bar*tx.s)+'px';
  $('scale').children[2].textContent=lengthText(bar);
}
function drawPlanArtwork(w,h,tx,f,interactive=false) {
  const bar=drawGrid(w,h,tx,interactive?'#f7faf8':'#fff');
  if(printProfession===null) drawUnderlay(f,tx);
  // Lower floors give a reference for aligning walls on adjacent levels.
  const lower=project.floors.filter(item=>item.z<f.z).sort((a,b)=>b.z-a.z)[0];
  if (lower && interactive) {
    ctx.strokeStyle='#a3bcb0';
    ctx.lineWidth=1;
    ctx.setLineDash([5,5]);
    for(const w of lower.walls.filter(phaseVisible)) line(tx.p(w.a),tx.p(w.b));
    ctx.setLineDash([]);
  }
  const drag=interactive?interaction?.drag:null;
  const chosen=interactive?selection:null;
  let activeOutdoor;
  for(const e of visibleOutdoor(f)) {
    const active=chosen?.id===e.id,shown=drag?.entity===e?{...e,...drag.changes}:e;
    drawOutdoor(shown,tx,active,drag?.entity===e && !!drag.blocked);
    if(active) activeOutdoor=shown;
  }
  let walls=f.walls;
  if (drag?.changes && drag.w && !drag.lintelLabel) {
    const movedWall=drag.entity===drag.w
      ? {...drag.w,...drag.changes}
      : {...drag.w,openings:drag.w.openings.map(o=>o===drag.entity?{...o,...drag.changes}:o)};
    walls=f.walls.map(w=>w===drag.w?movedWall:w);
  }
  walls=visibleWalls({...f,walls});
  drawWalls2d(walls,tx,chosen);
  for(const w of walls) drawOpenings2d(w,tx,chosen);
  for(const fence of visibleFences(f)) {
    let shown=fence;
    if(drag?.changes && drag.fence===fence) {
      shown=drag.entity===fence?{...fence,...drag.changes}:
        {...fence,gates:fence.gates.map(g=>g===drag.entity?{...g,...drag.changes}:g)};
    }
    drawFence(shown,tx,chosen);
  }
  for(const c of chimneysOn(f)) {
    const shown=c===drag?.entity?{...c,...drag.changes}:c;
    drawChimney(shown,tx,chosen?.id===c.id);
  }
  for(const s of incomingStairs(f)) stair2d(s,tx,{cutout:true});
  for(const s of stairsOn(f)) {
    const shown=s===drag?.entity?{...s,...drag.changes}:s;
    stair2d(shown,tx,{active:chosen?.id===s.id});
  }
  if(ceilingGridsVisible()) {
    for(const e of ceilingGridsOn(f)) drawCeilingGrid(e,f,tx,chosen?.id===e.id);
  }
  if(beamsVisible()) {
    for(const beam of beamsOn(f).filter(phaseVisible)) {
      const shown=beam===drag?.entity && drag.changes?{...beam,...drag.changes}:beam;
      drawBeamLayout(shown,f,tx,chosen?.id===beam.id);
    }
  }
  if(lintelsVisible()) {
    for(const w of walls) for(const o of w.openings) {
      const entries=lintelsOn(o),visible=entries.filter(phaseVisible),active=chosen?.id===o.id;
      for(const e of visible) {
        const [a,b]=lintelEnds(o,e,w);
        drawStructure(e,a,b,tx,e.material,active);
      }
      drawLintelCouplings(o,w,entries,tx);
      const labelOpening=drag?.lintelLabel && drag.entity===o?{...o,...drag.changes}:o;
      drawLintelLabel(labelOpening,w,visible,tx,active,interactive);
    }
  }
  for(const w of walls) if(w.material==='drywall' && w.sdkGrid) drawWallGrid(w,f,tx);
  drawRoomLabels(f,tx,drag,chosen);
  drawInstallations(f,tx,drag,chosen,interactive);
  for(const d of visibleDimensions(f)) {
    const shown=d===drag?.entity?{...d,...drag.changes}:d;
    dimension2d(shown,tx,chosen?.id===d.id,false,walls);
  }
  if (chosen?.type==='wall') {
    const chosenWall=walls.find(w=>w.id===chosen.id);
    if(chosenWall) drawWallHandles(chosenWall,tx,!!drag?.thicknessHandle);
  }
  if(tool==='select' && (chosen?.type==='window' || chosen?.type==='door')) {
    const wall=walls.find(w=>w.id===chosen.wallId),opening=wall?.openings.find(o=>o.id===chosen.id);
    if(opening) drawOpeningHandles(opening,wall,tx,drag?.openingHandle?.kind,drag?.openingSizeAxis);
  }
  if (interactive) {
    if(activeOutdoor && tool==='select') drawOutdoorHandles(activeOutdoor,tx);
    drawReviewMarker(f,tx);
    drawPlanDraft(tx,walls);
  }
  return bar;
}
function drawPlanDraft(tx,walls) {
  if (!hover || tool==='select') return;
  if(isOutdoorTool(tool)) {drawOutdoorDraft(tx);return;}
  if (tool==='installation' && installationPoint(currentInstallationType())) return;
  ctx.strokeStyle='#0a835e';
  ctx.fillStyle='#0a835e';
  ctx.lineWidth=1.6;
  if(hover.gate) {
    const {fence,gate,blocked}=hover.gate;
    drawGate(fence,{...gate,blocked},tx,false,true);
    return;
  }
  if (hover.placement) {
    const {w,offset,width}=hover.placement;
    const u=unit(w.a,w.b);
    const a=tx.p(offsetPoint(w.a,u,offset-width/2)),b=tx.p(offsetPoint(w.a,u,offset+width/2));
    ctx.lineWidth=Math.max(4,w.thickness*tx.s);
    ctx.globalAlpha=.55;
    line(a,b);
    ctx.globalAlpha=1;
  }
  if (!hover.point) return;
  const end=tx.p(hover.point);
  if(tool==='beam' && draft && distance(draft.a,hover.point)>=.09999) {
    drawStructure({width:0},draft.a,hover.point,tx,'beam',true,true);
  }
  if (draft && (tool==='wall' || tool==='fence')) {
    ctx.setLineDash([6,4]);
    line(tx.p(draft.a),end);
    ctx.setLineDash([]);
    ctx.font='600 13px system-ui';
    ctx.fillText(lengthText(distance(draft.a,hover.point)),end.x+12,end.y-10);
  }
  if (draft && tool==='stair') stair2d({a:draft.a,b:hover.point,width:.95},tx,{preview:true});
  if(draft && tool==='heatExclusion') {
    const start=tx.p(draft.a);
    ctx.save();
    ctx.setLineDash([4,3]);
    ctx.strokeRect(start.x,start.y,end.x-start.x,end.y-start.y);
    ctx.restore();
  }
  if(draft && ['moveUnderlay','calibrateUnderlay'].includes(tool)) line(tx.p(draft.a),end);
  if (draft && tool==='chimney') drawChimney({a:draft.a,b:hover.point,flues:1},tx,false,true);
  if (draft && tool==='dimension') {
    if (draft.b) dimension2d({...draft,offset:signedOffset(draft.a,draft.b,hover.point)},tx,true,true,walls);
    else dimension2d({...draft,b:hover.point,offset:0},tx,true,true,walls);
  }
  if(hover.snapped) {
    ctx.strokeRect(end.x-5,end.y-5,10,10);
    return;
  }
  ctx.beginPath();
  ctx.arc(end.x,end.y,4,0,Math.PI*2);
  ctx.fill();
}
function eventPoint(e,canvas) {
  const bounds=canvas.getBoundingClientRect();
  return point(e.clientX-bounds.left,e.clientY-bounds.top);
}
function nearest(p,a,b) {
  const u=unit(a,b),len=distance(a,b);
  const offset=clamp((p.x-a.x)*u.x+(p.y-a.y)*u.y,0,len);
  return {offset,d:distance(p,offsetPoint(a,u,offset))};
}
function nearWall(p,scale) {
  let best=null;
  for (const w of getFloor().walls.filter(phaseVisible)) {
    const n=nearest(p,w.a,w.b);
    if(n.d<=Math.max(w.thickness/2+3/scale,9/scale) && (!best || n.d<best.d)) best={w,...n};
  }
  return best;
}
function snapped(p,scale,free) {
  const f=getFloor(),edges=tool==='fence'?visibleFences(f):f.walls;
  const nearestEndpoint=edges.flatMap(w=>[w.a,w.b])
    .reduce((best,q)=>distance(p,q)<distance(p,best)?q:best,point(Infinity,Infinity));
  if (distance(p,nearestEndpoint)<10/scale) return {...nearestEndpoint};
  if ((tool==='wall' || tool==='fence' || tool==='beam') && draft && !free) {
    // Prefer right angles while leaving diagonal walls available with Shift.
    if (Math.abs(p.x-draft.a.x)>Math.abs(p.y-draft.a.y)) return point(round(p.x,.05),draft.a.y);
    return point(draft.a.x,round(p.y,.05));
  }
  return point(round(p.x,.05),round(p.y,.05));
}
const dimensionEdgesCache=new WeakMap();
function dimensionEdges(f) {
  const cache=dimensionEdgesCache.get(f);
  const exterior=exteriorVisible();
  if(cache?.revision===meshRevision && cache.phase===phaseView && cache.exterior===exterior) return cache.edges;
  const {profiles,joints}=wallProfiles(visibleWalls(f));
  const polygons=profiles.map(profile=>wallRectangle(profile)).concat(joints.map(joint=>joint.polygon));
  const regions=polygons.map((polygon,index)=>wallRegion(polygon,index));
  const edges=Array.from(exposedWallEdges(regions),({a,b,index})=>({a,b,wall:profiles[index]?.w}));
  const addOutline=polygon=>polygon.forEach((a,index)=>edges.push({a,b:polygon[(index+1)%polygon.length]}));
  for(const profile of profiles) for(const opening of profile.w.openings) {
    for(const {left,right} of openingParts(opening)) addOutline(wallRectangle(profile,left,right));
  }
  for(const fence of visibleFences(f)) {
    const axis=unit(fence.a,fence.b),normal=point(-axis.y,axis.x),half=fence.thickness/2;
    const at=(x,y)=>offsetPoint(offsetPoint(fence.a,axis,x),normal,y);
    for(const [left,right] of fenceSections(fence)) {
      addOutline([at(left,-half),at(right,-half),at(right,half),at(left,half)]);
    }
    for(const gate of fence.gates) {
      for(const offset of gateEdges(gate)) edges.push({a:at(offset,-half),b:at(offset,half)});
    }
  }
  for(const stair of [...stairsOn(f),...incomingStairs(f)]) addOutline(stairCorners(stair));
  for(const chimney of chimneysOn(f)) addOutline(chimneyOutline(chimney));
  for(const element of visibleOutdoor(f)) for(const polygon of outdoorParts(element)) addOutline(polygon);
  dimensionEdgesCache.set(f,{revision:meshRevision,phase:phaseView,exterior,edges});
  return edges;
}
function buildingDimensionSnap(p,f,scale,start) {
  const radius=10/scale;
  let bestEdge=null,bestProjection=radius,corner=null,bestCorner=5/scale;
  for(const edge of dimensionEdges(f)) {
    const {a,b}=edge;
    const projection=nearest(p,a,b);
    if(projection.d<bestProjection) {
      bestProjection=projection.d;
      bestEdge={...edge,offset:projection.offset};
    }
    for(const endpoint of [a,b]) {
      const d=distance(p,endpoint);
      if(d<bestCorner) {corner=endpoint;bestCorner=d;}
    }
  }
  if(!bestEdge) return null;
  const {a,b,wall,offset}=bestEdge,axis=unit(a,b);
  if(corner && bestCorner<=bestProjection+3/scale) return corner;
  if(start && wall) {
    const wallAxis=unit(wall.a,wall.b);
    const span=Math.abs(cross2(axis,delta2(a,start)));
    if(Math.abs(cross2(axis,wallAxis))<1e-7 && Math.abs(span-wall.thickness)<.001) {
      const aligned=offsetPoint(a,axis,nearest(start,a,b).offset);
      const shift=delta2(start,aligned);
      if(Math.abs(shift.x*axis.x+shift.y*axis.y)<1e-7 && distance(p,aligned)<radius) return aligned;
    }
  }
  return offsetPoint(a,axis,offset);
}
function dimensionCursor(p,f,scale,free,system) {
  const target=free || draft?.b?null:
    (system?networkDimensionSnap(p,f,scale,system):null)??buildingDimensionSnap(p,f,scale,draft?.a);
  return target?{point:target,snapped:true}:{point:point(round(p.x,.001),round(p.y,.001))};
}
function signedOffset(a,b,p) {
  const u=unit(a,b);
  return clamp(round((p.y-a.y)*u.x-(p.x-a.x)*u.y,.001),-50,50);
}
function candidate(p,scale) {
  const result=nearWall(p,scale);
  if (!result) return null;
  const width=tool==='window'?1.2:.9;
  const len=distance(result.w.a,result.w.b);
  if(len<width-.00001) return null;
  return {...result,width,offset:clamp(round(result.offset,.01),width/2,len-width/2)};
}
function findSelection(p,scale) {
  const f=getFloor();
  if(wallEndAt(f,p,scale)) return selection;
  const room=workspaceMode!=='networks' && planLabelsVisible('rooms')?hitRoomLabel(p,scale,f):null;
  if(room) return {type:'room',id:room.id};
  if(workspaceMode!=='networks' && ceilingGridsVisible()) {
    const grid=ceilingGridsOn(f).find(e=>distance(e.roomAnchor,p)<=12/scale);
    if(grid) return {type:'ceilingGrid',id:grid.id};
  }
  const installation=hitInstallation(p,scale,f);
  const prioritizeBuilding=workspaceMode==='building';
  if (installation && !prioritizeBuilding) return installation;
  if (workspaceMode!=='networks') {
    const building=hitFence(p,scale,f)??hitBuilding(p,scale,f);
    if(building) return building;
  }
  const dimension=visibleDimensions(f).find(d=>(workspaceMode!=='networks' || d.system===dimensionSystem()) &&
    nearest(p,...dimensionEnds(d)).d<8/scale);
  if(dimension) return {type:'dimension',id:dimension.id};
  return installation??hitInstallation(p,scale,f,true)??
    (workspaceMode==='networks'?null:(beamsVisible()?hitBeam(p,scale,f):null)??hitOutdoor(p,f));
}
function hitOpening(p,scale,f) {
  for(const w of f.walls.filter(phaseVisible)) {
    const onWall=nearest(p,w.a,w.b);
    if(onWall.d>Math.max(w.thickness/2,6/scale)) continue;
    const o=w.openings.find(o=>phaseVisible(o) && Math.abs(onWall.offset-o.offset)<=o.width/2);
    if(o) return {type:o.type,id:o.id,wallId:w.id};
  }
  return null;
}
function hitBuilding(p,scale,f) {
  for(const c of [...chimneysOn(f)].reverse()) {
    const [a,,b]=chimneyOutline(c),tol=4/scale;
    if(p.x>=a.x-tol && p.x<=b.x+tol && p.y>=a.y-tol && p.y<=b.y+tol) return {type:'chimney',id:c.id};
  }
  const opening=hitOpening(p,scale,f);
  if(opening) return opening;
  for(const s of [...stairsOn(f)].reverse()) {
    const u=unit(s.a,s.b), dx=p.x-s.a.x,dy=p.y-s.a.y;
    const along=dx*u.x+dy*u.y,tolerance=4/scale;
    if(along>=-tolerance && along<=distance(s.a,s.b)+tolerance && Math.abs(dy*u.x-dx*u.y)<=s.width/2+tolerance) {
      return {type:'stair',id:s.id};
    }
  }
  const result=nearWall(p,scale);
  return result?{type:'wall',id:result.w.id}:null;
}
function addOpening(p,scale) {
  const one=candidate(p,scale);
  if(!one) {toast('Klikni do zdi s dostatkem místa pro otvor.');return;}
  const f=getFloor(),{w,offset,width}=one;
  if(w.openings.length>=30) {toast('Zeď už má 30 otvorů.');return;}
  const wallTop=wallHeight(w,f);
  const sill=tool==='window'?Math.max(0,Math.min(.9,round(wallTop*.4),wallTop-.05)):0;
  const height=Math.max(.05,Math.min(tool==='window'?1.25:2.05,wallTop-sill));
  const o=opening(tool,offset,width,height,sill);
  if(phaseView!=='all') o.phase=phaseView==='after'?'new':phaseView==='before'?'existing':phaseView;
  const error=openingProblem(o,w,f);
  if(error) {toast(error);return;}
  commit(()=>{w.openings.push(o);selection={type:o.type,id:o.id,wallId:w.id};tool='select';cancelDraft();});
}
function planClick(relative,free) {
  if(isToolGroup(tool)) return;
  const tx=planTransform(),p=tx.inverse(relative),f=getFloor();
  reviewMarker=null;
  if(tool==='select') {selection=findSelection(p,tx.s);renderProperties();requestDraw();return;}
  if(tool==='installation') {installationClick(p,free,f,tx.s);return;}
  if(tool==='room') {addRoomLabel(f,p);return;}
  if(tool==='roomHeat') {addRoomHeating(f,p);return;}
  if(tool==='beamRoom') {roomBeamDialog(f,p);return;}
  if(tool==='heatExclusion') {addHeatingExclusion(roomLabelPoint(p));return;}
  if(tool==='moveUnderlay' || tool==='calibrateUnderlay') {underlayClick(f,p);return;}
  if(tool==='ceilingGrid') {addCeilingGrid(f,p);return;}
  if(tool==='wallGrid') {
    const hit=nearWall(p,tx.s);
    if(hit?.w.material!=='drywall') {toast('Vyber zeď s materiálem Sádrokarton.');return;}
    wallGridDialog(hit.w,f);
    return;
  }
  if(tool==='door') {
    const hit=nearWall(p,tx.s);
    if(!hit) {toast('Klikni na zeď, do které chceš vložit dveře.');return;}
    if(hit.w.openings.length>=30) {toast('Zeď už má 30 otvorů.');return;}
    doorSetup(f,hit.w,hit.offset,$('doorCategory').value);
    return;
  }
  if(tool==='window') {addOpening(p,tx.s);return;}
  if(isGate(tool)) {addGate(p,tx.s,f);return;}
  if(tool==='lintel') {
    const hit=hitOpening(p,tx.s,f);
    if(!hit) {toast('Klikni na otvor v půdorysu.');return;}
    selection=hit;
    setTool('select');
    renderProperties();
    const {entity,w}=selected();
    lintelDialog(entity,w,f);
    return;
  }
  if(isOutdoorTool(tool)) {outdoorClick(p,tx.s,f,free);return;}
  if(tool==='split') {
    const split=splitPlacement(p,tx.s);
    if(!split) {toast('Klikni do vybrané stěny.');return;}
    const error=splitWall(f,split.w,split.offset);
    if(error) toast(error);
    return;
  }
  const system=tool==='dimension'?dimensionSystem():null;
  const end=tool==='dimension'?dimensionCursor(p,f,tx.s,free,system).point:snapped(p,tx.s,free);
  if(!validPoint(end)) {toast('Souřadnice musí být mezi −1 000 000 a +1 000 000 mm.');return;}
  if(tool==='chimney') {chimneyClick(f,end);return;}
  if(tool==='stair') {
    const upper=nextFloor(f);
    if(!upper) {toast('Nejdřív přidej vyšší podlaží, ke kterému schodiště povede.');return;}
    if(stairsOn(f).length>=100) {toast('Podlaží už má 100 schodišť.');return;}
    if(draft) {
      if(distance(draft.a,end)<.09999) {toast('Rameno musí být dlouhé alespoň 100 mm.');return;}
      const s={id:uid(),a:draft.a,b:end,toFloorId:upper.id,width:.95,rises:clamp(Math.ceil((upper.z-f.z)/.18-1e-9),2,200)};
      commit(()=>{
        (f.stairs??=[]).push(s);
        selection={type:'stair',id:s.id};
        tool='select';
        cancelDraft();
      });
      return;
    }
  }
  if(!draft) {
    freezePlan();
    draft=system?{a:end,system}:{a:end};
    $('hint').textContent=controlHint();
    requestDraw();
    return;
  }
  if(!draft.b && distance(draft.a,end)<
    (tool==='dimension'?minimumDimensionLength-dimensionLengthTolerance:.04999)) return;
  if(tool==='beam') {
    if(distance(draft.a,end)<.09999) {toast('Trám musí mít délku alespoň 100 mm.');return;}
    beamDialog(f,{a:draft.a,b:end});
    return;
  }
  if(tool==='fence') {
    if(distance(draft.a,end)<.1) {toast('Úsek plotu musí mít alespoň 100 mm.');return;}
    if(fencesOn(f).length>=fenceLimit) {toast('Podlaží už má 300 úseků plotu.');return;}
    const fence={id:uid(),a:draft.a,b:end,thickness:.15,height:1.6,gates:[]};
    commit(()=>{(f.fences??=[]).push(fence);cancelDraft();});
    return;
  }
  if(tool==='wall') {
    if(f.walls.length>=600) {toast('Podlaží už má 600 zdí.');return;}
    const material=$('wallMaterial').value;
    const w=wall(draft.a,end,wallMaterials[material].mm/1000);
    if(material) w.material=material;
    if(phaseView!=='all') w.phase=phaseView==='after'?'new':phaseView==='before'?'existing':phaseView;
    commit(()=>{f.walls.push(w);cancelDraft();});
    return;
  }
  if(!draft.b) {
    draft.b=end;
    $('hint').textContent=controlHint();
    requestDraw();
    return;
  }
  if(f.dimensions.length>=600) {toast('Podlaží už má 600 kót.');return;}
  const d={...draft,id:uid(),offset:signedOffset(draft.a,draft.b,p)};
  commit(()=>{f.dimensions.push(d);cancelDraft();});
}
function updateCursor(p,free) {
  const tx=planTransform(), world=tx.inverse(p);
  $('coordinates').textContent='X '+lengthText(world.x)+' · Y '+lengthText(world.y);
  if(isToolGroup(tool)) return;
  if(tool==='door' || tool==='window') hover={placement:candidate(world,tx.s)};
  else if(isGate(tool)) hover={gate:gateCandidate(world,tx.s,getFloor(),tool)};
  else if(isOutdoorTool(tool)) hover={point:outdoorSnap(world,getFloor(),tx.s,free)};
  else if(tool==='installation') {
    hover=installationCursor(world,free,getFloor(),tx.s);
    if(!interaction) plan.style.cursor=hover.blocked?'not-allowed':hover.endpoint?'pointer':'crosshair';
  }
  else if(tool==='split') hover={point:splitPlacement(world,tx.s)?.p};
  else if(['room','roomHeat','heatExclusion','moveUnderlay','calibrateUnderlay'].includes(tool)) hover={point:roomLabelPoint(world)};
  else if(tool==='select') {
    const route=selectedInstallationRoute();
    if(!interaction) {
      const thicknessHandle=wallThicknessHandleAt(p,tx),openingHandle=openingHandleAt(p,tx);
      const stairHandle=stairHandleAt(p,tx);
      plan.style.cursor=stairHandle?stairHandleCursor(stairHandle):
        openingHandle?openingHandleCursor(openingHandle,selected().w):thicknessHandle?wallThicknessCursor(thicknessHandle.normal):
        (outdoorVertexAt(p,tx)>=0 || planLabelAt(p) || installationRotationTarget(p,tx) || (route && routeVertexAt(route,world,tx.s)>=0) ||
          findSelection(world,tx.s))?'grab':'default';
    }
  }
  else if(tool==='dimension') hover=dimensionCursor(world,getFloor(),tx.s,free,dimensionSystem());
  else hover={point:snapped(world,tx.s,free)};
  requestDraw();
}

function movedOpeningOffset(o,w,f,target) {
  const [start,end]=openingSpanWithLintels(o);
  const min=o.offset-start,max=distance(w.a,w.b)-(end-o.offset);
  if(target===o.offset || max<min) return o.offset;
  const desired=clamp(target,min,max);
  if (!openingProblem({...o,offset:desired},w,f)) return desired;
  // If the cursor is over another opening, use the closest available edge.
  let best=o.offset;
  const edges=[min,max];
  for (const other of w.openings) {
    if (other===o) continue;
    for(const part of openingParts(o)) for(const fixed of openingParts(other)) {
      edges.push(o.offset+fixed.left-part.right,o.offset+fixed.right-part.left);
    }
  }
  for (const offset of edges) {
    if (offset<min || offset>max || Math.abs(offset-desired)>=Math.abs(best-desired)) continue;
    if (!openingProblem({...o,offset},w,f)) best=offset;
  }
  return best;
}
function updateElementDrag(p,event) {
  const {drag,start}=interaction;
  if (!drag.changes && distance(p,start)<5) return;
  if (!drag.changes) {
    selection=drag.selection;
    renderProperties();
    plan.style.cursor=drag.openingHandle?openingHandleCursor(drag.openingHandle,drag.w):drag.thicknessHandle?wallThicknessCursor(drag.thicknessHandle.normal):'grabbing';
  }
  const {entity,w,f}=drag;
  const dx=(p.x-start.x)/drag.scale,dy=(p.y-start.y)/drag.scale;
  if(drag.labelOrigin) {
    const origin=drag.labelOrigin;
    const position=point(clamp(origin.x+dx,-1000,1000),clamp(origin.y+dy,-1000,1000));
    if(drag.lintelLabel) {
      const anchor=drag.lintelLabel.worldAnchor;
      const offset=point(clamp(position.x-anchor.x,-1000,1000),clamp(position.y-anchor.y,-1000,1000));
      drag.changes={lintelLabelOffset:offset};
      drag.moved=distance(position,origin)>1e-7;
      return;
    }
    drag.changes={labelPosition:position};
    drag.moved=distance(position,origin)>1e-7;
  } else if (drag.rotateFrom) {
    const dx=p.x-drag.rotateFrom.x,dy=p.y-drag.rotateFrom.y;
    const current=normalAngle(round(Math.atan2(dx,-dy)*180/Math.PI,1));
    const step=round(current,90);
    const snap=!event.ctrlKey && !event.metaKey && (event.shiftKey || Math.abs(current-step)<=10);
    const angle=Math.hypot(dx,dy)<4?(entity.angle??0):snap?normalAngle(step):current;
    drag.changes={angle};
    drag.moved=angle!==normalAngle(entity.angle??0);
  } else if (drag.routeEdit) {
    const points=editedRoutePoints(entity,drag.routeEdit,dx,dy,f,drag.scale);
    drag.changes={points:points??entity.points};
    drag.moved=!!points;
  } else if(drag.stairHandle) {
    Object.assign(drag,stairHandleDrag(entity,drag.stairHandle,start,p,drag.scale,event));
    plan.style.cursor=drag.blocked?'not-allowed':stairHandleCursor(drag.stairHandle);
  } else if(drag.selection.type==='outdoor') {
    Object.assign(drag,outdoorDrag(entity,drag.outdoorVertex,dx,dy,f,drag.scale,event.shiftKey));
    plan.style.cursor=drag.blocked?'not-allowed':'grabbing';
  } else if(drag.fence) {
    const fence=drag.fence;
    const result=entity===fence?
      fenceChange(f,fence,{a:point(fence.a.x+round(dx),fence.a.y+round(dy)),b:point(fence.b.x+round(dx),fence.b.y+round(dy))}):
      movedGate(f,fence,entity,dx,dy);
    Object.assign(drag,{changes:result.changes??{},blocked:result.blocked,fenceDevices:result.fenceDevices,routes:result.routes,
      moved:!result.blocked && Object.keys(result.changes).length>0});
    plan.style.cursor=drag.blocked?'not-allowed':'grabbing';
  } else if (drag.selection.type==='installation') {
    Object.assign(drag,installationMove(entity,dx,dy,f,drag.scale,event.shiftKey));
    plan.style.cursor=drag.blocked?'not-allowed':'grabbing';
  } else if (drag.selection.type==='room') {
    const position=roomLabelPoint(point(entity.p.x+dx,entity.p.y+dy));
    drag.changes={p:position};
    drag.moved=validPoint(position) && distance(position,entity.p)>0;
  } else if (drag.openingHandle) {
    const {kind,center}=drag.openingHandle;
    if(kind==='swing') {
      if(distance(p,center)<5 && drag.changes) return;
      const swing=distance(p,center)<5?doorSwing(entity):dragDoorSwing(entity,center,start,p);
      drag.changes={swing};
      drag.moved=swing!==doorSwing(entity);
    } else {
      if(kind==='size') {
        drag.openingSizeAxis??=Math.abs(dx)>=Math.abs(dy)?'width':'height';
        drag.changes=drag.openingSizeAxis==='width'
          ?resizeOpeningFromCenter(entity,w,f,dx):resizeOpening(entity,w,f,'height',dx,dy);
      } else drag.changes=resizeOpening(entity,w,f,kind,dx,dy);
      drag.moved=Object.entries(drag.changes).some(([key,value])=>Math.abs(value-entity[key])>1e-8);
    }
  } else if (drag.thicknessHandle) {
    Object.assign(drag,wallThicknessDrag(w,drag.thicknessHandle.normal,dx,dy));
  } else if (drag.end) {
    Object.assign(drag,wallLengthDrag(w,drag.end,dx,dy));
  } else if(drag.selection.type==='beam' && entity.roomAnchor) {
    drag.changes={};
  } else if (entity===w || ['stair','chimney','beam'].includes(drag.selection.type)) {
    const {a,b}=entity;
    const x=clamp(round(dx),-1000-Math.min(a.x,b.x),1000-Math.max(a.x,b.x));
    const y=clamp(round(dy),-1000-Math.min(a.y,b.y),1000-Math.max(a.y,b.y));
    drag.changes={a:point(a.x+x,a.y+y),b:point(b.x+x,b.y+y)};
    drag.moved=x!==0 || y!==0;
  } else {
    const u=unit(w?.a??entity.a,w?.b??entity.b);
    const offset=w
      ? movedOpeningOffset(entity,w,f,entity.offset+round(dx*u.x+dy*u.y))
      : clamp(entity.offset+round(dy*u.x-dx*u.y),-50,50);
    drag.changes={offset};
    drag.moved=offset!==entity.offset;
  }
  if(drag.moved && w && w.openings.some(o=>lintelsOn(o).length)) {
    const wall=entity===w?{...w,...drag.changes}:w;
    drag.blocked=wall.openings.map(o=>openingStructureProblem(o===entity?{...o,...drag.changes}:o,wall,f)).find(Boolean);
    if(drag.blocked) {
      drag.changes={};
      drag.moved=false;
    }
  }
}
function cancelElementDrag() {
  if (!interaction?.drag) return false;
  const id=interaction.id;
  interaction=null;
  if (plan.hasPointerCapture(id)) plan.releasePointerCapture(id);
  plan.style.cursor='default';
  requestDraw();
  return true;
}
const routeRightClickTolerance=5;
plan.oncontextmenu=model.oncontextmenu=e=>e.preventDefault();
plan.onpointerdown=e=>{
  if(interaction || ![0,1,2].includes(e.button)) return;
  const p=eventPoint(e,plan),pan=e.button!==0 || e.altKey;
  let rightAction=null;
  if(e.button===2 && !e.altKey) {
    if(tool==='installation' && (draft?.points?.length??0)>=2) rightAction={kind:'finish'};
    else if(draft?.outdoorPoints) rightAction={kind:'finishOutdoor'};
    else if(tool==='dimension') rightAction={kind:'cancelDimension'};
    else if(tool==='select') {
      const tx=planTransform(),world=tx.inverse(p);
      const visible=installationOn(getFloor()).filter(item=>networkVisible(item.system) && phaseVisible(item)).reverse();
      const hit=installationRouteAt(world,7/tx.s,visible);
      if(hit) rightAction={...hit,kind:'insert'};
    }
  }
  interaction={id:e.pointerId,p,pan,start:p,rightAction};
  if(!pan && tool==='select') {
    const tx=planTransform(),world=tx.inverse(p),rotateFrom=installationRotationTarget(p,tx);
    const route=selectedInstallationRoute(),vertex=route?routeVertexAt(route,world,tx.s):-1;
    const thicknessHandle=wallThicknessHandleAt(p,tx),openingHandle=openingHandleAt(p,tx);
    const activeRouteEdit=route?routeEditTarget(route,world,tx.s,vertex):null;
    const outdoorVertex=outdoorVertexAt(p,tx);
    const stairHandle=stairHandleAt(p,tx);
    const label=stairHandle || openingHandle || thicknessHandle || rotateFrom || outdoorVertex>=0?null:planLabelAt(p);
    const lintelLabel=label?.lintelOpening?label:null;
    const hit=label?(lintelLabel?.lintelOpening??{type:'installation',id:label.id}):
      stairHandle || openingHandle || thicknessHandle || rotateFrom || activeRouteEdit || outdoorVertex>=0?selection:findSelection(world,tx.s);
    const current=selected(hit);
    const entity=current?.entity;
    if(entity && hit.type!=='ceilingGrid') {
      const routeEdit=!label && hit.type==='installation' && installationType(entity)[1]==='route'
        ?activeRouteEdit??routeEditTarget(current.entity,world,tx.s):null;
      interaction.drag={...current,entity,selection:hit,scale:tx.s,end:wallEndAt(getFloor(),world,tx.s),
        thicknessHandle,openingHandle,stairHandle,rotateFrom,routeEdit,outdoorVertex,lintelLabel,
        labelOrigin:label?tx.inverse(point(label.x+label.w/2,label.y+label.h/2)):null};
    }
  }
  plan.setPointerCapture(e.pointerId);
  if(interaction.pan) plan.style.cursor='grabbing';
};
plan.onpointermove=e=>{
  const p=eventPoint(e,plan);
  if(interaction?.id===e.pointerId && interaction.pan) {
    if(interaction.rightAction && distance(p,interaction.start)<routeRightClickTolerance) return;
    interaction.rightAction=null;
    planView.x+=p.x-interaction.p.x;
    planView.y+=p.y-interaction.p.y;
    interaction.p=p;
  }
  if(interaction?.id===e.pointerId && interaction.drag) updateElementDrag(p,e);
  updateCursor(p,e.shiftKey);
};
function releasePlan(e,canceled=false) {
  if(interaction?.id!==e.pointerId) return;
  const p=eventPoint(e,plan);
  if(!canceled && interaction.drag) updateElementDrag(p,e);
  const {drag,pan,start,rightAction}=interaction;
  interaction=null;
  if(!canceled && rightAction && e.button===2 && distance(p,start)<routeRightClickTolerance) {
    if(rightAction.kind==='finish') finishInstallationRoute();
    else if(rightAction.kind==='finishOutdoor') finishOutdoor();
    else if(rightAction.kind==='cancelDimension') setTool('select');
    else insertRouteVertex(rightAction.route,rightAction.segment);
  } else if(!canceled && drag?.openingHandle?.kind==='swing' && !drag.changes && distance(p,start)<5) {
    cycleDoorSwing(drag.entity);
  } else if(!canceled && drag?.blocked) {
    toast(drag.blocked);
  } else if(!canceled && drag?.moved) {
    if(!drag.rotateFrom && (drag.lintelLabel || !drag.w || drag.entity===drag.w)) freezePlan();
    commit(()=>{
      applyPlanChanges(drag.entity,drag);
    });
  } else if(!canceled && !drag?.changes && !drag?.openingHandle && !drag?.thicknessHandle && !drag?.stairHandle && !pan && distance(p,start)<9) {
    if(drag?.labelOrigin || drag?.outdoorVertex>=0) {
      selection=drag.selection;
      renderProperties();
      requestDraw();
    } else planClick(p,e.shiftKey);
  }
  plan.style.cursor=planCursor();
  if(canceled) {
    hover=null;
    $('coordinates').textContent='';
    requestDraw();
  } else updateCursor(p,e.shiftKey);
}
plan.onpointerup=e=>releasePlan(e);
plan.onpointercancel=e=>releasePlan(e,true);
plan.onlostpointercapture=e=>releasePlan(e,true);
plan.onpointerleave=()=>{if(!interaction){hover=null;$('coordinates').textContent='';requestDraw();}};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && !$('fileMenu').hidden) {setMenu(false);return;}
  if(e.key==='Escape') {
    const menu=toolbarDropdowns.find(item=>item.open);
    if(menu) {
      e.preventDefault();
      menu.open=false;
      menu.querySelector('summary').focus();
      return;
    }
  }
  if($('dialog').open || ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;
  const key=e.key.toLowerCase();
  if(key==='escape' && cancelElementDrag()) return;
  if(e.ctrlKey || e.metaKey) {
    if(key==='z' || key==='y') {
      e.preventDefault();
      if(key==='y' || e.shiftKey) history(redoStack,undoStack);else history(undoStack,redoStack);
    }
    return;
  }
  if (key==='0') fitView();
  if (key==='escape' && view==='2d') {
    if(draft) {cancelDraft();refreshControls();}
    else {selection=null;setTool('select');renderProperties();}
  }
  if(view!=='2d' || e.altKey) return;
  if(key==='enter' && draft?.outdoorPoints) {e.preventDefault();finishOutdoor();return;}
  if(key==='enter' && tool==='installation' && (draft?.points?.length??0)>=2) {
    e.preventDefault();
    finishInstallationRoute();
    return;
  }
  if(key==='delete' && selection) {e.preventDefault();deleteSelection();}
  const shortcuts={v:'select',z:'wall',o:'window',d:'door',k:'dimension',m:'room'};
  if(shortcuts[key]) setTool(shortcuts[key]);
});
new ResizeObserver(requestDraw).observe(viewport);

// Orthographic 3D scene. Z is the elevation and is shared by all floors.
const modelGl=model.getContext('webgl',{antialias:true,alpha:false});
const modelCtx=modelGl?null:model.getContext('2d');
let meshCache=null, glProgram=null;
const colors={
  ground:[.955,.976,.963], grid:[.84,.89,.855], wall:[.76,.83,.78],
  lower:[.63,.72,.67], upper:[.82,.88,.84], slab:[.57,.68,.61],
  glass:[.45,.70,.76], frame:[.30,.48,.48], wood:[.68,.53,.36]
};
const vertex=(x,y,z)=>[x,y,z];
function normal(a,b,c) {
  const u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]);
  return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
}
function shade(vertices,color) {
  const n=normal(...vertices),length=Math.hypot(...n)||1;
  const light=.87+(.12*n[0]-.11*n[1]+.13*n[2])/length;
  return color.map(c=>clamp(c*light,0,1));
}
function face(faces,vertices,color,wallSurface=false) {
  faces.push({vertices,color:shade(vertices,color),wallSurface});
}
function box(faces,toWorld,x1,x2,y1,y2,z1,z2,color) {
  if(x2-x1<.00001 || y2-y1<.00001 || z2-z1<.00001) return;
  const pointList=[
    [x1,y1,z1],[x2,y1,z1],[x2,y2,z1],[x1,y2,z1],
    [x1,y1,z2],[x2,y1,z2],[x2,y2,z2],[x1,y2,z2]
  ].map(p=>toWorld(...p));
  for(const indices of [[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]) {
    face(faces,indices.map(i=>pointList[i]),color);
  }
}
function floorWallMesh(faces,f) {
  const {profiles,joints}=wallProfiles(visibleWalls(f));
  const material=f.z<-.01?colors.lower:f.z>.01?colors.upper:colors.wall;
  const regions=[];
  const addRegion=(polygon,bottom,top)=>{
    if(top-bottom>wallJoinTolerance) regions.push(wallRegion(polygon,regions.length,f.z+bottom,f.z+top));
  };
  for(const profile of profiles) {
    const {w}=profile;
    const parts=w.openings.flatMap(openingParts);
    const recesses=lintelsVisible()?lintelRecesses(w):[];
    wallProfileSolids(profile,parts,wallHeight(w,f),
      (polygon,bottom,top)=>addWallAroundLintels(polygon,bottom,top,recesses,addRegion));
    wallOpeningMesh(faces,profile,f,parts);
  }
  for(const joint of joints) addRegion(joint.polygon,0,Math.min(...joint.walls.map(w=>wallHeight(w,f))));
  for(const region of regions) {
    const neighbors=regions.filter(other=>wallRegionsMeet(region,other));
    wallOuterFaces(faces,region,neighbors,material);
  }
  return joints;
}
function addWallAroundLintels(polygon,bottom,top,recesses,addRegion) {
  const intersecting=recesses.filter(e=>e.bottom<top && e.top>bottom);
  if(!intersecting.length) {addRegion(polygon,bottom,top);return;}
  const levels=[...new Set([bottom,top,...intersecting.flatMap(e=>[Math.max(e.bottom,bottom),Math.min(e.top,top)])])].sort((a,b)=>a-b);
  for(let i=1;i<levels.length;i++) {
    const low=levels[i-1],high=levels[i],middle=(low+high)/2;
    const holes=intersecting.filter(e=>e.bottom<middle && e.top>middle).map(e=>e.polygon);
    for(const piece of cutSlab([polygon],holes)) addRegion(piece,low,high);
  }
}
function wallOuterFaces(faces,region,neighbors,material) {
  const {polygon,bottom,top,index}=region,e=wallJoinTolerance;
  for(const [z,side] of [[bottom,-1],[top,1]]) {
    const covers=neighbors.filter(other=>{
      const near=side>0?other.bottom:other.top,far=side>0?other.top:other.bottom;
      return (near-z)*side<=e && ((far-z)*side>e || (index>other.index && Math.abs(far-z)<=e));
    });
    for(const piece of cutSlab([polygon],covers.map(other=>other.polygon))) {
      const start=piece.findIndex((p,i)=>Math.abs(turn(p,piece[(i+1)%piece.length],piece[(i+2)%piece.length]))>1e-9);
      if(start<0) continue;
      const vertices=piece.slice(start).concat(piece.slice(0,start)).map(p=>vertex(p.x,p.y,z));
      if(side<0) {
        const [a,b,c,...rest]=vertices;
        face(faces,[c,b,a,...rest.reverse()],material,true);
      } else face(faces,vertices,material,true);
    }
  }
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length],d=delta2(a,b);
    const covered=[];
    for(const other of neighbors) {
      if(other.top<=bottom+e || other.bottom>=top-e) continue;
      const span=wallEdgeOverlap(a,b,region,other);
      if(span) covered.push({span,other});
    }
    const cuts=[...new Set([0,1,...covered.flatMap(item=>item.span)])].sort((x,y)=>x-y);
    for(let j=1;j<cuts.length;j++) {
      const left=cuts[j-1],right=cuts[j],center=(left+right)/2;
      if(right-left<e) continue;
      const blocked=covered.filter(({span})=>center>span[0] && center<span[1])
        .map(({other})=>[other.bottom,other.top]);
      const p=offsetPoint(a,d,left),q=offsetPoint(a,d,right);
      for(const [low,high] of wallExposedIntervals(bottom,top,blocked)) {
        face(faces,[vertex(p.x,p.y,low),vertex(q.x,q.y,low),vertex(q.x,q.y,high),vertex(p.x,p.y,high)],material,true);
      }
    }
  }
}
function wallOpeningMesh(faces,profile,f,parts) {
  const toWorld=(x,y,z)=>{
    const p=profile.local(x,y);
    return vertex(p.x,p.y,z+f.z);
  };
  for(const {left:a,right:b,low,top:high,role,leaves,swing} of parts) {
    const bar=Math.min(.055,(b-a)/5,(high-low)/5);
    if(role==='sliding' || role==='pocket') {
      if(role==='pocket') {
        for(const y of [-profile.half,profile.half-.0125]) box(faces,toWorld,a,b,y,y+.0125,0,high,colors.upper);
      } else box(faces,toWorld,a+bar,b-bar,-.018,.018,.025,high-bar,colors.wood);
      continue;
    }
    if(role==='door') {
      const hingeAtEnd=doorHingeAtEnd({swing}),side=doorOpensRight({swing})?1:-1;
      const angle=hingeAtEnd?Math.PI-side*.58:side*.58;
      const hinge=hingeAtEnd?b-bar:a+bar;
      const leaf=(x,y,z)=>toWorld(hinge+x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle),z);
      box(faces,leaf,0,b-a-2*bar,-.018,.018,low+.025,high-bar,colors.wood);
      continue;
    }
    box(faces,toWorld,a,b,-.012,.012,low,high,colors.glass);
    const stiles=[a,b-bar];
    for(let i=1;i<leaves;i++) stiles.push(a+(b-a)*i/leaves-bar/2);
    for(const x of stiles) box(faces,toWorld,x,x+bar,-.028,.028,low,high,colors.frame);
    for(const z of [low,high-bar]) box(faces,toWorld,a,b,-.028,.028,z,z+bar,colors.frame);
  }
}
function turn(a,b,c) {return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);}
function hull(points) {
  const sorted=[...points].sort((a,b)=>a.x-b.x||a.y-b.y);
  function half(items) {
    const out=[];
    for (const p of items) {
      while(out.length>1 && turn(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    return out.slice(0,-1);
  }
  return half(sorted).concat(half(sorted.reverse()));
}
function polygonArea(points) {
  return points.reduce((area,p,i)=>area+turn(points[0],p,points[(i+1)%points.length])/2,0);
}
function wallCycles(sourceWalls) {
  const tolerance=1e-6;
  const nodes=new Map();
  const node=p=>{
    const key=Math.round(p.x/tolerance)+','+Math.round(p.y/tolerance);
    if(!nodes.has(key)) nodes.set(key,{p,neighbors:new Set(),visited:new Set()});
    return nodes.get(key);
  };
  const walls=sourceWalls.map(({a,b})=>({a,b,u:unit(a,b),length:distance(a,b),nodes:new Set([node(a),node(b)])}));
  const addOnWall=(wall,p)=>{
    const dx=p.x-wall.a.x,dy=p.y-wall.a.y;
    const along=dx*wall.u.x+dy*wall.u.y;
    if(along>=-tolerance && along<=wall.length+tolerance &&
      Math.abs(dx*wall.u.y-dy*wall.u.x)<tolerance) wall.nodes.add(node(p));
  };
  for(const [i,w] of walls.entries()) {
    for(let j=0;j<i;j++) {
      const v=walls[j];
      if(Math.max(w.a.x,w.b.x)+tolerance<Math.min(v.a.x,v.b.x) || Math.max(v.a.x,v.b.x)+tolerance<Math.min(w.a.x,w.b.x) ||
        Math.max(w.a.y,w.b.y)+tolerance<Math.min(v.a.y,v.b.y) || Math.max(v.a.y,v.b.y)+tolerance<Math.min(w.a.y,w.b.y)) continue;
      const intersection=routeLineIntersection(w.a,w.u,v.a,v.u);
      for(const p of intersection?[intersection]:[v.a,v.b]) addOnWall(w,p);
      for(const p of intersection?[intersection]:[w.a,w.b]) addOnWall(v,p);
    }
  }
  for(const wall of walls) {
    const along=({p})=>(p.x-wall.a.x)*wall.u.x+(p.y-wall.a.y)*wall.u.y;
    const list=[...wall.nodes].sort((a,b)=>along(a)-along(b));
    for(let i=1;i<list.length;i++) {
      list[i-1].neighbors.add(list[i]);
      list[i].neighbors.add(list[i-1]);
    }
  }
  for(const n of nodes.values()) {
    const angle=({p})=>Math.atan2(p.y-n.p.y,p.x-n.p.x);
    n.edges=[...n.neighbors].sort((a,b)=>angle(a)-angle(b));
  }
  const cycles=[];
  for(const start of nodes.values()) {
    for(const first of start.edges) {
      if(start.visited.has(first)) continue;
      const loop=[],indices=new Map();
      let from=start,to=first;
      while(!from.visited.has(to)) {
        from.visited.add(to);
        if(indices.has(from)) {
          const cycle=loop.splice(indices.get(from));
          for(const n of cycle) indices.delete(n);
          const polygon=cycle.map(n=>n.p);
          if(Math.abs(polygonArea(polygon))>tolerance) cycles.push(polygon);
        }
        indices.set(from,loop.length);
        loop.push(from);
        const edges=to.edges;
        [from,to]=[to,edges[(edges.indexOf(from)+edges.length-1)%edges.length]];
      }
      const polygon=loop.map(n=>n.p);
      if(polygon.length>=3 && Math.abs(polygonArea(polygon))>tolerance) cycles.push(polygon);
    }
  }
  return cycles;
}
function floorOutline(f) {
  let outline=[],largest=0;
  for(const loop of wallCycles(f.walls.filter(phaseVisible))) {
    const area=-polygonArea(loop);
    if(area>largest) {largest=area;outline=loop.slice().reverse();}
  }
  return outline;
}
function outlinePieces(outline) {
  if(!outline.length) return [];
  const polygon=outline.filter((p,i)=>Math.abs(turn(outline.at(i-1),p,outline[(i+1)%outline.length]))>1e-9);
  if(polygon.every((p,i)=>turn(polygon.at(i-1),p,polygon[(i+1)%polygon.length])>=0)) return [polygon];
  const pieces=[];
  while(polygon.length>3) {
    const ear=polygon.findIndex((b,i)=>{
      const a=polygon.at(i-1),c=polygon[(i+1)%polygon.length];
      return turn(a,b,c)>1e-9 && !polygon.some(p=>p!==a && p!==b && p!==c &&
        turn(a,b,p)>=-1e-9 && turn(b,c,p)>=-1e-9 && turn(c,a,p)>=-1e-9);
    });
    if(ear<0) return [];
    pieces.push([polygon.at(ear-1),polygon[ear],polygon[(ear+1)%polygon.length]]);
    polygon.splice(ear,1);
  }
  return [...pieces,polygon];
}
function prismMesh(faces,polygon,bottomZ,topZ,color) {
  const top=polygon.map(p=>vertex(p.x,p.y,topZ));
  const bottom=polygon.map(p=>vertex(p.x,p.y,bottomZ));
  // Find a non-collinear face origin for shading after clipping.
  const start=polygon.findIndex((p,i)=>Math.abs(turn(p,polygon[(i+1)%polygon.length],polygon[(i+2)%polygon.length]))>1e-9);
  if(start<0) return;
  face(faces,top.slice(start).concat(top.slice(0,start)),color);
  const split=(start+2)%bottom.length+1;
  face(faces,bottom.slice(split).concat(bottom.slice(0,split)).reverse(),color);
  for(let i=0;i<top.length;i++) {
    const n=(i+1)%top.length;
    face(faces,[bottom[i],bottom[n],top[n],top[i]],color);
  }
}
function clipPolygon(polygon,a,b,side) {
  const out=[];
  for(let i=0;i<polygon.length;i++) {
    const p=polygon[i],q=polygon[(i+1)%polygon.length];
    const u=turn(a,b,p)*side,v=turn(a,b,q)*side;
    if(u>=0) out.push(p);
    if((u<0 && v>0) || (u>0 && v<0)) {
      const ratio=u/(u-v);
      out.push(point(p.x+ratio*(q.x-p.x),p.y+ratio*(q.y-p.y)));
    }
  }
  return out.length>=3 && out.some((p,i)=>Math.abs(turn(p,out[(i+1)%out.length],out[(i+2)%out.length]))>1e-9)?out:[];
}
function subtractPolygon(polygon,hole) {
  const pieces=[];
  let inside=polygon;
  for(let i=0;i<hole.length;i++) {
    const a=hole[i],b=hole[(i+1)%hole.length];
    const outside=clipPolygon(inside,a,b,-1);
    if(outside.length) pieces.push(outside);
    inside=clipPolygon(inside,a,b,1);
    if(!inside.length) return [polygon];
  }
  return pieces;
}
function cutSlab(pieces,holes) {
  for(const hole of holes) pieces=pieces.flatMap(polygon=>subtractPolygon(polygon,hole));
  return pieces;
}
const defaultSlabThickness=.14;
function ceilingSlabs(f) {
  let bottom=ceilingLevel(f);
  const layers=ceilingLayers(f);
  if(!layers.length) {
    const above=nextFloor(f);
    // With no modeled thickness, a ceiling at the upper floor level shares its slab.
    if(above && Math.abs(above.z-bottom)<.001) {
      return [{bottom:above.z-defaultSlabThickness,top:above.z,color:colors.slab}];
    }
    const top=above && above.z>bottom?Math.min(bottom+defaultSlabThickness,above.z):bottom+defaultSlabThickness;
    return [{bottom,top,color:colors.slab}];
  }
  return layers.map((layer,i)=>{
    const top=bottom+layer.mm/1000;
    const slab={bottom,top,color:i%2?colors.upper:colors.slab};
    bottom=top;
    return slab;
  });
}
function slabPiecesMesh(faces,layers) {
  // Convex pieces and adjacent layers share faces inside the slab.
  const regions=layers.flatMap(({pieces,bottom,top,color})=>pieces.map(polygon=>({polygon,bottom,top,color})))
    .map(({polygon,bottom,top,color},i)=>({...wallRegion(polygon,i,bottom,top),color}));
  const first=faces.length;
  for(const region of regions) {
    wallOuterFaces(faces,region,regions.filter(other=>wallRegionsMeet(region,other)),region.color);
  }
  for(let i=first;i<faces.length;i++) faces[i].slabSurface=true;
}
function slabMesh(faces,f,outline,visibleOutlines,ceilings) {
  if(!outline.length) return;
  const incoming=incomingStairs(f).map(stairCorners);
  const matchingStacks=[...ceilings].filter(([lower,layers])=>lower.z<f.z && Math.abs(layers.at(-1).top-f.z)<.001)
    .flatMap(([lower])=>visibleOutlines.get(lower));
  const floorBottom=f.z-defaultSlabThickness;
  const basePieces=cutSlab(outline,[...incoming,...matchingStacks,...chimneyCuts(floorBottom,f.z)]);
  const outgoing=stairsOn(f).map(stairCorners);
  const layers=(ceilings.get(f)??[]).map(slab=>({...slab,
    pieces:cutSlab(outline,[...outgoing,...chimneyCuts(slab.bottom,slab.top)])}));
  slabPiecesMesh(faces,[{pieces:basePieces,bottom:floorBottom,top:f.z,color:colors.slab},...layers]);
}
function stairMesh(faces,s,f) {
  const {tread,riser,rise}=stairMetrics(s,f), u=unit(s.a,s.b), half=s.width/2;
  const toWorld=(x,y,z)=>vertex(s.a.x+u.x*x-u.y*y,s.a.y+u.y*x+u.x*y,z+f.z);
  for(let i=0;i<s.rises-1;i++) {
    const top=riser*(i+1);
    box(faces,toWorld,tread*i,tread*(i+1),-half,half,Math.max(0,top-riser-.14),top,colors.wood);
  }
  // Close the last riser against the upper landing.
  const end=(s.rises-1)*tread;
  box(faces,toWorld,end-Math.min(.015,tread/2),end,-half,half,rise-riser,rise,colors.wood);
}
function scene() {
  const floors=visibleFloors().filter(f=>f.walls.some(phaseVisible) || stairsOn(f).length || chimneysOn(f).length ||
    exteriorVisible() && (fencesOn(f).length || outdoorOn(f).length) || beamsVisible() && beamsOn(f).some(e=>phaseVisible(e) && beamLayout(e,f).segments.length));
  const showCeilings=$('showCeilings').checked;
  const signature=phaseView+':'+showCeilings+':'+beamsVisible()+':'+lintelsVisible()+':'+exteriorVisible()+':'+floors.map(f=>f.id).join(',');
  if(meshCache?.signature===signature && meshCache.project===project && meshCache.revision===meshRevision) return meshCache;
  const bounds={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
  const faces=[];
  const outlines=new Map(floors.map(f=>[f,outlinePieces(floorOutline(f))]));
  const ceilings=new Map(showCeilings?[...outlines].filter(([,outline])=>outline.length)
    .map(([f])=>[f,ceilingSlabs(f)]):[]);
  const include=(p,margin=0)=>{
    bounds.minX=Math.min(bounds.minX,p.x-margin);
    bounds.maxX=Math.max(bounds.maxX,p.x+margin);
    bounds.minY=Math.min(bounds.minY,p.y-margin);
    bounds.maxY=Math.max(bounds.maxY,p.y+margin);
  };
  for(const f of floors) {
    bounds.minZ=Math.min(bounds.minZ,f.z-defaultSlabThickness);
    bounds.maxZ=Math.max(bounds.maxZ,ceilings.get(f)?.at(-1).top??ceilingLevel(f));
    for(const e of visibleOutdoor(f)) {
      outdoorMesh(faces,e,f);
      for(const part of outdoorParts(e)) part.forEach(p=>include(p));
    }
    slabMesh(faces,f,outlines.get(f),outlines,ceilings);
    for(const s of stairsOn(f)) {
      stairMesh(faces,s,f);
      bounds.maxZ=Math.max(bounds.maxZ,stairMetrics(s,f).upstairs.z);
      stairCorners(s).forEach(p=>include(p));
    }
    for(const c of chimneysOn(f)) {
      chimneyMesh(faces,c,f);
      bounds.maxZ=Math.max(bounds.maxZ,f.z+chimneyHeight(c,f));
      chimneyOutline(c).forEach(p=>include(p));
    }
    for(const fence of visibleFences(f)) {
      fenceMesh(faces,fence,f);
      bounds.maxZ=Math.max(bounds.maxZ,f.z+fence.height);
      fenceOutline(fence).forEach(p=>include(p));
    }
    for(const joint of floorWallMesh(faces,f)) joint.polygon.forEach(p=>include(p));
    if(beamsVisible()) {
      for(const beam of beamsOn(f).filter(phaseVisible)) {
        const {bottom,top}=beamElevations(beam,f);
        const {segments}=beamLayout(beam,f);
        if(!segments.length) continue;
        for(const segment of segments) {
          structureMesh(faces,beam,segment.a,segment.b,bottom,'beam');
          stairCorners({...segment,width:beam.width}).forEach(p=>include(p));
        }
        bounds.minZ=Math.min(bounds.minZ,bottom);
        bounds.maxZ=Math.max(bounds.maxZ,top);
      }
    }
    if(lintelsVisible()) {
      for(const w of visibleWalls(f)) for(const o of w.openings) for(const e of lintelsOn(o).filter(phaseVisible)) {
        const [a,b]=lintelEnds(o,e,w);
        structureMesh(faces,e,a,b,f.z+lintelPosition(o,e).bottom,e.material);
      }
    }
    for(const w of f.walls.filter(phaseVisible)) {
      bounds.maxZ=Math.max(bounds.maxZ,f.z+wallHeight(w,f));
      for(const p of [w.a,w.b]) include(p,w.thickness/2);
    }
  }
  if(!floors.length) Object.assign(bounds,{minX:0,maxX:8,minY:0,maxY:6,minZ:0,maxZ:2});
  meshCache={signature,project,revision:meshRevision,faces,bounds};
  return meshCache;
}
let meshRevision=0;
function projection(w,h,b,zoom=camera.zoom,{x:panX=0,y:panY=0}={}) {
  const cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2,cz=(b.minZ+b.maxZ)/2;
  const rx=b.maxX-b.minX,ry=b.maxY-b.minY,rz=b.maxZ-b.minZ;
  const span=Math.max(3,Math.hypot(rx,ry,rz));
  const scale=Math.min(w*.85,h*.77)/span*zoom;
  const sin=Math.sin(camera.yaw),cos=Math.cos(camera.yaw),up=Math.sin(camera.pitch),down=Math.cos(camera.pitch);
  return {
    scale,
    project:([x,y,z])=>{
      const dx=x-cx,dy=y-cy,dz=z-cz, side=cos*dx+sin*dy,back=-sin*dx+cos*dy;
      return [w*.5+panX+side*scale,h*.5+panY+(back*up-dz*down)*scale,(back*down+dz*up)/(span*12)];
    }
  };
}
function gridLines(bounds) {
  const {minX,maxX,minY,maxY,minZ}=bounds;
  const span=Math.max(maxX-minX,maxY-minY);
  const step=Math.max(1,Math.ceil(span/25));
  const x0=Math.floor((minX-span*.48)/step)*step,x1=Math.ceil((maxX+span*.48)/step)*step;
  const y0=Math.floor((minY-span*.48)/step)*step,y1=Math.ceil((maxY+span*.48)/step)*step;
  const z=minZ-.06,lines=[];
  for(let x=x0;x<=x1;x+=step) lines.push([vertex(x,y0,z),vertex(x,y1,z)]);
  for(let y=y0;y<=y1;y+=step) lines.push([vertex(x0,y,z),vertex(x1,y,z)]);
  return lines;
}
function initGl(gl) {
  const program=gl.createProgram();
  const sources=[
    [gl.VERTEX_SHADER,`attribute vec3 position;
      attribute vec3 color;
      attribute vec3 surface;
      varying vec3 ink;
      varying mediump vec3 tile;
      void main() {
        gl_Position=vec4(position,1.0);
        ink=color;
        tile=surface;
      }`],
    [gl.FRAGMENT_SHADER,`precision mediump float;
      varying vec3 ink;
      varying mediump vec3 tile;
      uniform sampler2D drivewayTile;
      uniform sampler2D sidewalkTile;
      void main() {
        if(tile.z>1.5) gl_FragColor=texture2D(sidewalkTile,tile.xy);
        else if(tile.z>.5) gl_FragColor=texture2D(drivewayTile,tile.xy);
        else gl_FragColor=vec4(ink,1.0);
      }`]
  ];
  for(const [type,source] of sources) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(const [index,name] of ['position','color','surface'].entries()) {
    const attribute=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,36,index*12);
  }
  for(const [index,kind] of outdoorSurfaceKinds.entries()) {
    gl.activeTexture(gl.TEXTURE0+index);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,outdoorTile(kind));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program,kind+'Tile'),index);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  return program;
}
function drawGl(gl,w,h,faces,lines,tx,program,dpr,networkFaces=[]) {
  const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
  if(gl.canvas.width!==width || gl.canvas.height!==height) {gl.canvas.width=width;gl.canvas.height=height;}
  if(!program) program=initGl(gl);
  gl.viewport(0,0,width,height);
  gl.clearColor(...colors.ground,1);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const data=[];
  const components=9;
  function emit(v,c,u=0,t=0,material=0) {
    const [x,y,z]=v;
    data.push(x/w*2-1,1-y/h*2,-z,...c,u,t,material);
  }
  for(const line of lines) for(const v of line) emit(tx.project(v),colors.grid);
  const lineCount=data.length/components;
  function emitFaces(mesh) {
    for(const {vertices,color,outdoorSurface} of mesh) {
      const points=vertices.map(tx.project);
      const material=outdoorSurfaceKinds.indexOf(outdoorSurface)+1;
      const size=material?outdoorKinds[outdoorSurface].tileMeters:1;
      // Keep repeating UV coordinates near the face to preserve shader precision.
      const startU=Math.floor(vertices[0][0]/size),startV=Math.floor(vertices[0][1]/size);
      const emitVertex=i=>{
        if(material) emit(points[i],color,vertices[i][0]/size-startU,vertices[i][1]/size-startV,material);
        else emit(points[i],color);
      };
      for(let i=1;i<points.length-1;i++) {
        emitVertex(0);
        emitVertex(i);
        emitVertex(i+1);
      }
    }
  }
  emitFaces(faces);
  const networkStart=data.length/components;
  emitFaces(networkFaces);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
  gl.drawArrays(gl.LINES,0,lineCount);
  gl.drawArrays(gl.TRIANGLES,lineCount,networkStart-lineCount);
  if(networkFaces.length) {
    if($('showHiddenNetworks').checked) gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,networkStart,data.length/components-networkStart);
  }
  return program;
}
function rgb(color) {return 'rgb('+color.map(n=>Math.round(255*n)).join(',')+')';}
function drawModelFallback(context,w,h,faces,lines,tx,networkFaces=[]) {
  context.fillStyle=rgb(colors.ground);
  context.fillRect(0,0,w,h);
  context.strokeStyle=rgb(colors.grid);
  context.beginPath();
  for(const line of lines) {
    const [a,b]=line.map(tx.project);
    context.moveTo(a[0],a[1]);context.lineTo(b[0],b[1]);
  }
  context.stroke();
  if($('showHiddenNetworks').checked) {
    drawModelFaces(context,faces,tx);
    drawModelFaces(context,networkFaces,tx);
  } else drawModelFaces(context,faces.concat(networkFaces),tx);
}
function drawModelFaces(context,faces,tx) {
  const patterns=new Map();
  const projected=faces.flatMap(({vertices,color,wallSurface,slabSurface,outdoorSurface})=>{
    const points=vertices.map(tx.project);
    if(slabSurface) {
      const winding=points.reduce((sum,[x,y],i)=>{
        const [nextX,nextY]=points[(i+1)%points.length];
        return sum+x*nextY-nextX*y;
      },0);
      if(winding<=0) return [];
    }
    return [{points,color,wallSurface,outdoorSurface,z:vertices[0][2],depth:points.reduce((sum,p)=>sum+p[2],0)/points.length}];
  }).sort((a,b)=>a.depth-b.depth);
  for(const {points,color,wallSurface,outdoorSurface,z} of projected) {
    context.fillStyle=rgb(color);
    if(outdoorSurface) {
      const key=outdoorSurface+':'+z;
      if(!patterns.has(key)) {
        const size=outdoorKinds[outdoorSurface].tileMeters;
        patterns.set(key,outdoorPattern(context,outdoorSurface,tx.project(vertex(0,0,z)),
          tx.project(vertex(size,0,z)),tx.project(vertex(0,size,z))));
      }
      context.fillStyle=patterns.get(key);
    }
    context.beginPath();
    context.moveTo(points[0][0],points[0][1]);
    for(const p of points.slice(1)) context.lineTo(p[0],p[1]);
    context.closePath();
    // Canvas antialiases each polygon separately. Seal hairline gaps
    // between pieces of the same wall surface in the software renderer.
    if(wallSurface) {
      context.strokeStyle=context.fillStyle;
      context.lineWidth=1;
      context.lineJoin='round';
      context.stroke();
    }
    context.fill();
  }
}
let networkMeshCache;
function visibleNetworkMesh(floors,systems) {
  const signature=phaseView+':'+floors.map(f=>f.id).join(',')+':'+[...systems].join(',');
  if(networkMeshCache?.signature===signature && networkMeshCache.project===project && networkMeshCache.revision===meshRevision) return networkMeshCache;
  const faces=[],installations=[],bounds={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
  for(const f of floors) {
    for(const e of installationOn(f)) {
      if(!systems.has(e.system) || !phaseVisible(e)) continue;
      installations.push(e);
      installationMesh(faces,e,f);
    }
  }
  for(const {e,floor,end,target} of projectRouteLinks(project.floors)) {
    if(!systems.has(e.system) || !phaseVisible(e) || !phaseVisible(target.e)) continue;
    const [from,bend,to]=linkedRoutePath(e,floor,end,target);
    const radius=routeRadius(e),color=installationMeshColor(installationInk(e));
    if(floors.length===project.floors.length) {
      installationTube(faces,[from,bend],radius,color);
      installationTube(faces,[bend,to],radius,color);
      continue;
    }
    for(const f of floors) {
      if(f.z<floor.z || f.z>target.floor.z) continue;
      const lower=f===floor?from[2]:f.z,upper=f===target.floor?bend[2]:nextFloor(f).z;
      const min=Math.max(Math.min(from[2],bend[2]),Math.min(lower,upper));
      const max=Math.min(Math.max(from[2],bend[2]),Math.max(lower,upper));
      if(max-min>1e-9) installationTube(faces,[vertex(from[0],from[1],min),vertex(from[0],from[1],max)],radius,color);
      if(f===target.floor) installationTube(faces,[bend,to],radius,color);
    }
  }
  for(const {vertices} of faces) {
    for(const [x,y,z] of vertices) {
      bounds.minX=Math.min(bounds.minX,x);
      bounds.maxX=Math.max(bounds.maxX,x);
      bounds.minY=Math.min(bounds.minY,y);
      bounds.maxY=Math.max(bounds.maxY,y);
      bounds.minZ=Math.min(bounds.minZ,z);
      bounds.maxZ=Math.max(bounds.maxZ,z);
    }
  }
  networkMeshCache={signature,project,revision:meshRevision,faces,installations,bounds};
  return networkMeshCache;
}
function visibleModel() {
  const building=scene(),floors=visibleFloors();
  const systems=new Set(Object.keys(installationSystems).filter(networkVisible));
  const network=visibleNetworkMesh(floors,systems);
  const bounds=building.faces.length?{...building.bounds}:network.faces.length?{...network.bounds}:null;
  let fitted=bounds;
  if(building.faces.length && network.faces.length) {
    for(const axis of ['X','Y','Z']) {
      fitted['min'+axis]=Math.min(fitted['min'+axis],network.bounds['min'+axis]);
      fitted['max'+axis]=Math.max(fitted['max'+axis],network.bounds['max'+axis]);
    }
  }
  const annotations=floors.map(f=>({z:f.z,dimensions:visibleDimensions(f)})).filter(f=>f.dimensions.length);
  for(const f of annotations) {
    for(const p of f.dimensions.flatMap(d=>[d.a,d.b,...dimensionEnds(d)])) {
      fitted??={minX:p.x,maxX:p.x,minY:p.y,maxY:p.y,minZ:f.z,maxZ:f.z};
      fitted.minX=Math.min(fitted.minX,p.x);
      fitted.maxX=Math.max(fitted.maxX,p.x);
      fitted.minY=Math.min(fitted.minY,p.y);
      fitted.maxY=Math.max(fitted.maxY,p.y);
      fitted.minZ=Math.min(fitted.minZ,f.z);
      fitted.maxZ=Math.max(fitted.maxZ,f.z);
    }
  }
  const modelBounds=fitted??building.bounds,section=modelSection(modelBounds);
  const faces=section?clipModelFaces(building.faces,section.axis,section.limit):building.faces;
  const networkFaces=section?clipModelFaces(network.faces,section.axis,section.limit):network.faces;
  const visibleAnnotations=section?annotations.filter(f=>section.axis!==2 || f.z<=section.limit)
    .map(f=>({...f,dimensions:f.dimensions.filter(d=>section.axis===2 ||
      [d.a,d.b,...dimensionEnds(d)].every(p=>p[section.axis===0?'x':'y']<=section.limit))})):annotations;
  return {faces,networkFaces,installations:network.installations,bounds:modelBounds,annotations:visibleAnnotations};
}
function drawModelAnnotations(context,tx,annotations) {
  const planContext=ctx;
  ctx=context;
  try {
    for(const floor of annotations) {
      const p=({x,y})=>{
        const [screenX,screenY]=tx.project(vertex(x,y,floor.z));
        return point(screenX,screenY);
      };
      for(const d of floor.dimensions) dimension2d(d,{p});
    }
  } finally {
    ctx=planContext;
  }
}
function drawModel() {
  const w=viewport.clientWidth,h=viewport.clientHeight;
  if (!w || !h) return;
  const {faces,networkFaces,bounds,annotations}=visibleModel();
  const lines=gridLines(bounds),tx=projection(w,h,bounds,camera.zoom,camera);
  $('modelEmpty').hidden=faces.length>0 || networkFaces.length>0 || annotations.length>0;
  if(modelGl) glProgram=drawGl(modelGl,w,h,faces,lines,tx,glProgram,Math.min(devicePixelRatio||1,2),networkFaces);
  else if(modelCtx) {
    sizeCanvas(model,modelCtx);
    drawModelFallback(modelCtx,w,h,faces,lines,tx,networkFaces);
  }
  sizeCanvas(modelAnnotations,modelAnnotationContext);
  modelAnnotationContext.clearRect(0,0,w,h);
  drawModelAnnotations(modelAnnotationContext,tx,annotations);
}
model.onpointerdown=e=>{
  if(interaction || (e.button!==0 && e.button!==2)) return;
  interaction={id:e.pointerId,p:eventPoint(e,model),pan:e.button===2};
  model.setPointerCapture(e.pointerId);
  model.style.cursor='grabbing';
};
model.onpointermove=e=>{
  if(interaction?.id!==e.pointerId) return;
  const p=eventPoint(e,model);
  const dx=p.x-interaction.p.x,dy=p.y-interaction.p.y;
  if(interaction.pan) {
    camera.x+=dx;
    camera.y+=dy;
  } else {
    camera.yaw+=dx*.009;
    camera.pitch=clamp(camera.pitch+dy*.009,.09,Math.PI/2-.03);
  }
  interaction.p=p;
  requestDraw();
};
model.onpointerup=model.onpointercancel=model.onlostpointercapture=e=>{
  if(interaction?.id!==e.pointerId) return;
  interaction=null;model.style.cursor='grab';
};
model.addEventListener('webglcontextrestored',()=>{glProgram=null;requestDraw();});

hydrateIcons();
initInstallations();
initPrint();
$('savedProjects').onclick=projectsDialog;
$('showRooms').onclick=roomsDialog;
$('showUnderlay').onclick=underlayDialog;
$('reviewNetworks').onclick=networkReviewDialog;
$('showCircuits').onclick=circuitOverview;
$('showMaterials').onclick=materialDialog;
$('heatRoom').onclick=()=>setTool('roomHeat');
$('networkSnapMode').onchange=()=>{$('networkWallOffsetField').hidden=$('networkSnapMode').value!=='wall';};
$('modelSectionAxis').onchange=()=>{$('modelSectionSlider').hidden=!$('modelSectionAxis').value;requestDraw();};
$('modelSectionOffset').oninput=requestDraw;
$('phaseView').onchange=()=>{
  phaseView=$('phaseView').value;
  selection=null;
  tool='select';
  cancelDraft();
  resetPlan();
  renderProperties();
  refreshControls();
};
initWorkspaceStorage();
