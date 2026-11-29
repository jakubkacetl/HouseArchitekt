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
  eclisse:'https://www.eclisse.cz/ke-stazeni/classic-collection/jednokridle',
  exterior:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=524295',
  rigips:'https://www.rigips.cz/jak-na-to/jak-na-montaz-zaveseneho-podhledu-na-krizovem-rostu/'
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

function doorDimensions(category,system,width,height) {
  if(category==='pocket') {
    if(![600,700,800,900,1000,1100].includes(width) || ![1970,2100].includes(height)) return null;
    const masonry=system==='masonry';
    const caseWidth=2*width+(masonry?160:152),caseHeight=height===1970?2065:2190;
    return {width:caseWidth+(masonry?35:0),height:caseHeight+(masonry?20:0),caseWidth,caseHeight,passage:width+70};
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
  if(!e || !['sdk','masonry'].includes(e.system) || !['start','end'].includes(e.side)) return false;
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
  const systemOptions=pocket?{masonry:'ECLISSE Classic Jednokřídlé · do zdiva',sdk:'ECLISSE Classic Jednokřídlé · do SDK'}:
    {normal:'SAPELI · běžná obložková zárubeň',latente:'SAPELI · obložková zárubeň Latente',manual:'Přímo rozměr stavebního otvoru'};
  const measuredWidth=existing?Math.round(existing.width*1000):900;
  const measuredHeight=existing?Math.round(existing.height*1000):2050;
  const fields=(category==='exterior'?'<input type="hidden" name="system" value="manual">':buildingSelect('system','Systém',systemOptions,system))+
    (pocket?buildingSelect('width','Čistá šířka průchodu (mm)',{600:600,700:700,800:800,900:900,1000:1000,1100:1100},String(existing?.pocket?.clearWidth??800))+
      buildingSelect('height','Čistá výška průchodu (mm)',{1970:1970,2100:2100},String(existing?.pocket?.clearHeight??1970))+
      buildingSelect('side','Kapsa směrem', {start:'K začátku zdi',end:'Ke konci zdi'},existing?.pocket?.side??'end'):
      millimeterField('width','Šířka',system==='manual'?measuredWidth:800,300,10000)+
      millimeterField('height','Výška od hotové podlahy',system==='manual'?measuredHeight:1970,500,10000));
  const note=pocket?'Rozměr zahrnuje průchod i kapsu. Pro montáž ověř rozměr dodaného pouzdra, rezervu a hotovou tloušťku stěny.':
    interior?'U zárubní SAPELI zadej objednací rozměr dveří. U ruční volby zadej rozměr otvoru podle výrobce.':
      'Rozměr stavebního otvoru zadej podle montážního podkladu konkrétní sestavy včetně prahu.';
  const source=pocket?sourceLink(buildingSources.eclisse,'Technické listy ECLISSE'):interior?sourceLink(buildingSources.sapeli,'Tabulka SAPELI'):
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
    const resolved=doorDimensions(category,selected,Number(area.querySelector('[name="width"]').value),Number(area.querySelector('[name="height"]').value));
    const size=resolved?mmSize(resolved.width,resolved.height):'';
    const openingLabel=selected==='sdk'?'Montážní prostor podle rozměru pouzdra':'Stavební otvor od hotové podlahy';
    $('doorSizePreview').textContent=resolved?openingLabel+' '+size+
      (selected==='masonry'?' · vlastní pouzdro '+mmSize(resolved.caseWidth,resolved.caseHeight):''):'';
  };
  for(const field of area.querySelectorAll('select,input')) field.oninput=update;
  update();
}

