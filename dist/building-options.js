'use strict';

const wallMaterials={
  '':{label:'Bez určení',mm:300},
  brick:{label:'Cihla',mm:115},
  aac:{label:'Ytong (pórobeton)',mm:100},
  drywall:{label:'Sádrokarton',mm:100}
};
const doorCategories={interior:'Interiérové dveře',exterior:'Exteriérové dveře',pocket:'Posuvné dveře do pouzdra'};
const buildingSources={
  sapeli:'https://www.sapeli.cz/jak-velky-ma-byt-stavebni-otvor',
  japDimensions:'https://www.jap-pouzdro.cz/user/documents/upload/pouzdra/montazni_navody/technicky_list-STAVEBNI_POUZDRO_NORMA_STD.pdf',
  japInstallation:'https://www.jap-pouzdro.cz/user/documents/upload/pouzdra/montazni_navody/montazni_navod-STAVEBNI_POUZDRO_NORMA_STD-3.pdf',
  rigipsPartition:'https://www.rigips.cz/clanky/pricky-a-delici-steny/',
  eclisse:'https://www.eclisse.cz/ke-stazeni/classic-collection/jednokridle',
  exterior:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=524295'
};
function buildingSelect(name,label,options,value) {
  return '<label class="field wide">'+label+'<select name="'+name+'">'+Object.entries(options)
    .map(([id,title])=>'<option value="'+id+'"'+(id===value?' selected':'')+'>'+title+'</option>').join('')+'</select></label>';
}
const wallMaterialField=w=>buildingSelect('material','Materiál zdi',
  Object.fromEntries(Object.entries(wallMaterials).map(([id,entry])=>[id,entry.label])),w.material??'');
const sourceLink=(url,label)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>';
const millimeterField=(name,label,n,min,max)=>numberField(name,label+' (mm)',n,min,max,true,1);
const mmSize=(width,height)=>width+' × '+height+' mm';

const pocketSystems={
  masonry:'ECLISSE Classic Jednokřídlé · do zdiva',
  sdk:'ECLISSE Classic Jednokřídlé · do SDK',
  japMasonry:'JAP Norma Standard · do zdiva',
  japSdk:'JAP Norma Standard · do SDK'
};
const isJapPocket=system=>system==='japMasonry' || system==='japSdk';
const isMasonryPocket=system=>system==='masonry' || system==='japMasonry';
const pocketWidths=[600,700,800,900,1000,1100,1200];

