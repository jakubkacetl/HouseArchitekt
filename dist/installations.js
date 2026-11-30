'use strict';

const electricalGroups={
  'Silnoproud':{
    cable:['Kabelová trasa','route'],panel:['Rozvaděč','point'],junction:['Krabice','point'],
    socket:['Zásuvka 230 V','point'],socketGroup:['Skupina zásuvek 230 V','point'],
    socketUsb:['Zásuvka 230 V + USB-C','point'],socketThreePhase:['Třífázová zásuvka 400 V','point'],
    wallbox:['Wallbox','point'],meterCabinet:['Elektroměrový rozvaděč','point'],
    hds:['Hlavní domovní skříň (HDS)','point']
  },
  'Spínače a osvětlení':{
    switch:['Jednopólový vypínač (1)','point'],switchSeries:['Sériový vypínač (5)','point'],
    switchTwoWay:['Střídavý přepínač (6)','point'],switchCross:['Křížový přepínač (7)','point'],
    switchTwoWayDouble:['Dvojitý střídavý přepínač (6+6)','point'],pushButton:['Tlačítko','point'],
    dimmer:['Stmívač','point'],blindSwitch:['Žaluziový ovladač','point'],
    light:['Svítidlo','point'],ledStrip:['LED pásek','route','#995a17']
  },
  'Data a slaboproud':{
    dataCable:['Datový kabel','route','#276783'],data:['Datová zásuvka RJ45','point','#276783'],
    dataDouble:['Dvojitá datová zásuvka RJ45','point','#276783'],tv:['Zásuvka TV/SAT','point','#276783'],
    wifi:['Přístupový bod Wi-Fi','point','#276783'],camera:['Kamera IP / PoE','point','#276783'],
    intercom:['Domovní videotelefon','point','#276783']
  },
  'Čidla a ovládání':{
    motion:['Pohybové čidlo PIR','point'],smoke:['Hlásič kouře','point'],
    thermostat:['Prostorový termostat','point'],smartPanel:['Ovládací panel chytré domácnosti','point']
  }
};
const electricalTypes=Object.assign({},...Object.values(electricalGroups));

const installationSystems={
  electricity:{label:'Elektro',color:'#8050a1',types:electricalTypes},
  water:{label:'Voda',color:'#14699e',types:{
    cold:['Studená voda','route'],hot:['Teplá voda','route','#b93258'],circulation:['Cirkulace teplé vody','route','#905171'],
    outlet:['Vývod vody','point'],valve:['Uzávěr vody','point'],riser:['Stoupačka vody','point']
  }},
  drain:{label:'Odpad',color:'#76513c',types:{
    sewer:['Odpadní potrubí','route'],fixture:['Napojení zařizovacího předmětu','point'],
    drain:['Podlahová vpusť','point'],riser:['Odpadní stoupačka','point'],cleanout:['Čisticí kus','point']
  }},
  gas:{label:'Plyn',color:'#826206',types:{
    gasPipe:['Plynové potrubí','route'],mainValve:['Hlavní uzávěr plynu (HUP)','point'],
    meter:['Plynoměr','point'],valve:['Uzávěr plynu','point'],
    appliance:['Připojení plynového spotřebiče','point'],riser:['Plynová stoupačka','point']
  }},
  radiator:{label:'Radiátory',color:'#a44119',types:{
    supply:['Přívod topení','route'],return:['Zpátečka topení','route','#545d9d'],
    radiator:['Radiátor','point'],manifold:['Rozdělovač radiátorů','point']
  }},
  underfloor:{label:'Podlahové topení',color:'#08766e',types:{
    zone:['Vytápěná plocha','area'],manifold:['Rozdělovač podlahového topení','point'],
    feed:['Přívod k rozdělovači','route'],return:['Zpátečka k rozdělovači','route','#545d9d']
  }}
};
const installationLayerInputs=new Map();
const heatingCategories=['radiator','underfloor'];
const installationToolGroup=system=>heatingCategories.includes(system)?'heating':system;
const circuitPalette={
  '#b52a3a':'Červená','#a44d11':'Oranžová','#806200':'Okrová','#377526':'Zelená',
  '#007978':'Tyrkysová','#1466ae':'Modrá','#4d53b0':'Indigová','#893c91':'Fialová',
  '#ad326b':'Růžová','#79503b':'Hnědá','#4b5b68':'Břidlicová'
};
const circuitKey=name=>name?.trim().toLocaleLowerCase('cs')??'';
function circuitColor(name) {
  const key=circuitKey(name),colors=project.circuitColors;
  return colors && Object.hasOwn(colors,key)?colors[key]:null;
}
function electricalCircuits() {
  const names=new Map();
  for(const floor of project.floors) {
    for(const e of installationOn(floor)) {
      if(e.system!=='electricity' || !circuitKey(e.circuit)) continue;
      const key=circuitKey(e.circuit);
      if(!names.has(key)) names.set(key,e.circuit.trim());
    }
  }
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'cs',{numeric:true}));
}
const installationInk=e=>(phaseOf(e)==='removed'?'#9e3b3b':null)??(e.system==='electricity'?circuitColor(e.circuit):null)??
  installationType(e)[2]??installationSystems[e.system].color;
const installationRouteDashes={return:[8,3,2,3],circulation:[8,3,2,3],dataCable:[5,4],ledStrip:[2,3],gasPipe:[12,4,3,4]};
const installationDash=e=>phaseOf(e)==='removed'?[5,4]:(installationRouteDashes[e.type]??[]);
const installationLineLabel=e=>e.system==='water'?{cold:'SV',hot:'TV',circulation:'C'}[e.type]??'':'';
let activeNetworkSystem='electricity',activeNetworkType='cable';
let activeElectricalCategory=Object.keys(electricalGroups)[0],activeHeatingSystem='radiator';
const networkVisible=system=>printProfession===null?installationLayerInputs.get(system).checked:
  system===printProfession || printProfession==='heating' && ['radiator','underfloor'].includes(system);
function revealInstallationLayer(system) {
  if(!networkVisible(system)) setDrawingLayer(system,installationLayerInputs.get(system),true);
}
const normalAngle=angle=>((angle%360)+360)%360;
const markerScale=zoom=>clamp(zoom**.7,.78,2.7);
const installationPoint=e=>!!e && installationType(e)?.[1]==='point';
const radiatorPoint=e=>e.system==='radiator' && e.type==='radiator';
const radiatorDefaults={length:1,depth:.15,watts:null};
const installationLimit=500;
const installationPointsMax=40;
const installationOn=f=>f.installations??[];
const routeEnds=['start','end'];
function installationRouteEntries(floors) {
  return floors.flatMap(floor=>installationOn(floor).filter(e=>installationType(e)[1]==='route').map(e=>({e,floor})));
}
function routeLinkTarget(e,floor,end,entries) {
  const ref=e[end+'Link'];
  if(!ref) return null;
  const target=entries.get(ref.id);
  return target && target.floor.z>floor.z && target.e.system===e.system?{...target,end:ref.end}:null;
}
function projectRouteLinks(floors) {
  const routes=installationRouteEntries(floors),entries=new Map(routes.map(entry=>[entry.e.id,entry]));
  return routes.flatMap(({e,floor})=>routeEnds.flatMap(end=>{
    const target=routeLinkTarget(e,floor,end,entries);
    return target?[{e,floor,end,target}]:[];
  }));
}
function removeInstallationReferences(ids) {
  for(const floor of project.floors) {
    for(const e of installationOn(floor)) {
      if(ids.has(e.manifoldId)) e.manifoldId=null;
      for(const end of routeEnds) if(ids.has(e[end+'Link']?.id)) e[end+'Link']=null;
    }
  }
}
const routeLength=points=>points.reduce((sum,p,i)=>sum+(i?distance(points[i-1],p):0),0);
const validArea=(a,b)=>validPoint(a) && validPoint(b) &&
  finite(Math.abs(a.x-b.x),.09999,80.00001) && finite(Math.abs(a.y-b.y),.09999,80.00001);