const ceilingGridsOn=f=>f.ceilingGrids??[];
function validCeilingGrid(e) {
  return !!e && validPoint(e.roomAnchor) && ['x','y'].includes(e.direction) &&
    Number.isInteger(e.mount) && finite(e.mount,100,500) &&
    Number.isInteger(e.main) && finite(e.main,100,1000) &&
    Number.isInteger(e.hanger) && finite(e.hanger,100,900);
}
const ceilingGridCache=new WeakMap();
function ceilingGridLayout(e,f) {
  const room=roomAt(f,e.roomAnchor,false);
  if(!room) return {error:'Pro rastr vyber místnost s uzavřeným obvodem.'};
  const cached=ceilingGridCache.get(e);
  if(cached?.room===room) return cached.layout;
  const vertices=room.pieces.flat();
  if(['x','y'].some(key=>Math.max(...vertices.map(p=>p[key]))-Math.min(...vertices.map(p=>p[key]))>80)) {
    return {error:'Rastr podporuje místnosti do 80 m v každém směru.'};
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
  ceilingGridCache.set(e,{room,layout});
  return layout;
}
function ceilingGridFields(e) {
  return buildingSelect('direction','Směr nosných profilů',{x:'Podél osy X',y:'Podél osy Y'},e.direction)+
    millimeterField('main','Rozteč nosných CD profilů',e.main,100,1000)+
    millimeterField('mount','Rozteč montážních CD profilů',e.mount,100,500)+
    millimeterField('hanger','Rozteč závěsů na nosném profilu',e.hanger,100,900);
}
function ceilingGridSummary(layout) {
  if(layout.error) return '<p class="form-note">'+layout.error+'</p>';
  return levelList([['Čistá plocha podhledu',roomAreaText(layout.area)],['Nosné CD profily',meters(layout.mainLength)],
    ['Montážní CD profily',meters(layout.mountLength)],['Závěsy',layout.hangers.length+' ks'],
    ['Křížové spojky',layout.connectors+' ks']]);
}
function editCeilingGrid(f,p,existing=null) {
  const e=existing??{roomAnchor:p,direction:'x',main:1000,mount:500,hanger:900};
  openDialog(existing?'Upravit rastr SDK podhledu':'Rastr SDK podhledu',grid(ceilingGridFields(e))+
    '<p class="form-note">Dvouúrovňový křížový rošt Rigips. Výkaz vychází z zakreslených úseků bez prořezu. Rozteče závisejí na konkrétní skladbě a zatížení. '+
    sourceLink(buildingSources.rigips,'Montážní podklad Rigips')+'</p>',existing?'Použít':'Zakreslit',data=>{
      const next={...e,direction:data.get('direction'),main:Number(data.get('main')),mount:Number(data.get('mount')),hanger:Number(data.get('hanger'))};
      if(!validCeilingGrid(next)) return 'Zkontroluj rozteč profilů a závěsů.';
      const layout=ceilingGridLayout(next,f);
      if(layout.error) return layout.error;
      commit(()=>{
        if(existing) Object.assign(existing,next);
        else (f.ceilingGrids??=[]).push(Object.assign(next,{id:uid()}));
        if(existing) ceilingGridCache.delete(existing);
        selection={type:'ceilingGrid',id:existing?.id??next.id};
        tool='select';
        cancelDraft();
      });
    });
}
function addCeilingGrid(f,p) {
  const room=roomAt(f,p,false);
  if(!room) {toast('Klikni dovnitř uzavřené místnosti.');return;}
  const existing=ceilingGridsOn(f).find(e=>roomAt(f,e.roomAnchor,false)===room);
  if(!existing && ceilingGridsOn(f).length>=100) {toast('Podlaží už má 100 rastrů.');return;}
  editCeilingGrid(f,p,existing);
}
function renderCeilingGridProperties(e,f) {
  $('properties').innerHTML='<strong class="inspector-title">Rastr SDK podhledu</strong>'+ceilingGridSummary(ceilingGridLayout(e,f))+
    '<div class="form-actions"><button class="secondary" id="editCeilingGrid">Upravit rastr</button>'+
    '<button class="danger" id="removeCeilingGrid">Smazat</button></div>';
  $('editCeilingGrid').onclick=()=>editCeilingGrid(f,e.roomAnchor,e);
  $('removeCeilingGrid').onclick=deleteSelection;
}
function drawCeilingGrid(e,f,tx,active) {
  const {main=[],mount=[],hangers=[]}=ceilingGridLayout(e,f);
  ctx.save();
  ctx.lineWidth=active?1.6:1;
  ctx.strokeStyle=active?'#087059':'#506992';
  for(const {a,b} of main) line(tx.p(a),tx.p(b));
  ctx.setLineDash([4,4]);
  for(const {a,b} of mount) line(tx.p(a),tx.p(b));
  ctx.setLineDash([]);
  ctx.fillStyle=ctx.strokeStyle;
  for(const p of hangers) {
    const {x,y}=tx.p(p);
    ctx.fillRect(x-1.5,y-1.5,3,3);
  }
  const anchor=tx.p(e.roomAnchor);
  ctx.fillRect(anchor.x-3,anchor.y-3,6,6);
  ctx.restore();
  queuePlanLabel('SDK podhled',anchor,active?'#087059':'#506992');
}