function doorDimensions(category,system,width,height) {
  if(category==='pocket') {
    const jap=isJapPocket(system),masonry=isMasonryPocket(system);
    if(!Object.hasOwn(pocketSystems,system) || !pocketWidths.includes(width) ||
      (!jap && width===1200) || ![1970,2100].includes(height)) return null;
    const caseWidth=2*width+(jap?145:masonry?160:152);
    const caseHeight=height===2100?2190:jap?2060:2065;
    return {width:caseWidth+(masonry?(jap?40:35):0),height:caseHeight+(masonry?20:0),
      caseWidth,caseHeight,passage:width+(jap?60:70)};
  }
  if(!Number.isInteger(width) || !Number.isInteger(height) || width<300 || height<500) return null;
  if(category==='exterior' || system==='manual') return {width,height};
  const allowance=system==='latente'?[174,84]:[100,50];
  return {width:width+allowance[0],height:height+allowance[1]};
}
function validDoorDetails(o) {
  if(o.doorCategory===undefined) return o.pocket===undefined;
  if(o.type!=='door' || !Object.hasOwn(doorCategories,o.doorCategory)) return false;
  if(o.doorCategory!=='pocket') return o.pocket===undefined;
  const e=o.pocket;
  if(!e || !['start','end'].includes(e.side) ||
    (isJapPocket(e.system)?![100,125].includes(e.wallThickness):e.wallThickness!==undefined)) return false;
  const dimensions=doorDimensions('pocket',e.system,e.clearWidth,e.clearHeight);
  return !!dimensions && Math.abs(o.width-dimensions.width/1000)<1e-7 && Math.abs(o.height-dimensions.height/1000)<1e-7;
}
function pocketOpeningParts(o,left,right) {
  const {system,side,clearWidth,clearHeight}=o.pocket;
  const {passage}=doorDimensions('pocket',system,clearWidth,clearHeight);
  const atStart=side==='start',join=atStart?right-passage/1000:left+passage/1000;
  const split=[
    {left:atStart?left:join,right:atStart?join:right,role:'pocket'},
    {left:atStart?join:left,right:atStart?right:join,role:'sliding'}
  ];
  return split.map(part=>({...part,low:0,top:o.height})).sort((a,b)=>a.left-b.left);
}
function doorSetup(f,w,at,category,existing=null) {
  const pocket=category==='pocket',interior=category==='interior';
  const system=pocket?(existing?.pocket?.system??(w.material==='drywall'?'sdk':'masonry')):interior?(existing?'manual':'normal'):'manual';
  const systemOptions=pocket?pocketSystems:
    {normal:'SAPELI · běžná obložková zárubeň',latente:'SAPELI · obložková zárubeň Latente',manual:'Přímo rozměr stavebního otvoru'};
  const measuredWidth=existing?Math.round(existing.width*1000):900;
  const measuredHeight=existing?Math.round(existing.height*1000):2050;
  const fields=(category==='exterior'?'<input type="hidden" name="system" value="manual">':buildingSelect('system','Systém',systemOptions,system))+
    (pocket?buildingSelect('width','Čistá šířka průchodu (mm)',Object.fromEntries(pocketWidths.map(mm=>[mm,mm])),String(existing?.pocket?.clearWidth??800))+
      buildingSelect('height','Čistá výška průchodu (mm)',{1970:1970,2100:2100},String(existing?.pocket?.clearHeight??1970))+
      buildingSelect('wallThickness','Dokončená tloušťka příčky (mm)',{100:100,125:125},
        String(existing?.pocket?.wallThickness??(w.thickness>=.1125?125:100)))+
      buildingSelect('side','Kapsa směrem', {start:'K začátku zdi',end:'Ke konci zdi'},existing?.pocket?.side??'end'):
      millimeterField('width','Šířka',system==='manual'?measuredWidth:800,300,10000)+
      millimeterField('height','Výška od hotové podlahy',system==='manual'?measuredHeight:1970,500,10000));
  const note=pocket?'Rozměr zahrnuje průchod i kapsu. Pro montáž ověř rozměr dodaného pouzdra, rezervu a hotovou tloušťku stěny.':
    interior?'U zárubní SAPELI zadej objednací rozměr dveří. U ruční volby zadej rozměr otvoru podle výrobce.':
      'Rozměr stavebního otvoru zadej podle montážního podkladu konkrétní sestavy včetně prahu.';
  const source=pocket?'<span id="pocketSources"></span>':interior?sourceLink(buildingSources.sapeli,'Tabulka SAPELI'):
    sourceLink(buildingSources.exterior,'ČSN 74 6077');
  openDialog(doorCategories[category],grid(fields)+'<p id="doorSizePreview" class="form-note"></p>'+
    '<p class="form-note">'+note+' '+source+'</p>',existing?'Použít':'Přidat',data=>{
      const width=Number(data.get('width')),height=Number(data.get('height')),system=data.get('system');
      const resolved=doorDimensions(category,system,width,height);
      if(!resolved) return 'Zkontroluj rozměry dveří.';
      const {width:mmWide,height:mmTall,passage}=resolved;
      const wide=mmWide/1000,length=distance(w.a,w.b);
      if(wide>length+.00001) return 'Stavební otvor je širší než vybraná zeď.';
      const side=data.get('side');
      const shift=pocket?(wide-passage/1000)/2*(side==='start'?-1:1):0;
      const originalPassage=existing?.pocket?openingParts(existing).find(part=>part.role==='sliding'):null;
      const center=originalPassage?(originalPassage.left+originalPassage.right)/2:at;
      const offset=existing?center+shift:clamp(center+shift,wide/2,length-wide/2);
      const e={...(existing??opening('door',offset,wide,mmTall/1000)),doorCategory:category,
        offset,width:wide,height:mmTall/1000};
      if(pocket) {
        e.pocket={system,side,clearWidth:width,clearHeight:height};
        if(isJapPocket(system)) e.pocket.wallThickness=Number(data.get('wallThickness'));
        delete e.swing;
      }
      if(!existing && phaseView!=='all') e.phase=phaseView==='after'?'new':phaseView==='before'?'existing':phaseView;
      const error=openingProblem(e,w,f);
      if(error) return error;
      commit(()=>{
        if(existing) Object.assign(existing,e);
        else w.openings.push(e);
        selection={type:'door',id:e.id,wallId:w.id};
        tool='select';
        cancelDraft();
      });
    });
  const area=$('dialogFields');
  const update=()=>{
    const selected=area.querySelector('[name="system"]').value;
    const widthField=area.querySelector('[name="width"]');
    const jap=isJapPocket(selected);
    if(pocket) {
      const thickness=area.querySelector('[name="wallThickness"]');
      thickness.disabled=!jap;
      thickness.closest('label').hidden=!jap;
      const extra=widthField.querySelector('[value="1200"]');
      extra.hidden=extra.disabled=!jap;
      if(!jap && widthField.value==='1200') widthField.value='1100';
      $('pocketSources').innerHTML=jap?
        sourceLink(buildingSources.japDimensions,'Technický list JAP (PDF)')+' · '+sourceLink(buildingSources.japInstallation,'Montážní návod JAP (PDF)'):
        sourceLink(buildingSources.eclisse,'Technické listy ECLISSE');
    }
    const resolved=doorDimensions(category,selected,Number(widthField.value),Number(area.querySelector('[name="height"]').value));
    const openingLabel=selected==='sdk'?'Montážní prostor podle rozměru pouzdra':'Stavební otvor od hotové podlahy';
    $('doorSizePreview').textContent=resolved?openingLabel+' '+mmSize(resolved.width,resolved.height)+
      (isMasonryPocket(selected)?' · vlastní pouzdro '+mmSize(resolved.caseWidth,resolved.caseHeight):''):'';
  };
  for(const field of area.querySelectorAll('select,input')) field.oninput=update;
  update();
}