function installationType(entity) {
  if (!Object.hasOwn(installationSystems,entity.system)) return null;
  const types=installationSystems[entity.system].types;
  return Object.hasOwn(types,entity.type)?types[entity.type]:null;
}
const electricalMounts={recessed:'Ve zdi',surface:'Na zdi'};
function installationDrawingLabels(e) {
  const labels=e.system==='electricity'
    ?[e.circuit,e.mount?electricalMounts[e.mount].toLowerCase():'']:[];
  if(dimensionsVisible()) {
    if(e.system==='drain' && installationType(e)[1]==='route') {
      if(e.invert!=null) labels.push('dno '+elevation(e.invert)+' až '+elevation(e.invert-routeLength(e.points)*e.slope/100));
    } else if(e.mountHeight!=null) {
      labels.push('v. '+lengthText(e.mountHeight));
    }
  }
  return labels;
}
function circuitFields(e) {
  return '<label class="field wide">Označení okruhu nebo vedení<input name="circuit" maxlength="40" list="circuitNames" value="'+
    escapeHtml(e.circuit??'')+'"></label><datalist id="circuitNames">'+
    electricalCircuits().map(name=>'<option value="'+escapeHtml(name)+'"></option>').join('')+'</datalist>'+
    '<label class="field wide">Barva okruhu<select name="circuitColor" class="circuit-color"><option value="">Výchozí barva značky</option>'+
    Object.entries(circuitPalette).map(([value,label])=>'<option value="'+value+'">'+label+'</option>').join('')+
    '</select></label><p class="form-note wide">Barva platí pro všechny prvky se stejným označením v projektu.</p>';
}
function bindCircuitFields(form) {
  const name=form.elements.namedItem('circuit'),color=form.elements.namedItem('circuitColor');
  let key;
  const updateSwatch=()=>{color.style.borderInlineStartColor=color.value || '';};
  const update=()=>{
    const next=circuitKey(name.value);
    if(key===next) return;
    key=next;
    color.disabled=!key;
    color.value=circuitColor(name.value)??'';
    updateSwatch();
  };
  name.addEventListener('input',update);
  color.addEventListener('change',updateSwatch);
  update();
}
function saveCircuitColor(name,color) {
  const key=circuitKey(name);
  if(!key || (color||null)===circuitColor(name)) return;
  if(color) project.circuitColors={...project.circuitColors,[key]:color};
  else delete project.circuitColors[key];
}
function electricalMountField(e) {
  return '<label class="field wide">Montáž<select name="mount"><option value="">Neurčeno</option>'+
    Object.entries(electricalMounts).map(([value,label])=>'<option value="'+value+'"'+
      (e.mount===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
}
function networkDimensionSnap(p,f,scale,system) {
  const items=installationOn(f).filter(e=>e.system===system && phaseVisible(e)).reverse();
  const marker=installationPointAt(p,scale,items);
  if(marker) return marker.p;
  const routes=items.filter(e=>installationType(e)[1]==='route');
  let best=10/scale,snap=null;
  for(const route of routes) {
    const index=routeVertexAt(route,p,scale);
    if(index<0) continue;
    const vertex=route.points[index],d=distance(p,vertex);
    if(d<best) {best=d;snap=vertex;}
  }
  for(const e of items) {
    if(installationType(e)[1]!=='area') continue;
    for(const corner of [e.a,e.b,point(e.a.x,e.b.y),point(e.b.x,e.a.y)]) {
      const d=distance(p,corner);
      if(d<best) {best=d;snap=corner;}
    }
  }
  if(snap) return snap;
  for(const route of routes) {
    const hit=routeSegmentAt(route,p,best);
    if(hit) {best=hit.distance;snap=hit.point;}
  }
  return snap;
}
const wallSwitchTypes=new Set(['switch','switchSeries','switchTwoWay','switchCross','switchTwoWayDouble',
  'pushButton','dimmer','blindSwitch']);
const wallSwitch=e=>e.system==='electricity' && wallSwitchTypes.has(e.type);
function installationPlacementError(e,f) {
  if(e.fenceId) {
    const fence=fencesOn(f).find(item=>item.id===e.fenceId);
    return fence?fenceMountProblem(e,fence):'Vybraný úsek plotu se nepodařilo najít.';
  }
  if(!wallSwitch(e)) return '';
  const tolerance=1e-8;
  for(const w of f.walls) {
    const axis=unit(w.a,w.b),dx=e.p.x-w.a.x,dy=e.p.y-w.a.y;
    if(Math.abs(dy*axis.x-dx*axis.y)>w.thickness/2+tolerance) continue;
    const offset=dx*axis.x+dy*axis.y;
    if(w.openings.some(o=>Math.abs(offset-o.offset)<=o.width/2+tolerance)) {
      return 'Vypínač umísti mimo otvor okna nebo dveří.';
    }
  }
  return '';
}
const hasInstallationHeight=(system,shape)=>shape!=='route' || system!=='drain';
function validInstallation(e) {
  const type=e && installationType(e);
  if (!type || !validPhase(e) || typeof e.name!=='string' || e.name.length>80) return false;
  if(e.fenceId!=null && (!fenceMountable(e) || typeof e.fenceId!=='string' || !e.fenceId || e.fenceId.length>80)) return false;
  if(e.labelPosition!=null && (type[1]!=='route' || !validPoint(e.labelPosition))) return false;
  if(hasInstallationHeight(e.system,type[1]) && e.mountHeight!=null &&
    !finite(e.mountHeight,e.system==='electricity'?0:-500,e.system==='electricity'?20:500)) return false;
  if (e.system==='electricity') {
    if(e.circuit!=null && (typeof e.circuit!=='string' || e.circuit.length>40)) return false;
    if(e.mount!=null && !Object.hasOwn(electricalMounts,e.mount)) return false;
    if(e.type==='socketGroup' && (!Number.isInteger(e.count) || !finite(e.count,2,5))) return false;
  }
  if (type[1]!=='point' && e.size!=null && (!Number.isInteger(e.size) || !finite(e.size,1,2000))) return false;
  if (type[1]==='route') {
    return (e.record==null || validRouteRecord(e.record)) &&
      (e.materialType==null || typeof e.materialType==='string' && e.materialType.length<=80) && routeEnds.every(end=>{
      const ref=e[end+'Link'];
      return ref==null || typeof ref.id==='string' && ref.id.length>0 && ref.id.length<=80 && routeEnds.includes(ref.end);
    }) && Array.isArray(e.points) && (e.pointHeights==null || Array.isArray(e.pointHeights) &&
      e.pointHeights.length===e.points.length && e.pointHeights.every(z=>z==null || finite(z,-500,500))) &&
      e.points.length>=2 && e.points.length<=installationPointsMax &&
      e.points.every((p,i)=>validPoint(p) && (!i || distance(e.points[i-1],p)>=.01999)) &&
      (e.system!=='drain' || finite(e.slope,0,100) && (e.invert==null || finite(e.invert,-500,500)));
  }
  if (type[1]==='area') {
    return validArea(e.a,e.b) && (e.roomAnchor==null || validPoint(e.roomAnchor)) &&
      (e.exclusions==null || e.roomAnchor && Array.isArray(e.exclusions) && e.exclusions.length<=30 &&
        e.exclusions.every(rect=>rect && validArea(rect.a,rect.b))) && Number.isInteger(e.spacing) && finite(e.spacing,50,500) &&
      finite(e.limit,1,1000) && finite(e.leads,0,1000) && ['x','y'].includes(e.direction) &&
      (e.manifoldId==null || typeof e.manifoldId==='string' && e.manifoldId.length>0 && e.manifoldId.length<=80);
  }
  return validPoint(e.p) && (e.angle==null || finite(e.angle,0,360)) && (!radiatorPoint(e) ||
    finite(e.length,.05,20) && finite(e.depth,.03,5) && finite(e.angle,0,360) &&
    (e.watts==null || Number.isInteger(e.watts) && finite(e.watts,1,100000)));
}
const heatingManifolds=f=>installationOn(f).filter(e=>e.system==='underfloor' && e.type==='manifold');
const heatingManifold=(e,f)=>e.manifoldId?heatingManifolds(f).find(item=>item.id===e.manifoldId):null;
function heatingCoordinates(e,along,across) {
  const x=Math.min(e.a.x,e.b.x),y=Math.min(e.a.y,e.b.y);
  return e.direction==='x'?point(x+along,y+across):point(x+across,y+along);
}
function heatingLoops(e,manifold=null,f=null) {
  if(e.roomAnchor && f) return heatingRoomLayout(e,f,manifold);
  const width=Math.abs(e.b.x-e.a.x),height=Math.abs(e.b.y-e.a.y);
  const [run,across]=e.direction==='x'?[width,height]:[height,width];
  const rows=Math.max(1,Math.ceil(across/(e.spacing/1000)-1e-9));
  const step=across/rows;
  const radius=rows===1?Math.min(step/2,run/4):step/2;
  const straight=run-2*radius;
  if (straight<=0) return {error:'Plocha je v zadaném směru příliš krátká pro oblouky. Změň směr nebo rozteč.'};
  const turnLength=Math.PI*radius;
  const layout={area:width*height,run,step,radius};
  if(manifold) return modeledHeatingLoops(e,layout,rows,straight,turnLength,manifold);
  const maxRows=Math.floor((e.limit-e.leads+turnLength+1e-9)/(straight+turnLength));
  if (maxRows<1) return {error:'Do limitu se nevejde ani jedna řada s přívody. Změň směr, rozděl plochu nebo uprav zadané délky.'};
  const count=Math.ceil(rows/maxRows), perLoop=Math.floor(rows/count), remainder=rows%count;
  let first=0;
  const loops=Array.from({length:count},(_,i)=>{
    const lines=perLoop+(i<remainder?1:0);
    const inArea=lines*straight+(lines-1)*turnLength;
    const loop={first,lines,inArea,total:inArea+e.leads};
    first+=lines;
    return loop;
  });
  return {...layout,loops};
}
function modeledHeatingLoops(e,layout,rows,straight,turnLength,manifold) {
  const {run,radius,step}=layout;
  const zoneZ=e.mountHeight??defaultInstallationElevation(e,'area');
  const manifoldZ=manifold.mountHeight??defaultInstallationElevation(manifold,'point');
  const rise=Math.abs(manifoldZ-zoneZ);
  const leadLength=p=>Math.abs(p.x-manifold.p.x)+Math.abs(p.y-manifold.p.y)+rise;
  const leadPath=p=>[vertex(p.x,p.y,zoneZ),vertex(manifold.p.x,p.y,zoneZ),
    vertex(manifold.p.x,manifold.p.y,zoneZ),vertex(manifold.p.x,manifold.p.y,manifoldZ)];
  const left=Array.from({length:rows},(_,i)=>heatingCoordinates(e,radius,(i+.5)*step));
  const right=left.map((_,i)=>heatingCoordinates(e,run-radius,(i+.5)*step));
  const leftLengths=left.map(leadLength),rightLengths=right.map(leadLength);
  const maxRows=Math.floor((e.limit+turnLength+1e-9)/(straight+turnLength));
  const count=Array(rows+1).fill(Infinity),next=[];
  count[rows]=0;
  for(let first=rows-1;first>=0;first--) {
    for(let lines=Math.min(maxRows,rows-first);lines>=1;lines--) {
      const last=first+lines-1,candidate=count[last+1]+1;
      if(candidate>=count[first]) continue;
      const inArea=lines*straight+(lines-1)*turnLength;
      const total=inArea+leftLengths[first]+(lines%2?rightLengths[last]:leftLengths[last]);
      if(total>e.limit+1e-9) continue;
      count[first]=candidate;
      next[first]={first,lines,inArea,total};
      if(candidate===1) break;
    }
  }
  if(!next[0]) return {error:'Plochu nelze rozdělit na smyčky v zadaném limitu včetně vedení k rozdělovači.'};
  const loops=[];
  for(let i=0;i<rows;) {
    const loop=next[i],last=i+loop.lines-1;
    loops.push({...loop,leads:[leadPath(left[i]),leadPath(loop.lines%2?right[last]:left[last])]});
    i=last+1;
  }
  return {...layout,loops};
}
function installationMarkup(title,fields,summary='') {
  return '<strong class="inspector-title">'+escapeHtml(title)+'</strong><form id="installationForm">'+fields+summary+
    '<p class="form-error" id="installationError" role="alert"></p><div class="form-actions">'+
    '<button class="primary">Použít</button><button type="button" id="deleteInstallation" class="danger">Smazat</button></div></form>';
}
function installationOptional(name,label,value,min,max,step=1,wide=false) {
  return '<label class="field'+(wide?' wide':'')+'">'+label+'<input type="number" name="'+name+'" value="'+(value??'')+
    '" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
}
function installationCoordinates(prefix,p,label) {
  return lengthField(prefix+'x','X '+label,p.x,-1000,1000)+
    lengthField(prefix+'y','Y '+label,p.y,-1000,1000);
}
function routeSegments(points) {
  return points.slice(1).map((p,i)=>{
    const dx=p.x-points[i].x,dy=p.y-points[i].y;
    const axis=Math.abs(dy)<1e-9?'x':Math.abs(dx)<1e-9?'y':null;
    return {dx,dy,axis};
  });
}
function routeSegmentFields(points) {
  return routeSegments(points).map(({dx,dy,axis},i)=>{
    const label=(i+1)+'. úsek';
    if(axis) {
      const distance=axis==='x'?dx:dy;
      const direction=axis==='x'?(distance>0?'doprava':'doleva'):(distance>0?'dolů':'nahoru');
      return grid(lengthField('segment'+i,label+' '+direction,Math.abs(distance),.02,2000,true));
    }
    return '<div class="route-segment-title">'+label+' šikmo</div>'+
      grid(lengthField('segment'+i+'x','Vodorovně',dx,-2000,2000)+
        lengthField('segment'+i+'y','Svisle',dy,-2000,2000));
  }).join('');
}
function readRouteSegments(points,data) {
  const change=(key,original)=>{
    const entered=Number(data.get(key));
    return entered===toMillimeters(original)?0:fromMillimeters(entered)-original;
  };
  let x=0,y=0;
  const next=[points[0]];
  routeSegments(points).forEach(({dx,dy,axis},i)=>{
    const key='segment'+i;
    x+=axis==='x'?Math.sign(dx)*change(key,Math.abs(dx)):axis==='y'?0:change(key+'x',dx);
    y+=axis==='y'?Math.sign(dy)*change(key,Math.abs(dy)):axis==='x'?0:change(key+'y',dy);
    const original=points[i+1];
    next.push(x===0 && y===0?original:point(original.x+x,original.y+y));
  });
  return next;
}
function appendInstallationTypeOptions(select,system,shape) {
  const options=types=>Object.entries(types).filter(([,item])=>item[1]===shape)
    .map(([key,item])=>new Option(item[0],key));
  if (system!=='electricity') {
    select.replaceChildren(...options(installationSystems[system].types));
    return;
  }
  const groups=[];
  for(const [label,types] of Object.entries(electricalGroups)) {
    const entries=options(types);
    if(!entries.length) continue;
    const group=document.createElement('optgroup');
    group.label=label;
    group.append(...entries);
    groups.push(group);
  }
  select.replaceChildren(...groups);
}
function installationRead(e,form) {
  const data=new FormData(form),value=key=>Number(data.get(key)),
    optional=key=>{const raw=data.get(key);return raw==null || raw===''?null:Number(raw);};
  const name=data.get('name').trim();
  const shape=installationType(e)[1];
  if (shape==='area') return {...e,name,phase:data.get('phase'),mountHeight:readLength(data,'mountHeight'),size:optional('size'),a:e.roomAnchor?e.a:readPoint(data,'a'),b:e.roomAnchor?e.b:readPoint(data,'b'),
    spacing:value('spacing'),limit:readLength(data,'limit'),leads:readLength(data,'leads')??e.leads,
    manifoldId:data.get('manifoldId')||null,direction:data.get('direction')};
  const type=data.get('installationKind')??e.type;
  const electrical=e.system==='electricity'
    ?{circuit:data.get('circuit').trim(),mount:data.get('mount')||null}
    :{};
  const height=hasInstallationHeight(e.system,shape)?{mountHeight:readLength(data,'mountHeight')}:{};
  if (shape==='route') {
    const next={...e,name,phase:data.get('phase'),materialType:data.get('materialType').trim(),type,...electrical,...height,points:readRouteSegments(e.points,data)};
    next.size=optional('size');
    const heights=e.points.map((_,i)=>readLength(data,'height'+i));
    next.pointHeights=heights.some(z=>z!=null)?heights:null;
    for(const end of routeEnds) {
      const encoded=data.get(end+'Link');
      const link=encoded?JSON.parse(encoded):null;
      next[end+'Link']=link?{id:link[0],end:link[1]}:null;
    }
    if(e.system==='drain') Object.assign(next,{slope:value('slope'),invert:readLength(data,'invert')});
    return next;
  }
  const next={...e,name,phase:data.get('phase'),type,...electrical,...height,p:readPoint(data,'p'),angle:normalAngle(value('angle'))};
  if(e.system==='electricity') {
    next.count=next.type==='socketGroup'?value('count'):null;
  }
  if(e.fenceId) {
    const positionChanged=next.p.x!==fromMillimeters(toMillimeters(e.p.x)) || next.p.y!==fromMillimeters(toMillimeters(e.p.y));
    if(data.has('fenceMounted')) {
      const placement=positionChanged?fenceDevicePlacement(e,next.p,getFloor(),Infinity,false):{p:e.p,fenceId:e.fenceId};
      Object.assign(next,placement);
    } else next.fenceId=null;
  }
  if(radiatorPoint(next)) {
    Object.assign(next,{length:readLength(data,'length'),depth:readLength(data,'depth'),watts:optional('watts')});
  }
  return next;
}
function installationSummary(e) {
  const shape=installationType(e)[1];
  if (shape==='route') {
    const length=routeLength(e.points);
    const floor=getFloor(),path=installationRoutePath(e,floor.z);
    const spatial=spatialLength(routeWithDeviceDrops(e,floor,path));
    const rows=[['Délka v půdorysu',lengthText(length)],['Délka ve 3D včetně napojení prvků',lengthText(spatial)]];
    const entries=new Map(installationRouteEntries(project.floors).map(entry=>[entry.e.id,entry]));
    let linkedLength=0;
    for(const end of routeEnds) {
      const target=routeLinkTarget(e,floor,end,entries);
      if(target) linkedLength+=spatialLength(linkedRoutePath(e,floor,end,target));
    }
    if(linkedLength>0) rows.push(['Propojení do vyšších podlaží',lengthText(linkedLength)],['Celková délka',lengthText(spatial+linkedLength)]);
    if (e.system==='drain') {
      const fall=path[0][2]-path.at(-1)[2];
      rows.push(['Pokles osy po směru trasy',lengthText(fall)]);
      if(e.invert!=null || e.pointHeights?.at(-1)!=null) rows.push(['Dno na konci',elevation(path.at(-1)[2]-floor.z-drainAxisOffset(e))]);
    }
    return levelList(rows);
  }
  const result=heatingLoops(e,heatingManifold(e,getFloor()),getFloor());
  if (result.error) return '<p class="form-error">'+result.error+'</p>';
  const total=result.loops.reduce((sum,loop)=>sum+loop.total,0);
  return levelList([['Vytápěná plocha',digits.format(result.area)+' m²'],['Skutečná rozteč',digits.format(result.step*1000)+' mm'],
    ['Počet smyček',result.loops.length],['Celkem včetně přívodů',lengthText(total)]])+
    '<details class="loop-details"><summary>Délky jednotlivých smyček</summary><ol>'+
    result.loops.map(loop=>'<li>'+lengthText(loop.total)+' <small>('+lengthText(loop.inArea)+' v ploše)</small></li>').join('')+
    '</ol></details>';
}
function routeLinkFields(e,floor) {
  const entries=installationRouteEntries(project.floors.filter(f=>f.z>floor.z))
    .filter(({e:other})=>other.system===e.system);
  const incoming=projectRouteLinks(project.floors).filter(link=>link.target.e.id===e.id)
    .map(({e:route,floor:source,target})=>[source.name,route.name||installationType(route)[0],
      target.end==='start'?'na začátek':'na konec'].join(' · '));
  if(!entries.length && !incoming.length) return '';
  const controls=entries.length?routeEnds.map(end=>{
    const ref=e[end+'Link'],p=e.points[endpointIndex(e,end)];
    const options=entries.flatMap(({e:other,floor:target})=>routeEnds.map(to=>{
      const q=other.points[endpointIndex(other,to)];
      const value=escapeHtml(JSON.stringify([other.id,to]));
      const name=[target.name,other.circuit,other.name||installationType(other)[0],
        to==='start'?'začátek':'konec',lengthText(distance(p,q))+' v půdorysu'].filter(Boolean).join(' · ');
      const selected=ref?.id===other.id && ref.end===to;
      const sameCircuit=!!e.circuit && circuitKey(e.circuit)===circuitKey(other.circuit);
      return {sameCircuit,distance:distance(p,q),html:'<option value="'+value+'"'+(selected?' selected':'')+'>'+escapeHtml(name)+'</option>'};
    })).sort((a,b)=>Number(b.sameCircuit)-Number(a.sameCircuit) || a.distance-b.distance);
    return '<label class="field wide">'+(end==='start'?'Pokračování ze začátku':'Pokračování z konce')+
      '<select name="'+end+'Link"><option value="">Bez propojení</option>'+options.map(o=>o.html).join('')+'</select></label>';
  }):[];
  const help=entries.length?'<p class="form-note">Vyber začátek nebo konec trasy ve vyšším podlaží. Při odlišné poloze se přidá vodorovný úsek u horního konce.</p>':'';
  const sources=incoming.map(name=>'<p class="form-note">Příchozí trasa · '+escapeHtml(name)+'</p>').join('');
  return '<details class="route-points"><summary>Propojení podlaží</summary>'+grid(controls.join(''))+help+sources+'</details>';
}
function renderInstallationProperties(e) {
  const [title,shape]=installationType(e);
  const otherTypes=Object.values(installationSystems[e.system].types).filter(type=>type[1]===shape).length>1;
  let fields=grid('<label class="field wide">Popis<input name="name" maxlength="80" value="'+escapeHtml(e.name)+'"></label>'+phaseFields(e));
  if(otherTypes) fields+=grid('<label class="field wide">Typ prvku<select name="installationKind"></select></label>');
  if(e.system==='electricity') {
    fields+=grid(circuitFields(e)+electricalMountField(e));
  }
  if(hasInstallationHeight(e.system,shape)) {
    const electrical=e.system==='electricity';
    const label=shape==='area'?'Výška smyčky vůči podlaze':electrical
      ?(shape==='route'?'Výchozí výška trasy nad podlahou':'Výška středu nad podlahou')
      :(shape==='point'?'Výška středu vůči podlaze':'Výška osy potrubí vůči podlaze');
    fields+=grid(lengthField('mountHeight',label,e.mountHeight,electrical?0:-500,electrical?20:500,true,{optional:true}));
  }
  if (shape==='area') {
    fields+=grid(installationOptional('size','Vnější průměr potrubí smyček (mm)',e.size,1,2000)+(e.roomAnchor?'':installationCoordinates('a',e.a,'prvního rohu')+installationCoordinates('b',e.b,'druhého rohu'))+
      numberField('spacing','Rozteč nejvýše (mm)',e.spacing,50,500,false,1)+
      lengthField('limit','Limit smyčky',e.limit,1,1000)+
      '<label class="field wide">Rozdělovač<select name="manifoldId"><option value="">Ručně zadaná délka přívodů</option>'+
      heatingManifolds(getFloor()).map(m=>'<option value="'+escapeHtml(m.id)+'"'+(m.id===e.manifoldId?' selected':'')+'>'+
        escapeHtml(m.name||'Rozdělovač · '+lengthText(m.p.x)+' / '+lengthText(m.p.y))+'</option>').join('')+'</select></label>'+
      lengthField('leads','Přívod a zpátečka na smyčku dohromady',e.leads,0,1000,true)+
      '<label class="field wide">Směr řad<select name="direction"><option value="x"'+(e.direction==='x'?' selected':'')+
      '>Podél X</option><option value="y"'+(e.direction==='y'?' selected':'')+'>Podél Y</option></select></label>');
  } else if (shape==='route') {
    let measurements='<label class="field wide">Typ kabelu nebo potrubí<input name="materialType" maxlength="80" value="'+escapeHtml(e.materialType??'')+'"></label>'+installationOptional('size',e.system==='drain'?'Jmenovitá světlost (DN)':
      e.system==='electricity'?'Průměr kabelu (mm)':'Průměr (mm)',e.size,1,2000);
    if (e.system==='drain') measurements+=numberField('slope','Spád (%)',e.slope,0,100)+
      lengthField('invert','Dno na začátku vůči podlaze',e.invert,-500,500,false,{optional:true});
    if (measurements) fields+=grid(measurements);
    fields+='<details class="route-points"><summary>Rozměry úseků trasy</summary>'+
      routeSegmentFields(e.points)+
      '<p class="form-note">Rozměry jsou postupně od začátku trasy. Změna posune navazující body. U šikmého úseku znamená záporná hodnota směr doleva nebo nahoru.</p></details>';
    fields+='<details id="routePointHeights" class="route-points"><summary>Výšky bodů trasy</summary>'+
      grid(e.points.map((_,i)=>lengthField('height'+i,'Bod '+(i+1)+' · osa vůči podlaze',
        e.pointHeights?.[i],-500,500,true,{optional:true})).join(''))+
      '<p class="form-note">Prázdné pole použije výchozí výšku trasy nebo spád. Výška se měří od podlahy tohoto podlaží.</p></details>'+
      routeLinkFields(e,getFloor());
  } else {
    let pointFields=installationCoordinates('p',e.p,'polohy')+numberField('angle','Natočení (°)',e.angle??0,0,360,false,.1);
    if(e.system==='electricity') pointFields+=numberField('count','Počet zásuvek',e.count??2,2,5,false,1);
    if (e.system==='radiator') pointFields+=lengthField('length','Délka',e.length??radiatorDefaults.length,.05,20)+
      lengthField('depth','Hloubka',e.depth??radiatorDefaults.depth,.03,5)+
      installationOptional('watts','Zadaný výkon (W)',e.watts,1,100000);
    if(e.fenceId) pointFields+='<label class="toolbar-check wide"><input name="fenceMounted" type="checkbox" checked> Připevněno k plotu</label>';
    fields+=grid(pointFields);
  }
  const hasSummary=shape==='area' || shape==='route';
  const note=shape==='route'?'<p class="form-note">Ve Výběru (V) posuneš tažením celý úsek. Pravým kliknutím na trasu vložíš bod. Tažením podél krajního úseku upravíš jeho délku. Čtvercové konce lze přetáhnout samostatně.</p>':
    installationPoint(e)?'<p class="form-note">Kruhový úchyt přichytává k násobkům 90°. Shift při tažení drží kroky po 90°, Ctrl nebo ⌘ umožní volný úhel. R otočí prvek o 90°.</p>':'';
  const reference=shape==='route'?routeReferencesOn(getFloor()).get(e.id):null;
  $('properties').innerHTML=installationMarkup(reference?reference.code+' · '+title:title,fields,(hasSummary?'<div id="installationSummary"></div>':'')+note);
  const f=getFloor(),form=$('installationForm');
  if(shape==='route') {
    form.insertAdjacentHTML('afterend','<div class="form-actions"><button class="secondary" type="button" id="routeRecord">Skutečné provedení'+
      (e.record?.photo?' · foto':'')+'</button></div>');
    $('routeRecord').onclick=()=>routeRecordDialog(e,f);
    const labelHelp='<p class="form-note">V půdorysu přetáhni kód trasy na volné místo. Poloha se použije i v PDF.</p>';
    const reset=e.labelPosition?'<button class="secondary" type="button" id="resetRouteLabel">Automatická poloha značky</button>':'';
    form.insertAdjacentHTML('afterend','<div class="form-actions">'+labelHelp+reset+'</div>');
    if(e.labelPosition) $('resetRouteLabel').onclick=()=>commit(()=>{delete e.labelPosition;});
  }
  if(shape==='area' && e.roomAnchor) {
    form.insertAdjacentHTML('afterend','<div class="form-actions"><button id="addHeatExclusion" class="secondary" type="button">Vyznačit výluku</button>'+
      ((e.exclusions?.length??0)?'<button id="removeHeatExclusion" class="secondary" type="button">Odebrat poslední výluku ('+e.exclusions.length+')</button>':'')+'</div>');
    $('addHeatExclusion').onclick=()=>setTool('heatExclusion');
    if($('removeHeatExclusion')) $('removeHeatExclusion').onclick=()=>commit(()=>{e.exclusions.pop();});
  }
  if(e.system==='electricity') bindCircuitFields(form);
  if(otherTypes) {
    const type=form.elements.namedItem('installationKind');
    appendInstallationTypeOptions(type,e.system,shape);
    type.value=e.type;
    const updateSpecificFields=()=>{
      for(const [name,kind] of Object.entries({count:'socketGroup',length:'radiator',depth:'radiator',watts:'radiator'})) {
        const field=form.elements.namedItem(name);
        if(!field) continue;
        field.disabled=type.value!==kind;
        field.closest('label').hidden=field.disabled;
      }
    };
    type.onchange=updateSpecificFields;
    updateSpecificFields();
  }
  const update=()=>{
    const next=installationRead(e,form);
    if (validInstallation(next)) {
      const expanded=$('installationSummary').querySelector('details')?.open;
      $('installationSummary').innerHTML=installationSummary(next);
      if (expanded && $('installationSummary').querySelector('details')) $('installationSummary').querySelector('details').open=true;
    } else $('installationSummary').innerHTML='';
  };
  if(shape==='area') {
    const manifold=form.elements.namedItem('manifoldId'),leads=form.elements.namedItem('leads');
    const sync=()=>{
      leads.disabled=!!manifold.value;
      leads.closest('label').hidden=leads.disabled;
    };
    manifold.onchange=sync;
    sync();
  }
  if(shape==='route') $('routePointHeights').ontoggle=requestDraw;
  if (hasSummary) {form.addEventListener('input',update);update();}
  form.onsubmit=event=>{
    event.preventDefault();
    const next=installationRead(e,form);
    if(!validInstallation(next)) {
      $('installationError').textContent=shape==='area'?'Rozměry plochy musí být mezi 100 až 80 000 mm.':
        shape==='route'?'Úsek musí mít alespoň 20 mm a celá trasa musí zůstat v rozsahu výkresu.':'Zkontroluj souřadnice a rozměry prvku.';
      return;
    }
    if(shape==='point' && next.p.x===round(e.p.x,.001) && next.p.y===round(e.p.y,.001)) next.p=e.p;
    const moved=shape==='point' && distance(e.p,next.p)>1e-7;
    if(next.fenceId || wallSwitch(next)) {
      if(next.fenceId || moved || !wallSwitch(e)) {
        const error=installationPlacementError(next,getFloor());
        if(error) {$('installationError').textContent=error;return;}
      }
    }
    const routes=moved?moveConnectedRoutes(e,next.p,getFloor()):[];
    if(routes.some(([route,points])=>!validInstallation({...route,points}))) {
      $('installationError').textContent='Připojená trasa musí mít úseky dlouhé alespoň 20 mm a zůstat v rozsahu výkresu.';
      return;
    }
    const color=form.elements.namedItem('circuitColor')?.value;
    commit(()=>{
      if(e.system==='electricity') saveCircuitColor(next.circuit,color);
      Object.assign(e,next);
      if(!phaseVisible(e)) selection=null;
      for(const [route,points] of routes) route.points=points;
    });
  };
  $('deleteInstallation').onclick=deleteSelection;
}

// A cached copy of the previous page used a different ID for the same control.
const installationCategorySelect=()=>$('electricalCategory')??$('installationCategory');

function initInstallations() {
  const category=installationCategorySelect();
  function showPaletteAfterSelection() {
    selection=null;
    setTool('select');
    renderProperties();
  }
  const toolGroups=Object.entries(installationSystems).filter(([key])=>installationToolGroup(key)===key);
  toolGroups.push(['heating',{label:'Topení',color:installationSystems.radiator.color}]);
  for(const [key,item] of toolGroups) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.system=key;
    button.style.setProperty('--network-color',item.color);
    button.setAttribute('aria-controls','installationTools');
    button.textContent=item.label;
    button.onclick=()=>{
      const system=key==='heating'?activeHeatingSystem:key;
      if(system===activeNetworkSystem && view==='2d' && (draft || !selection)) return;
      setInstallationSystem(system);
      revealInstallationLayer(system);
      showPaletteAfterSelection();
    };
    $('networkTools').append(button);
  }
  for(const [key,item] of Object.entries(installationSystems)) {
    const label=document.createElement('label');
    label.className='installation-layer';
    label.style.setProperty('--layer-color',item.color);
    label.innerHTML='<input type="checkbox"><span>'+item.label+'</span>';
    const input=label.firstElementChild;
    input.checked=drawingLayers[key]!==false;
    input.onchange=()=>changeDrawingLayer(key,input);
    installationLayerInputs.set(key,input);
    $('installationLayers').append(label);
  }
  category.onchange=()=>{
    const value=category.value;
    if(activeNetworkSystem==='electricity') {
      if(!Object.hasOwn(electricalGroups,value)) return;
      activeElectricalCategory=value;
      renderInstallationPalette();
    } else {
      if(installationToolGroup(activeNetworkSystem)!=='heating' || !heatingCategories.includes(value)) return;
      setInstallationSystem(value);
      revealInstallationLayer(activeNetworkSystem);
    }
    showPaletteAfterSelection();
  };
  $('socketGroupCount').onchange=$('installationAngle').onchange=requestDraw;
  $('finishRoute').onclick=()=>finishInstallationRoute();
  $('showInstallationLegend').onclick=showInstallationLegend;
  renderInstallationPalette();
}
function setInstallationSystem(system) {
  if(system===activeNetworkSystem) return;
  activeNetworkSystem=system;
  if(installationToolGroup(system)==='heating') activeHeatingSystem=system;
  renderInstallationPalette();
}
function renderInstallationPalette() {
  const system=activeNetworkSystem,{label:systemLabel,types:systemTypes}=installationSystems[system];
  const group=installationToolGroup(system),electrical=group==='electricity',heating=group==='heating';
  const category=installationCategorySelect();
  if(category.dataset.group!==group) {
    const options=electrical?Object.keys(electricalGroups).map(label=>new Option(label,label)):
      heating?heatingCategories.map(key=>new Option(installationSystems[key].label,key)):[];
    category.replaceChildren(...options);
    category.dataset.group=group;
  }
  category.value=electrical?activeElectricalCategory:system;
  category.closest('label').hidden=!electrical && !heating;
  const types=electrical?electricalGroups[activeElectricalCategory]:systemTypes;
  $('installationToolTitle').textContent=heating?'Topení':systemLabel;
  activeNetworkType=Object.keys(types)[0];
  $('installationPalette').replaceChildren(...Object.entries(types).map(([type,[label]])=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.type=type;
    const sample=document.createElement('canvas');
    sample.width=58;
    sample.height=50;
    sample.setAttribute('aria-hidden','true');
    const context=sample.getContext('2d');
    context.setTransform(1.7,0,0,1.7,29,24);
    drawInstallationGlyph(context,{system,type});
    button.append(sample,document.createTextNode(label));
    button.onclick=()=>{
      activeNetworkType=type;
      setTool('installation');
    };
    return button;
  }));
}
function refreshInstallationPalette() {
  const visible=workspaceMode==='networks' && view==='2d';
  const drawing=visible && tool==='installation';
  for(const button of $('networkTools').children) {
    const active=visible && button.dataset.system===installationToolGroup(activeNetworkSystem);
    button.classList.toggle('active',active);
    button.setAttribute('aria-pressed',String(active));
  }
  for(const button of $('installationPalette').children) {
    button.setAttribute('aria-pressed',String(drawing && button.dataset.type===activeNetworkType));
  }
  $('electricalMountOptions').hidden=!drawing || activeNetworkSystem!=='electricity';
  $('socketGroupOptions').hidden=!drawing || activeNetworkType!=='socketGroup';
  $('installationAngleOptions').hidden=!drawing || !installationPoint(currentInstallationType());
}
function currentInstallationType() {
  const system=activeNetworkSystem,type=activeNetworkType;
  return {system,type,shape:installationSystems[system].types[type][1]};
}
function installationHint() {
  const active=currentInstallationType(),{shape}=active;
  if(fenceMountable(active)) return 'Kliknutím u plotu přichytíš zařízení. Shift umožní volné umístění.';
  if (shape==='route') return draft
    ? 'Levým kliknutím na prvek trasu ukončíš, kliknutím vedle přidáš bod. Pravým kliknutím dokončíš trasu na posledním vloženém bodě.'
    : 'Klikni na prvek nebo volné místo, kde má trasa začít.';
  if (shape==='area') return draft?'Klikni na protilehlý roh vytápěné plochy.':'Klikni na první roh vytápěné plochy.';
  return installationPoint(currentInstallationType())
    ?'Klikni pro vložení. R otočí značku o 90°.'
    :'Klikni na místo, kam chceš prvek vložit.';
}
function installationSnap(p,free) {
  const q=point(round(p.x,.05),round(p.y,.05));
  const previous=draft?.points?.at(-1);
  if (previous && !free) {
    if(Math.abs(q.x-previous.x)>Math.abs(q.y-previous.y)) q.y=previous.y;
    else q.x=previous.x;
  }
  return q;
}
function installationCursor(p,free,f,scale) {
  const {system,type,shape}=currentInstallationType();
  const endpoint=shape==='route'?installationPointAt(p,scale,installationOn(f).filter(e=>e.system===system && phaseVisible(e)).reverse()):null;
  if(endpoint) return {point:endpoint.p,endpoint:true,free};
  const guide=free?null:nearbyNetworkSnap(p,f,scale,system,shape,type);
  const snapped=guide?roomLabelPoint(guide):installationSnap(p,free);
  const placement=fenceDevicePlacement({system,type},p,f,scale,free);
  const next={system,type,p:placement.fenceId?placement.p:snapped,fenceId:placement.fenceId};
  return {point:next.p,fenceId:next.fenceId,free,guided:!!guide,blocked:installationPlacementError(next,f)};
}
function routeExtension(cursor) {
  const previous=draft.points.at(-1),end=cursor.point;
  if (distance(previous,end)<.01999) return [];
  if ((cursor.endpoint || cursor.guided) && !cursor.free) {
    const dx=Math.abs(end.x-previous.x),dy=Math.abs(end.y-previous.y);
    if (Math.min(dx,dy)>=.01999) {
      return [dx>dy?point(end.x,previous.y):point(previous.x,end.y),end];
    }
  }
  return [end];
}
function startInstallationDraft(next) {
  freezePlan();
  draft=next;
  refreshControls();
}
function socketGroupSettings() {
  return {count:Number($('socketGroupCount').value)};
}
function installationPointSettings(e) {
  const angle=Number($('installationAngle').value);
  if(radiatorPoint(e)) return {angle,...radiatorDefaults};
  if(e.type==='socketGroup') return {angle,...socketGroupSettings()};
  return {angle};
}
const socketGroupHalfSpan=e=>(e.count-1)*9;
function addInstallation(f,e) {
  if (installationOn(f).length>=installationLimit) {toast('Podlaží už má 500 instalačních prvků.');return;}
  commit(()=>{
    (f.installations??=[]).push({id:uid(),...(phaseView==='all'?{}:{phase:phaseView==='after'?'new':phaseView==='before'?'existing':phaseView}),...e});
    const entity=f.installations.at(-1);
    selection={type:'installation',id:entity.id};
    cancelDraft();
  });
}
function finishInstallationRoute(points=draft?.points) {
  if(tool!=='installation' || !points || points.length<2) return;
  const {system,type}=currentInstallationType();
  const extra=system==='drain'?{slope:0,invert:null}:system==='electricity'?{mount:$('electricalMount').value||null}:{};
  addInstallation(getFloor(),{system,type,name:'',points,...extra});
}
function installationClick(p,free,f,scale) {
  const {system,type,shape}=currentInstallationType();
  const cursor=installationCursor(p,free,f,scale),q=cursor.point;
  if(cursor.blocked) {toast(cursor.blocked);return;}
  if(!validPoint(q)) {toast('Souřadnice musí být mezi −1 000 000 a +1 000 000 mm.');return;}
  const base={system,type,name:''};
  if(shape==='route') {
    if(!draft) return startInstallationDraft({points:[q]});
    const extension=routeExtension(cursor);
    if(!extension.length) return;
    const points=[...draft.points,...extension];
    if(points.length>installationPointsMax) {toast('Trasa může mít nejvýše 40 bodů. Shift dovolí přímé napojení.');return;}
    if(cursor.endpoint) {finishInstallationRoute(points);return;}
    draft.points=points;
    refreshControls();
  } else if(shape==='area') {
    if(!draft) return startInstallationDraft({a:q});
    if(!validArea(draft.a,q)) {toast('Rozměry plochy musí být mezi 100 až 80 000 mm.');return;}
    const direction=Math.abs(q.x-draft.a.x)>=Math.abs(q.y-draft.a.y)?'x':'y';
    addInstallation(f,{...base,a:draft.a,b:q,spacing:150,limit:90,leads:0,direction});
  } else addInstallation(f,{...base,p:q,...installationPointSettings(base),
    ...(cursor.fenceId?{fenceId:cursor.fenceId}:{}),
    ...(system==='electricity'?{mount:$('electricalMount').value||null}:{})});
}
function installationBounds(e,f=null) {
  if(e.roomAnchor && f) return roomAt(f,e.roomAnchor,false)?.outline??[e.a,e.b];
  const shape=installationType(e)[1];
  if(shape==='area') return [e.a,e.b];
  if(shape==='route') return e.points;
  if(radiatorPoint(e)) {
    const angle=e.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const x=(e.length*Math.abs(c)+e.depth*Math.abs(s))/2,y=(e.length*Math.abs(s)+e.depth*Math.abs(c))/2;
    return [point(e.p.x-x,e.p.y-y),point(e.p.x+x,e.p.y+y)];
  }
  return [e.p];
}
function installationMove(e,dx,dy,f,scale,free) {
  const shape=installationType(e)[1];
  if(shape==='route' || e.roomAnchor) return {changes:{},moved:false};
  const points=shape==='area'?[e.a,e.b]:[e.p];
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
  const x=clamp(round(dx),-1000-Math.min(...xs),1000-Math.max(...xs));
  const y=clamp(round(dy),-1000-Math.min(...ys),1000-Math.max(...ys));
  const moved=points.map(p=>point(round(p.x+x,.001),round(p.y+y,.001)));
  const changes=shape==='area'?{a:moved[0],b:moved[1]}:fenceDevicePlacement(e,moved[0],f,scale,free);
  const next={...e,...changes},hasMoved=shape==='point'?
    distance(e.p,next.p)>1e-8 || (e.fenceId??null)!==(next.fenceId??null):x!==0 || y!==0;
  const blocked=hasMoved?installationPlacementError(next,f):'';
  const movedSuccessfully=hasMoved && !blocked && validInstallation(next);
  const routes=movedSuccessfully && shape==='point'?moveConnectedRoutes(e,changes.p,f):null;
  if(routes?.some(([route,points])=>!validInstallation({...route,points}))) {
    return {changes:{},moved:false,blocked:'Posun by zkrátil některý úsek připojené trasy pod 20 mm.'};
  }
  return {changes:blocked?{}:changes,moved:movedSuccessfully,blocked,routes};
}
function selectedInstallationRoute() {
  const current=selected();
  if (!current || selection.type!=='installation') return null;
  const e=current.entity;
  return installationType(e)[1]==='route' && networkVisible(e.system)?e:null;
}
function routeVertexAt(route,p,scale) {
  let index=-1,best=9/scale;
  for (let i=0;i<route.points.length;i++) {
    const d=distance(p,route.points[i]);
    if(d<best) {index=i;best=d;}
  }
  return index;
}
function routeSegmentAt(route,p,tolerance) {
  let segment=null,best=tolerance;
  for(let i=1;i<route.points.length;i++) {
    const a=route.points[i-1],b=route.points[i];
    const n=nearest(p,a,b);
    if(n.d<best) {
      best=n.d;
      segment={index:i,point:offsetPoint(a,unit(a,b),n.offset),distance:n.d};
    }
  }
  return segment;
}
function routeEditTarget(route,p,scale,vertex=-1) {
  if (vertex>=0) return {kind:'vertex',index:vertex,point:route.points[vertex]};
  const segment=routeSegmentAt(route,p,7/scale);
  return segment?{...segment,kind:'segment'}:null;
}
function routeLineIntersection(a,u,b,v) {
  const det=u.x*v.y-u.y*v.x;
  if(Math.abs(det)<1e-6) return null;
  return offsetPoint(a,u,((b.x-a.x)*v.y-(b.y-a.y)*v.x)/det);
}
function stretchTerminalRouteSegment(points,index,amount) {
  const step=index===1?1:-1;
  const anchor=step===1?0:points.length-1;
  const bend=anchor+step;
  const direction=unit(points[anchor],points[bend]);
  const moved=points.slice();
  // Move the bend along the anchored leg, carrying any collinear points on the next leg.
  moved[bend]=offsetPoint(points[bend],direction,amount*step);
  const neighborDirection=unit(points[bend],points[bend+step]);
  const delta=point(moved[bend].x-points[bend].x,moved[bend].y-points[bend].y);
  for(let i=bend+step;i>0 && i<points.length-1;i+=step) {
    const nextDirection=unit(points[i],points[i+step]);
    const intersection=routeLineIntersection(moved[bend],neighborDirection,points[i],nextDirection);
    moved[i]=intersection??point(points[i].x+delta.x,points[i].y+delta.y);
    if(intersection) break;
  }
  return moved;
}
function shiftedRouteSegment(points,index,dx,dy) {
  const first=index-1;
  const a=points[first],b=points[index],u=unit(a,b),normal=point(-u.y,u.x);
  if(points.length===2) return points;
  const shift=round(dx*normal.x+dy*normal.y,.001);
  const along=round(dx*u.x+dy*u.y,.001);
  if((index===1 || index===points.length-1) && Math.abs(along)>Math.abs(shift)) {
    return stretchTerminalRouteSegment(points,index,along);
  }
  if(!shift) return points;
  const moved=points.slice();
  for(const [at,adjacent] of [[first,first-1],[index,index+1]]) {
    const neighbor=points[adjacent];
    if(!neighbor) continue;
    const joint=points[at],translated=offsetPoint(joint,normal,shift);
    moved[at]=routeLineIntersection(translated,u,joint,unit(joint,neighbor))??translated;
  }
  return moved;
}
function routeWithMovedEndpoint(points,index,target) {
  const moved=points.slice(),step=index===0?1:-1;
  moved[index]=target;
  const joint=points[index+step],next=points[index+2*step];
  if(next) {
    const intersection=routeLineIntersection(target,unit(points[index],joint),joint,unit(joint,next));
    if(intersection) moved[index+step]=intersection;
  }
  return moved;
}
function moveConnectedRoutes(entity,target,f) {
  const routes=[];
  for(const route of installationOn(f)) {
    if(route.system!==entity.system || installationType(route)[1]!=='route') continue;
    let points=route.points;
    for(const index of [0,points.length-1]) {
      if(distance(route.points[index],entity.p)<1e-7) points=routeWithMovedEndpoint(points,index,target);
    }
    if(points!==route.points) routes.push([route,points]);
  }
  return routes;
}
function editedRoutePoints(route,edit,dx,dy,f,scale) {
  if(edit.kind==='segment') {
    const points=shiftedRouteSegment(route.points,edit.index,dx,dy);
    return points!==route.points && validInstallation({...route,points})?points:null;
  }
  const p=point(edit.point.x+dx,edit.point.y+dy);
  const endpoint=edit.index===0 || edit.index===route.points.length-1;
  const snapped=endpoint?installationPointAt(p,scale,installationOn(f).filter(e=>e.system===route.system).reverse()):null;
  const next=snapped?.p??point(clamp(round(p.x,.001),-1000,1000),clamp(round(p.y,.001),-1000,1000));
  if(distance(next,edit.point)<1e-7) return null;
  const points=endpoint?routeWithMovedEndpoint(route.points,edit.index,next):route.points.with(edit.index,next);
  return validInstallation({...route,points})?points:null;
}
function insertRouteVertex(route,segment) {
  if(route.points.length>=installationPointsMax) {
    toast('Trasa může mít nejvýše 40 bodů.');
    return;
  }
  const points=route.points.slice();
  points.splice(segment.index,0,segment.point);
  const pointHeights=route.pointHeights?.slice()??null;
  if(pointHeights) {
    const path=installationRoutePath(route,0),a=path[segment.index-1],b=path[segment.index];
    const fraction=distance(route.points[segment.index-1],segment.point)/distance(route.points[segment.index-1],route.points[segment.index]);
    const left=pointHeights[segment.index-1],right=pointHeights[segment.index];
    pointHeights.splice(segment.index,0,left!=null || right!=null?round(a[2]+(b[2]-a[2])*fraction,.001):null);
  }
  if(!validInstallation({...route,points,pointHeights})) return;
  selection={type:'installation',id:route.id};
  commit(()=>Object.assign(route,{points,pointHeights}));
}
function installationPointAt(p,scale,entities) {
  const glyphScale=markerScale(planView.zoom),tol=7/scale;
  return entities.find(e=>{
    if(installationType(e)[1]!=='point') return false;
    if(e.type==='socketGroup') {
      const a=(e.angle??0)*Math.PI/180,dx=(p.x-e.p.x)*scale/glyphScale,dy=(p.y-e.p.y)*scale/glyphScale;
      return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<=socketGroupHalfSpan(e)+10 &&
        Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<=12;
    }
    if(!radiatorPoint(e)) return distance(p,e.p)<15*glyphScale/scale;
    const a=e.angle*Math.PI/180,dx=p.x-e.p.x,dy=p.y-e.p.y;
    return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<=Math.max(e.length/2,10*glyphScale/scale)+tol &&
      Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<=Math.max(e.depth/2,4.5*glyphScale/scale)+tol;
  });
}
function hitInstallation(p,scale,f,areas=false) {
  const visible=installationOn(f).filter(e=>networkVisible(e.system) && phaseVisible(e)).reverse();
  const tol=7/scale;
  if(areas) {
    const area=visible.find(e=>installationType(e)[1]==='area' && (e.roomAnchor?
      roomAt(f,e.roomAnchor,false)?.pieces.some(piece=>pointInPolygon(p,piece)) || distance(p,e.roomAnchor)<tol:
      p.x>=Math.min(e.a.x,e.b.x)-tol && p.x<=Math.max(e.a.x,e.b.x)+tol &&
      p.y>=Math.min(e.a.y,e.b.y)-tol && p.y<=Math.max(e.a.y,e.b.y)+tol));
    return area?{type:'installation',id:area.id}:null;
  }
  const marker=installationPointAt(p,scale,visible);
  if(marker) return {type:'installation',id:marker.id};
  const routeHit=installationRouteAt(p,tol,visible);
  return routeHit?{type:'installation',id:routeHit.route.id}:null;
}
function installationRouteAt(p,tolerance,entities) {
  let hit=null,best=tolerance;
  for(const e of entities) {
    if(installationType(e)[1]!=='route') continue;
    const segment=routeSegmentAt(e,p,best);
    if(segment) {hit={route:e,segment};best=segment.distance;}
  }
  return hit;
}
const loopColors=['#08766e','#4f56a2','#a64422','#7b458a','#386b35','#28628e'];
function drawInstallationArea(e,tx,active,preview=false,floor=null) {
  if(e.roomAnchor && floor) {drawRoomHeating(e,floor,tx,active);return;}
  const a=tx.p(point(Math.min(e.a.x,e.b.x),Math.min(e.a.y,e.b.y)));
  const width=Math.abs(e.a.x-e.b.x)*tx.s,height=Math.abs(e.a.y-e.b.y)*tx.s;
  const manifold=floor && heatingManifold(e,floor);
  if(!manifold && (a.x+width<0 || a.y+height<0 || a.x>tx.w || a.y>tx.h)) return;
  ctx.save();
  ctx.strokeStyle='#08786c';
  ctx.fillStyle=active?'#25ab9428':'#25ab9416';
  ctx.lineWidth=active?2:1.1;
  if(preview) ctx.setLineDash([5,4]);
  ctx.fillRect(a.x,a.y,width,height);
  ctx.strokeRect(a.x,a.y,width,height);
  if (!preview) {
    const r=heatingLoops(e,manifold);
    if (!r.error && r.step*tx.s>=2.5) {
      ctx.save();
      ctx.translate(a.x,a.y);
      if(e.direction==='y') ctx.transform(0,1,1,0,0,0);
      const step=r.step*tx.s, radius=r.radius*tx.s, end=r.run*tx.s-radius;
      ctx.lineWidth=active?1.65:1.15;
      r.loops.forEach((loop,i)=>{
        const start=(loop.first+.5)*step;
        ctx.strokeStyle=loopColors[i%loopColors.length];
        ctx.beginPath();
        ctx.moveTo(radius,start);
        for(let j=0;j<loop.lines;j++) {
          const y=start+j*step,right=j%2===0,x=right?end:radius;
          ctx.lineTo(x,y);
          if(j<loop.lines-1) ctx.arc(x,y+radius,radius,-Math.PI/2,right?Math.PI/2:-3*Math.PI/2,!right);
        }
        ctx.stroke();
      });
      ctx.restore();
    }
    if(!r.error && manifold) {
      ctx.setLineDash([4,3]);
      for(const [i,loop] of r.loops.entries()) {
        ctx.strokeStyle=loopColors[i%loopColors.length];
        for(const path of loop.leads) {
          const [from,bend,to]=path.map(([x,y])=>tx.p(point(x,y)));
          ctx.beginPath();
          ctx.moveTo(from.x,from.y);
          ctx.lineTo(bend.x,bend.y);
          ctx.lineTo(to.x,to.y);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    }
    const label=r.error?'Upravit smyčky':(e.name?e.name+' · ':'')+r.loops.length+' '+(r.loops.length===1?'smyčka':r.loops.length<=4?'smyčky':'smyček');
    const labelColor=r.error?'#9a331e':'#075a51';
    if(networkLabelsVisible() && !queuePlanLabel(label,point(a.x+6,a.y+6),labelColor) && width>55 && height>19) {
      ctx.fillStyle='#f7faf8ee';
      ctx.font='600 11px system-ui';
      ctx.textBaseline='top';
      const max=width-9;
      ctx.fillRect(a.x+3,a.y+3,Math.min(max,ctx.measureText(label).width+6),15);
      ctx.fillStyle=labelColor;
      ctx.fillText(label,a.x+6,a.y+5,Math.max(1,max-5));
    }
  }
  ctx.restore();
}
function routeLabelPlacement(points) {
  let remaining=routeLength(points)/2;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i],length=distance(a,b);
    if(length===0) continue;
    if(remaining>length) {
      remaining-=length;
      continue;
    }
    const u=unit(a,b);
    let angle=Math.atan2(u.y,u.x);
    if(angle>Math.PI/2) angle-=Math.PI;
    else if(angle<=-Math.PI/2) angle+=Math.PI;
    return {center:offsetPoint(a,u,remaining),angle};
  }
  return null;
}
function installationRouteLabel(e,fallback='') {
  return [installationLineLabel(e),e.size!=null?(e.system==='drain'?'DN ':'Ø ')+e.size:'',
    e.name || fallback,...installationDrawingLabels(e)].filter(Boolean).join(' · ');
}
const routeCodePrefixes={electricity:'E',water:'V',drain:'K',gas:'P',radiator:'T',underfloor:'T'};
function routeReferencesOn(f) {
  const references=new Map(),counts=new Map();
  for(const route of installationOn(f)) {
    const [type,shape]=installationType(route);
    if(shape!=='route') continue;
    const prefix=routeCodePrefixes[route.system];
    const number=(counts.get(prefix)??0)+1;
    counts.set(prefix,number);
    const code=prefix+number;
    if(!networkVisible(route.system) || !phaseVisible(route)) continue;
    references.set(route.id,{code,label:installationRouteLabel(route,type),color:installationInk(route),dash:installationDash(route)});
  }
  return references;
}
function renderRouteLegend() {
  const floors=orderedFloors(project.floors),active=getFloor();
  const references=new Map(floors.map(floor=>[floor,routeReferencesOn(floor)]));
  const connections=new Map();
  function addConnection(from,to,floor) {
    const labels=connections.get(from)??new Set();
    labels.add(floor.name+' · '+to.code);
    connections.set(from,labels);
  }
  for(const {e,floor,target} of projectRouteLinks(floors)) {
    const lower=references.get(floor).get(e.id);
    const upper=references.get(target.floor).get(target.e.id);
    if(!lower || !upper) continue;
    addConnection(lower,upper,target.floor);
    addConnection(upper,lower,floor);
  }
  $('routeLegendContent').innerHTML=floors.map(floor=>{
    const entries=references.get(floor);
    const content=entries.size?'<ul class="route-legend">'+[...entries.values()].map(reference=>{
      const {code,label,color}=reference;
      const links=connections.get(reference);
      const continuation=links?'<small>Propojeno s '+[...links].map(escapeHtml).join(', ')+'</small>':'';
      return '<li><strong style="color:'+color+'">'+code+'</strong><div>'+escapeHtml(label)+continuation+'</div></li>';
    }).join('')+'</ul>':'<p class="form-note">Žádné viditelné trasy.</p>';
    const current=floor===active?' <small>Aktuální podlaží</small>':'';
    return '<section class="route-legend-floor"><h2>'+escapeHtml(floor.name)+current+'</h2>'+content+'</section>';
  }).join('');
}
function drawInstallationRoute(e,tx,active,preview=false) {
  const points=e.points.map(tx.p);
  if(points.length<2) return;
  const color=installationInk(e);
  ctx.save();
  ctx.strokeStyle=color;
  ctx.lineWidth=(active?3.4:2)*Math.sqrt(markerScale(tx.zoom));
  ctx.lineJoin='round';
  ctx.setLineDash(preview?[6,4]:installationDash(e));
  ctx.beginPath();
  ctx.moveTo(points[0].x,points[0].y);
  for(const p of points.slice(1)) ctx.lineTo(p.x,p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if(e.system==='drain' && !preview) {
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],len=distance(a,b);
      if(len<29) continue;
      const u=unit(a,b),n=point(-u.y,u.x),tip=offsetPoint(a,u,len*.56),back=offsetPoint(tip,u,-6);
      line(offsetPoint(back,n,3),tip);
      line(offsetPoint(back,n,-3),tip);
    }
  }
  if(active || preview) {
    ctx.fillStyle=color;
    for(const p of points) {ctx.beginPath();ctx.arc(p.x,p.y,2.8,0,Math.PI*2);ctx.fill();}
  }
  const reference=planAnnotations?.routeReferences.get(e.id);
  const label=reference?.code??installationRouteLabel(e);
  const placement=networkLabelsVisible() && label && !preview?routeLabelPlacement(points):null;
  const badge=reference?{id:e.id,position:e.labelPosition?tx.p(e.labelPosition):null,active}:null;
  if(placement && !queuePlanLabel(label,placement.center,color,reference?'route':'network',badge)) {
    const scale=markerScale(tx.zoom);
    ctx.translate(placement.center.x,placement.center.y);
    ctx.rotate(placement.angle);
    ctx.fillStyle=color;
    ctx.font='600 '+11*scale+'px system-ui';
    ctx.textAlign='center';
    ctx.textBaseline='bottom';
    ctx.fillText(label,0,-5*scale,130*scale);
  }
  ctx.restore();
}
function drawInstallationPoint(e,tx,active) {
  const p=tx.p(e.p),color=installationInk(e);
  const scale=markerScale(tx.zoom);
  const angle=(e.angle??0)*Math.PI/180;
  ctx.save();
  ctx.translate(p.x,p.y);
  ctx.strokeStyle=color;
  ctx.fillStyle='#fff';
  ctx.lineWidth=active?2.5:1.5;
  if(radiatorPoint(e)) {
    const length=Math.max(20*scale,e.length*tx.s),depth=Math.max(9*scale,e.depth*tx.s);
    ctx.save();
    ctx.rotate(e.angle*Math.PI/180);
    ctx.fillRect(-length/2,-depth/2,length,depth);
    ctx.strokeRect(-length/2,-depth/2,length,depth);
    for(let i=1;i<7;i++) line(point(-length/2+length*i/7,-depth/2),point(-length/2+length*i/7,depth/2));
    const edge=-depth/2-5*scale;
    line(point(-3*scale,edge),point(0,edge-3*scale));
    line(point(0,edge-3*scale),point(3*scale,edge));
    ctx.restore();
  } else {
    ctx.save();
    ctx.rotate(angle);
    ctx.scale(scale,scale);
    if(e.type==='socketGroup') {
      const half=socketGroupHalfSpan(e);
      if(active) ctx.strokeRect(-half-10,-12,half*2+20,24);
      for(let i=0;i<e.count;i++) {
        ctx.save();
        ctx.translate(i*18-half,0);
        drawInstallationGlyph(ctx,{...e,type:'socket'},active);
        ctx.restore();
      }
    } else drawInstallationGlyph(ctx,e,active);
    if(installationPoint(e) && e.angle!=null) {
      ctx.lineWidth=1.1;
      line(point(-3,-14),point(0,-17));
      line(point(0,-17),point(3,-14));
    }
    ctx.restore();
  }
  const label=[e.name,...installationDrawingLabels(e)].filter(Boolean).join(' · ');
  if(networkLabelsVisible() && label && !queuePlanLabel(label,p,color)) {
    ctx.fillStyle=color;
    ctx.font='600 '+11*scale+'px system-ui';
    ctx.textAlign='left';
    ctx.textBaseline='alphabetic';
    const margin=e.type==='socketGroup'?15+socketGroupHalfSpan(e)*Math.abs(Math.cos(angle)):19;
    ctx.fillText(label,margin*scale,-8*scale,130*scale);
  }
  ctx.restore();
}
function installationHandlePosition(e,tx) {
  const center=tx.p(e.p),angle=(e.angle??0)*Math.PI/180,scale=markerScale(tx.zoom);
  const length=radiatorPoint(e)?Math.max(31*scale,e.depth*tx.s/2+20*scale):31*scale;
  return point(center.x+Math.sin(angle)*length,center.y-Math.cos(angle)*length);
}
function installationRotationTarget(p,tx) {
  const e=selected()?.entity;
  return installationPoint(e) && networkVisible(e.system) && distance(p,installationHandlePosition(e,tx))<9
    ?tx.p(e.p):null;
}
function drawInstallationHandle(e,tx) {
  const center=tx.p(e.p),end=installationHandlePosition(e,tx);
  const dx=end.x-center.x,dy=end.y-center.y;
  ctx.save();
  ctx.strokeStyle='#087059';
  ctx.fillStyle='#fff';
  ctx.lineWidth=1.4;
  line(point(center.x+dx*.57,center.y+dy*.57),end);
  ctx.beginPath();
  ctx.arc(end.x,end.y,5.5,0,2*Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
function drawRouteLinks(f,tx,entities) {
  const shown=new Map(entities.map(e=>[e.id,e]));
  for(const {e,floor,end,target} of projectRouteLinks(project.floors)) {
    if(!networkVisible(e.system) || !phaseVisible(e) || !phaseVisible(target.e) || f.z<floor.z || f.z>target.floor.z) continue;
    const lower=shown.get(e.id)??e,upper=shown.get(target.e.id)??target.e;
    const [a,b]=[lower.points[endpointIndex(lower,end)],upper.points[endpointIndex(upper,target.end)]];
    const isUpper=f===target.floor,isLower=f===floor;
    const pos=tx.p(isUpper?b:a);
    ctx.save();
    ctx.strokeStyle=ctx.fillStyle=installationInk(lower);
    ctx.lineWidth=1.6;
    if(isUpper && distance(a,b)>1e-7) {
      ctx.setLineDash([4,3]);
      line(tx.p(a),pos);
      ctx.setLineDash([]);
    }
    ctx.beginPath();
    ctx.arc(pos.x,pos.y,7,0,2*Math.PI);
    ctx.stroke();
    ctx.font='700 11px system-ui';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(isLower?'↑':isUpper?'↓':'↕',pos.x,pos.y);
    ctx.restore();
  }
}
function drawInstallations(f,tx,drag,chosen,interactive) {
  const connected=new Map(drag?.routes);
  const entities=installationOn(f).filter(e=>networkVisible(e.system) && phaseVisible(e)).map(e=>{
    if(e===drag?.entity) return {...e,...drag.changes};
    if(drag?.fenceDevices?.has(e)) return {...e,p:drag.fenceDevices.get(e)};
    return connected.has(e)?{...e,points:connected.get(e)}:e;
  });
  for(const [shape,draw] of [['area',drawInstallationArea],['route',drawInstallationRoute],['point',drawInstallationPoint]]) {
    for(const e of entities) {
      if(installationType(e)[1]!==shape) continue;
      const highlight=interactive && highlightedCircuit && e.system==='electricity';
      const matches=highlight && circuitMatches(e,f,highlightedCircuit);
      ctx.save();
      if(highlight && !matches && e.type!=='panel') ctx.globalAlpha=.22;
      draw(e,tx,chosen?.id===e.id || !!matches,false,f);
      ctx.restore();
    }
  }
  drawRouteLinks(f,tx,entities);
  if(!interactive) return;
  if(tool==='select') {
    const e=entities.find(e=>e.id===chosen?.id);
    if(installationPoint(e)) drawInstallationHandle(e,tx);
    if(e && installationType(e)[1]==='route') drawRouteHandles(e,tx);
  }
  if(tool!=='installation') return;
  const {system,type,shape}=currentInstallationType();
  if(shape==='point' && hover?.point && !hover.blocked) {
    ctx.save();
    ctx.globalAlpha=.55;
    const item={system,type};
    drawInstallationPoint({...item,p:hover.point,...installationPointSettings(item)},tx,false);
    ctx.restore();
  }
  if(!draft) return;
  if(shape==='route') {
    const points=hover?.point?[...draft.points,...routeExtension(hover)]:draft.points;
    drawInstallationRoute({system,type,points},tx,true,true);
  }
  if(shape==='area' && hover?.point) drawInstallationArea({a:draft.a,b:hover.point},tx,true,true);
}
function drawRouteHandles(route,tx) {
  const last=route.points.length-1;
  ctx.save();
  ctx.strokeStyle=installationInk(route);
  ctx.fillStyle='#fff';
  ctx.lineWidth=1.8;
  const showNumbers=$('routePointHeights')?.open;
  ctx.font='700 11px system-ui';
  ctx.textAlign='left';
  ctx.textBaseline='bottom';
  route.points.forEach((p,i)=>{
    const at=tx.p(p);
    if(i===0 || i===last) {
      ctx.fillRect(at.x-5,at.y-5,10,10);
      ctx.strokeRect(at.x-5,at.y-5,10,10);
    } else {
      ctx.beginPath();
      ctx.arc(at.x,at.y,4.5,0,Math.PI*2);
      ctx.fill();
      ctx.stroke();
    }
    if(showNumbers) {
      ctx.save();
      ctx.strokeStyle='#fff';
      ctx.lineWidth=3;
      ctx.strokeText(String(i+1),at.x+7,at.y-5);
      ctx.fillStyle=installationInk(route);
      ctx.fillText(String(i+1),at.x+7,at.y-5);
      ctx.restore();
    }
  });
  ctx.restore();
}

// Basic electrical shapes are based on IEC 60617. Device abbreviations and
// the Czech switch designations are explained in the drawing legend.
// Water, drainage and heating line styles and labels follow common Czech drawing legends.
const markerShapes={
  electricity:{
    panel:['M-10-6H10V6H-10Z','M-10 6L10-6V6Z'],
    meterCabinet:['M-11-7H11V7H-11Z','','EM'],
    hds:['M-12-7H12V7H-12Z','','HDS'],
    socket:['M-7 3A7 7 0 0 1 7 3M0-9V-4'],
    socketGroup:['M-9 3A7 7 0 0 1 5 3M-2-9V-4M-6 1L2-7','','n',9,3],
    socketUsb:['M-9 3A7 7 0 0 1 5 3M-2-9V-4','','USB-C',0,9],
    socketThreePhase:['M-7 3A7 7 0 0 1 7 3M0-9V-4M-3 4L3-7','','3~',0,9],
    switch:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7','','1',9,5],
    switchSeries:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7M-1-1l2-8','','5',9,5],
    switchTwoWay:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7M-6 6l-5 5','','6',9,5],
    switchCross:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7M-5 0l-6-6M-5 6l-5 5M0 6l5 5','','7',10,5],
    switchTwoWayDouble:['M2 2a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1-1l8-8M-1-2l2-8M-6 5l-4 4','','6+6',7,9],
    pushButton:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7M5-10l6 6'],
    dimmer:['M2 3a4.5 4.5 0 1 1-9 0a4.5 4.5 0 1 1 9 0M1 0l7-7M4-7h4v4'],
    blindSwitch:['M-9-8H9V8H-9Z M-6 2l3-5 3 5M1-2l3 5 3-5'],
    light:['M-10 0H10M-7-5V5M7-5V5'],
    junction:['M7 0a7 7 0 1 1-14 0a7 7 0 1 1 14 0'],
    data:['M-7 1Q0-10 7 1L0 7Z','','TD',0,-1],
    dataDouble:['M-9 1Q0-10 9 1L0 8Z','','2×',0,0],
    tv:['M-11-6H11V6H-11Z','','TV',0,0],
    wifi:['M-10-3Q0-12 10-3M-7 1Q0-6 7 1M-4 5Q0 1 4 5','M1 8a1 1 0 1 1-2 0a1 1 0 1 1 2 0'],
    camera:['M-10-5H3V5H-10Z M3-2L10-5V5L3 2'],
    intercom:['M-10-8H10V8H-10Z M-6-5H6V1H-6Z M-3 5H3'],
    motion:['M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0M8-5L12-8M8 0H13M8 5l4 3','','PIR',-1,0],
    smoke:['M9 0a9 9 0 1 1-18 0a9 9 0 1 1 18 0','M-6-2h2v2h-2zM-1-2h2v2h-2zM4-2h2v2H4z'],
    thermostat:['M-9-7H9V7H-9Z','','T',0,0],
    smartPanel:['M-10-7H10V7H-10Z M-7-4H7V3H-7Z M-2 5H2'],
    wallbox:['M-9-8H9V8H-9Z M1-6l-4 7h5l-2 5']
  },
  water:{
    outlet:['M-8 6V1H6V7M-4-3H6M1-3V1'],
    valve:['M-11 0H-8M8 0H11M-8-5L8 5V-5L-8 5Z'],
    riser:['M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0M-5 5L5-5','','V']
  },
  drain:{
    fixture:['M-10 0H1M1-4V4M1-4H8M1 4H8'],
    drain:['M-7-7H7V7H-7Z M-4-6V6M0-6V6M4-6V6M-6-3H6M-6 3H6'],
    riser:['M7 0a7 7 0 1 1-14 0a7 7 0 1 1 14 0','M2 0a2 2 0 1 1-4 0a2 2 0 1 1 4 0','K'],
    cleanout:['M-12 0H-8M8 0H12M-8-6H8V6H-8Z','','ČT']
  },
  gas:{
    mainValve:['M-12 0H-8M8 0H12M-8-5L8 5V-5L-8 5Z','','HUP',0,-10],
    valve:['M-11 0H-8M8 0H11M-8-5L8 5V-5L-8 5Z'],
    meter:['M-11 0H-8M8 0H11M-8-6H8V6H-8Z','','PL'],
    appliance:['M-11 0H-7M-7-6H7V6H-7Z','','SP'],
    riser:['M6 0a6 6 0 1 1-12 0a6 6 0 1 1 12 0M-5 5L5-5','','P']
  },
  radiator:{
    manifold:['M-9-5H9V5H-9Z M-6-5V-9M0-5V-9M6-5V-9M-6 5V9M0 5V9M6 5V9','','R/S']
  },
  underfloor:{
    manifold:['M-9-5H9V5H-9Z M-6-5V-9M0-5V-9M6-5V-9M-6 5V9M0 5V9M6 5V9','','R/S']
  }
};
const glyphPaths=new Map();
function installationPath(d) {
  if(!glyphPaths.has(d)) glyphPaths.set(d,new Path2D(d));
  return glyphPaths.get(d);
}
function drawInstallationGlyph(context,e,active=false) {
  const shape=installationType(e)[1],color=installationInk(e);
  context.save();
  context.lineWidth=active?2.1:1.4;
  context.lineJoin='round';
  context.lineCap='round';
  context.strokeStyle=color;
  context.fillStyle=color;
  let d,fill,tag,tagX=0,tagY;
  if(shape==='route') {
    context.setLineDash(installationDash(e));
    d='M-13 0H13';
    if(e.system==='drain') d+='M-2-4L4 0L-2 4';
  } else if(shape==='area') d='M-10 6V-4Q-10-7-7-7Q-4-7-4-4V4Q-4 7-1 7Q2 7 2 4V-4Q2-7 5-7Q8-7 8-4V6';
  else if(e.type==='radiator') d='M-12-5H12V5H-12Z M-8-5V5M-4-5V5M0-5V5M4-5V5M8-5V5';
  else [d,fill,tag,tagX=0,tagY]=markerShapes[e.system][e.type];
  const path=installationPath(d);
  if(shape==='point') {
    context.fillStyle='#fff';
    context.fill(path);
  }
  context.stroke(path);
  context.fillStyle=color;
  if(fill) context.fill(installationPath(fill));
  if(tag) {
    context.font='700 8px system-ui';
    context.textAlign='center';
    context.textBaseline='middle';
    context.fillText(tag,tagX,tagY??(e.type==='riser'?12:0));
  }
  context.restore();
}
function installationLegendEntries() {
  return Object.entries(installationSystems).flatMap(([system,meta])=>Object.entries(meta.types).map(([type,[label]])=>({system,type,label})));
}
function showInstallationLegend() {
  const entries=installationLegendEntries();
  const sections=[
    ...Object.entries(electricalGroups).map(([label,types])=>({label,entries:entries.filter(e=>e.system==='electricity' && Object.hasOwn(types,e.type))})),
    ...Object.entries(installationSystems).filter(([key])=>key!=='electricity')
      .map(([system,meta])=>({label:meta.label,entries:entries.filter(e=>e.system===system)}))
  ];
  const groups=sections.map(section=>'<section><h3>'+section.label+'</h3><ul>'+
    section.entries.map(e=>'<li><canvas width="76" height="60" aria-hidden="true"></canvas>'+e.label+'</li>').join('')+'</ul></section>').join('');
  const circuits=electricalCircuits().filter(circuitColor);
  const circuitLegend=circuits.length?'<div class="installation-legend circuit-legend"><section><h3>Barvy elektroinstalačních okruhů</h3><ul>'+
    circuits.map(name=>'<li><span class="circuit-swatch" style="background-color:'+circuitColor(name)+'"></span>'+
      escapeHtml(name)+'</li>').join('')+'</ul></section></div>':'';
  openDialog('Legenda instalací',circuitLegend+'<div class="installation-legend">'+groups+'</div>'+
    '<p class="form-note">Základní značky elektro vycházejí z <a href="https://agenturacas.gov.cz/wp-content/uploads/Graficke-znacky-na-schematech.pdf" target="_blank" rel="noopener">IEC 60617</a>. Čísla u vypínačů označují řazení. Skupina se v půdorysu kreslí po jednotlivých zásuvkách.</p>',
  'Zavřít',()=>{});
  [...$('dialogFields').querySelectorAll('canvas')].forEach((canvas,i)=>{
    const context=canvas.getContext('2d');
    context.setTransform(2,0,0,2,38,28);
    drawInstallationGlyph(context,entries[i]);
  });
}