const ceilingGridsOn=f=>f.ceilingGrids??[];
function validCeilingGrid(e) {
  if(!e || !validPoint(e.roomAnchor) || !['x','y'].includes(e.direction)) return false;
  if(e.system!==undefined) return validCeilingDesign(e);
  return Number.isInteger(e.mount) && finite(e.mount,100,500) &&
    Number.isInteger(e.main) && finite(e.main,100,1000) &&
    Number.isInteger(e.hanger) && finite(e.hanger,100,900);
}
const ceilingGridCache=new WeakMap();
function ceilingGridLayout(e,f) {
  const room=roomAt(f,e.roomAnchor,false);
  if(!room) return {error:'Pro rastr vyber místnost s uzavřeným obvodem.'};
  const cached=ceilingGridCache.get(e);
  if(cached?.room===room && cached.floorHeight===f.height) return cached.layout;
  if(e.system==='d112') {
    const layout=designedCeilingLayout(e,f,room);
    ceilingGridCache.set(e,{room,layout,floorHeight:f.height});
    return layout;
  }
  const vertices=room.pieces.flat();
  if(['x','y'].some(key=>Math.max(...vertices.map(p=>p[key]))-Math.min(...vertices.map(p=>p[key]))>80)) {
    return {error:'Rastr podporuje místnosti do 80 000 mm v každém směru.'};
  }
  const cross=e.direction==='x'?'y':'x';
  const stripe=(direction,spacing)=>layoutRoomBeams({angle:direction==='x'?0:90,width:.001,spacing:spacing/1000},room.pieces);
  const main=stripe(e.direction,e.main),mount=stripe(cross,e.mount);
  if(main.error || mount.error) return {error:main.error??mount.error};
  const length=segments=>segments.reduce((sum,s)=>sum+distance(s.a,s.b),0);
  const hangers=main.segments.flatMap(({a,b})=>{
    const count=Math.ceil(distance(a,b)*1000/e.hanger-1e-9);
    return Array.from({length:count},(_,i)=>offsetPoint(a,delta2(a,b),(i+.5)/count));
  });
  let connectors=0;
  for(const first of main.segments) for(const second of mount.segments) {
    const p=point(first.a.x,second.a.y);
    if(e.direction==='x') Object.assign(p,{x:second.a.x,y:first.a.y});
    if(nearest(p,first.a,first.b).d<1e-7 && nearest(p,second.a,second.b).d<1e-7) connectors++;
  }
  const layout={main:main.segments,mount:mount.segments,hangers,connectors,area:room.area,
    mainLength:length(main.segments),mountLength:length(mount.segments)};
  ceilingGridCache.set(e,{room,layout,floorHeight:f.height});
  return layout;
}
function ceilingGridSummary(layout,e) {
  if(layout.error) return '<p class="form-note">'+layout.error+'</p>';
  if(e.system==='d112') return ceilingDesignSummary(layout,e);
  return '<p class="form-note">Starší ruční rastr. Otevři úpravu pro přepočet podle D112.cz.</p>'+
    levelList([['Čistá plocha podhledu',roomAreaText(layout.area)],['Nosné CD profily',lengthText(layout.mainLength)],
      ['Montážní CD profily',lengthText(layout.mountLength)],['Závěsy',layout.hangers.length+' ks'],
      ['Křížové spojky',layout.connectors+' ks']]);
}
function editCeilingGrid(f,p,existing=null) {
  const saved=existing?.system==='d112';
  const previous=saved && existing.board===undefined?ceilingGridLayout(existing,f):null;
  const extraMass=previous?.basicMass===undefined?0:Math.max(0,
    Math.ceil((existing.mass-previous.basicMass-ceilingAccessoryAllowance)*10-1e-8)/10);
  const e=saved?{...existing,extraMass:existing.extraMass??extraMass}:
    {roomAnchor:p,direction:existing?.direction??'x',layers:1,extraMass:0,drop:200,reserve:10,substrate:'other'};
  const links=sourceLink(ceilingDesignSources.system,'Knauf D11.cz')+' · '+
    sourceLink(ceilingDesignSources.standard,'ČSN EN 13964 ed. 2')+' · '+
    sourceLink(ceilingDesignSources.profiles,'ČSN EN 14195 ed. 2');
  const note='<p class="form-note">Knauf D112.cz, dvouúrovňový rošt CD/CD, běžný interiér bez požární odolnosti. '+
    'Hmotnost se odhaduje z desek, profilů, přirážky '+ceilingAccessoryAllowance+' kg/m² na příslušenství a zadaného zatížení. '+
    'Při těžším příslušenství přidej jeho hmotnost nad přirážku. Hodnota 0 platí bez izolace a dalších plošných břemen. '+
    'Požární odolnost skladby se posuzuje samostatně. Bodová břemena, dilatace nosného stropu, deskosklad a kotvení vyžadují ověření na stavbě. '+
    'Při rozpisu materiálu vystřídej podélné spoje CD a vyber délku závěsu z katalogu podle vypočtené výšky zavěšení. '+links+'</p>';
  const check=data=>{
    const next=ceilingDesignInput(data,e);
    const spec=ceilingDesignSpec(next);
    if(spec.error) return spec;
    if(!validCeilingGrid(next)) return {error:'Zkontroluj vstupy podhledu.'};
    return {next,...ceilingGridLayout(next,f)};
  };
  openDialog(existing?'Upravit rastr SDK podhledu':'Rastr SDK podhledu',grid(ceilingDesignFields(e))+note+
    '<div id="ceilingDesignPreview" aria-live="polite"></div>',existing?'Použít':'Zakreslit',data=>{
      const {next,error}=check(data);
      if(error) return error;
      commit(()=>{
        if(existing) {
          Object.assign(existing,next);
          delete existing.mass;
          ceilingGridCache.delete(existing);
        } else (f.ceilingGrids??=[]).push(Object.assign(next,{id:uid()}));
        selection={type:'ceilingGrid',id:existing?.id??next.id};
        tool='select';
        cancelDraft();
      });
    });
  const fields=$('dialogFields'),form=fields.closest('form');
  const update=()=>{
    const data=new FormData(form);
    $('ceilingDesignPreview').innerHTML=ceilingGridSummary(check(data),ceilingDesignInput(data,e));
  };
  for(const field of fields.querySelectorAll('select,input')) field.oninput=update;
  update();
}
function addCeilingGrid(f,p) {
  const room=roomAt(f,p,false);
  if(!room) {toast('Klikni dovnitř uzavřené místnosti.');return;}
  const existing=ceilingGridsOn(f).find(e=>roomAt(f,e.roomAnchor,false)===room);
  if(!existing && ceilingGridsOn(f).length>=100) {toast('Podlaží už má 100 rastrů.');return;}
  editCeilingGrid(f,p,existing);
}
function renderCeilingGridProperties(e,f) {
  $('properties').innerHTML='<strong class="inspector-title">Rastr SDK podhledu</strong>'+ceilingGridSummary(ceilingGridLayout(e,f),e)+
    '<div class="form-actions"><button class="secondary" id="editCeilingGrid">Upravit rastr</button>'+
    '<button class="danger" id="removeCeilingGrid">Smazat</button></div>';
  $('editCeilingGrid').onclick=()=>editCeilingGrid(f,e.roomAnchor,e);
  $('removeCeilingGrid').onclick=deleteSelection;
}
function drawCeilingGrid(e,f,tx,active) {
  const {main=[],mount=[],ud=[],cutEdges=[],hangers=[]}=ceilingGridLayout(e,f);
  ctx.save();
  ctx.lineWidth=active?1.6:1;
  ctx.strokeStyle=active?'#087059':'#506992';
  for(const {a,b} of main) line(tx.p(a),tx.p(b));
  for(const {a,b} of ud) line(tx.p(a),tx.p(b));
  ctx.setLineDash([4,4]);
  for(const {a,b} of mount) line(tx.p(a),tx.p(b));
  const ink=ctx.strokeStyle;
  ctx.strokeStyle='#ac6029';
  for(const {a,b} of cutEdges) line(tx.p(a),tx.p(b));
  ctx.setLineDash([]);
  ctx.fillStyle=ink;
  for(const p of hangers) {
    const {x,y}=tx.p(p);
    ctx.fillRect(x-1.5,y-1.5,3,3);
  }
  const anchor=tx.p(e.roomAnchor);
  ctx.fillRect(anchor.x-3,anchor.y-3,6,6);
  ctx.restore();
  queuePlanLabel('ceilingGrid','SDK podhled',anchor,active?'#087059':'#506992');
}

function validWallGrid(e) {
  return !!e && Number.isInteger(e.spacing) && finite(e.spacing,100,625) && ['cw','ua'].includes(e.jambs);
}

function wallGridLayout(w,f,e) {
  const length=distance(w.a,w.b),height=wallHeight(w,f),spacing=e.spacing/1000;
  const openings=w.openings.filter(o=>phaseOf(o)!=='removed');
  const parts=openings.flatMap(o=>o.pocket?
    [{left:o.offset-o.width/2,right:o.offset+o.width/2,low:0,top:o.height}]:openingParts(o));
  const cuts=new Map([[0,'cw'],[length,'cw']]);
  for(const o of openings) {
    const kind=!o.pocket && openingHasDoor(o)?e.jambs:'cw';
    for(const x of [o.offset-o.width/2,o.offset+o.width/2]) {
      const at=clamp(x,0,length);
      if(cuts.get(at)!=='ua') cuts.set(at,kind);
    }
  }
  const boundaries=[...cuts.keys()];
  const vertical=[];
  const addStud=(x,kind)=>{
    const gaps=parts.filter(p=>p.left+1e-7<x && x<p.right-1e-7).map(p=>[p.low,p.top]);
    for(const [low,top] of wallExposedIntervals(0,height,gaps)) vertical.push({x,low,top,kind});
  };
  for(const [x,kind] of cuts) addStud(x,kind);
  for(let step=1;step*spacing<length-1e-7;step++) {
    const x=step*spacing;
    if(!boundaries.some(at=>Math.abs(at-x)<1e-7)) addStud(x,'cw');
  }
  const horizontal=[{left:0,right:length,z:height}];
  const baseGaps=parts.filter(p=>p.low<1e-7).map(p=>[p.left,p.right]);
  for(const [left,right] of wallExposedIntervals(0,length,baseGaps)) horizontal.push({left,right,z:0});
  for(const o of openings) {
    const left=o.offset-o.width/2,right=o.offset+o.width/2,top=o.sill+o.height;
    if(top<height-1e-7) horizontal.push({left,right,z:top});
    for(const part of openingParts(o)) if(part.low>1e-7) {
      horizontal.push({left:part.left,right:part.right,z:part.low});
    }
  }
  return {length,height,vertical,horizontal,parts};
}

function wallGridPreview(layout) {
  const {length,height,vertical,horizontal,parts}=layout;
  const inset=12,scale=Math.min(680/length,260/height);
  const x=at=>round(inset+at*scale,.01),y=z=>round(inset+(height-z)*scale,.01);
  const viewWidth=x(length)+inset,viewHeight=y(0)+inset;
  const path=(lines,color)=>'<path d="'+lines.join(' ')+'" stroke="'+color+'" stroke-width="1.5" fill="none"/>';
  const serial=kind=>vertical.filter(s=>s.kind===kind).map(s=>'M '+x(s.x)+' '+y(s.low)+' V '+y(s.top));
  const holes=parts.map(({left,right,low,top})=>{
    return '<rect x="'+x(left)+'" y="'+y(top)+'" width="'+round((right-left)*scale,.01)+'" height="'+round((top-low)*scale,.01)+
      '" fill="#f1f5f5" stroke="#9ca9a6" stroke-dasharray="4 3"/>';
  }).join('');
  return '<svg class="wall-grid-preview" viewBox="0 0 '+viewWidth+' '+viewHeight+'" role="img" aria-label="Pohled na rastr SDK příčky">'+
    holes+path(horizontal.map(s=>'M '+x(s.left)+' '+y(s.z)+' H '+x(s.right)),'#315c83')+
    path(serial('cw'),'#147459')+path(serial('ua'),'#a85727')+'</svg>';
}

function wallGridSummary(layout) {
  const {vertical,horizontal,length,height}=layout;
  const studs=kind=>{
    const items=vertical.filter(s=>s.kind===kind);
    return items.length+' ks · '+lengthText(items.reduce((sum,s)=>sum+s.top-s.low,0));
  };
  return levelList([['Délka × výška',lengthText(length)+' × '+lengthText(height)],['Stojiny CW',studs('cw')],
    ['Stojiny UA',studs('ua')],['Vodorovné profily UW',lengthText(horizontal.reduce((sum,s)=>sum+s.right-s.left,0))]]);
}

function wallGridDialog(w,f) {
  const e=w.sdkGrid??{spacing:625,jambs:'cw'};
  const fields=millimeterField('spacing','Max. osová rozteč CW stojin',e.spacing,100,625)+
    buildingSelect('jambs','Ostění otočných dveří',{cw:'Stojiny CW',ua:'Zesílené stojiny UA'},e.jambs);
  const remove=w.sdkGrid?'<div class="form-actions"><button type="button" class="danger" id="removeWallGrid">Odebrat rastr</button></div>':'';
  openDialog('Rastr SDK příčky',grid(fields)+'<div id="wallGridPreview"></div>'+
    '<p class="form-note">Zeleně CW, modře UW, oranžově UA. Výkaz uvádí geometrické délky bez prořezu, kotev a systémových výztuh. '+
    'Ostění zvol podle typu zárubně, světlé šířky, výšky příčky a hmotnosti křídla. Polohy krátkých stojin dolaď podle spár opláštění a pouzdra. '+
    sourceLink(buildingSources.rigipsPartition,'Montáž příček Rigips')+'</p>'+remove,'Uložit rastr',data=>{
      const next={spacing:Number(data.get('spacing')),jambs:data.get('jambs')};
      if(!validWallGrid(next)) return 'Zkontroluj rozteč stojin.';
      if(wallGridLayout(w,f,next).vertical.length>4500) return 'Pro tento počet stojin rozděl stěnu na kratší úseky.';
      commit(()=>{w.sdkGrid=next;tool='select';selection={type:'wall',id:w.id};cancelDraft();});
    });
  const host=$('dialogFields'),read=name=>host.querySelector('[name="'+name+'"]').value;
  const update=()=>{
    const next={spacing:Number(read('spacing')),jambs:read('jambs')};
    if(!validWallGrid(next)) {$('wallGridPreview').textContent='';return;}
    const layout=wallGridLayout(w,f,next);
    $('wallGridPreview').innerHTML=layout.vertical.length>4500?'<p class="form-note">Rozděl stěnu na kratší úseky.</p>':
      wallGridPreview(layout)+wallGridSummary(layout);
  };
  for(const field of host.querySelectorAll('input,select')) field.oninput=update;
  if(w.sdkGrid) $('removeWallGrid').onclick=()=>{
    $('dialog').close();
    commit(()=>{delete w.sdkGrid;tool='select';selection={type:'wall',id:w.id};});
  };
  update();
}

function drawWallGrid(w,f,tx) {
  const {vertical}=wallGridLayout(w,f,w.sdkGrid),axis=unit(w.a,w.b),normal=point(-axis.y,axis.x);
  ctx.save();
  ctx.lineWidth=1.4;
  for(const stud of vertical) {
    if(stud.low>1e-7) continue;
    const p=offsetPoint(w.a,axis,stud.x);
    ctx.strokeStyle=stud.kind==='ua'?'#a85727':'#147459';
    line(tx.p(offsetPoint(p,normal,-w.thickness/2)),tx.p(offsetPoint(p,normal,w.thickness/2)));
  }
  ctx.restore();
}
