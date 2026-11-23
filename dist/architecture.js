'use strict';

const windowVariants={
  fixed:'Pevné okno',
  single:'Jednokřídlé okno',
  double:'Dvoukřídlé okno',
  triple:'Tříkřídlé okno',
  balcony:'Jednokřídlé balkonové dveře',
  balconyDouble:'Dvoukřídlé balkonové dveře',
  balconyLeft:'Sestava · dveře u začátku stěny',
  balconyRight:'Sestava · dveře u konce stěny'
};
const windowVariant=o=>o.variant??'double';
const isAssembly=kind=>kind==='balconyLeft' || kind==='balconyRight';
const isBalcony=kind=>kind==='balcony' || kind==='balconyDouble' || isAssembly(kind);

function validOpeningVariant(o) {
  if(o.type==='door') return o.variant===undefined && o.sill===0;
  const kind=windowVariant(o);
  if(!Object.hasOwn(windowVariants,kind) || (isBalcony(kind) && o.sill!==0)) return false;
  return !isAssembly(kind) ||
    (finite(o.doorWidth,.10,o.width-.10+1e-9) && finite(o.windowSill,0,o.height-.05+1e-9));
}
function openingParts(o) {
  const left=o.offset-o.width/2,right=o.offset+o.width/2;
  const kind=windowVariant(o),top=o.sill+o.height;
  if(o.type==='door') return [{left,right,low:o.sill,top,role:'door',leaves:1}];
  if(isAssembly(kind)) {
    const doorFirst=kind==='balconyLeft';
    const join=doorFirst?left+o.doorWidth:right-o.doorWidth;
    return [
      {left:doorFirst?left:join,right:doorFirst?join:right,low:0,top,role:'balcony',leaves:1},
      {left:doorFirst?join:left,right:doorFirst?right:join,low:o.windowSill,top,role:'window',leaves:1}
    ].sort((a,b)=>a.left-b.left);
  }
  const role=isBalcony(kind)?'balcony':'window';
  const leaves={fixed:0,double:2,triple:3,balconyDouble:2}[kind]??1;
  return [{left,right,low:o.sill,top,role,leaves}];
}
function openingVariantFields(o) {
  const kind=windowVariant(o);
  const defaultWidth=clamp(round(o.width*.5,.001),.10,20);
  return '<label class="field wide">Typ otvoru<select name="variant">'+Object.entries(windowVariants).map(([id,label])=>
    '<option value="'+id+'"'+(kind===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
    numberField('sill','Parapet od podlahy (m)',o.sill,0,30,true,.001)+
    numberField('doorWidth','Šířka dveří v sestavě (m)',o.doorWidth??defaultWidth,.10,29.90,true,.001)+
    numberField('windowSill','Parapet okna v sestavě (m)',o.windowSill??Math.min(.9,Math.max(0,o.height-.05)),0,29.95,true,.001);
}
function bindOpeningVariant(form) {
  const inputs=form.elements,select=inputs.namedItem('variant');
  const field=(name,show)=>{
    const input=inputs.namedItem(name);
    input.disabled=!show;
    input.closest('label').hidden=!show;
  };
  const update=()=>{
    const kind=select.value;
    field('sill',!isBalcony(kind));
    field('doorWidth',isAssembly(kind));
    field('windowSill',isAssembly(kind));
  };
  select.onchange=update;
  update();
}
function splitWall(f,w,offset) {
  const len=distance(w.a,w.b);
  if(f.walls.length>=600) return 'Podlaží už má 600 zdí.';
  if(!finite(offset,.05-1e-9,len-.05+1e-9)) return 'Každý úsek musí mít délku alespoň 0,05 m.';
  if(w.openings.some(o=>offset>o.offset-o.width/2+1e-8 && offset<o.offset+o.width/2-1e-8)) {
    return 'Stěnu rozděl mimo okno nebo dveře.';
  }
  const junction=offsetPoint(w.a,unit(w.a,w.b),offset);
  const first=w.openings.filter(o=>o.offset<offset);
  const second=w.openings.filter(o=>o.offset>=offset).map(o=>({...o,offset:o.offset-offset}));
  commit(()=>{
    const next={...w,id:uid(),a:junction,openings:second};
    const index=f.walls.indexOf(w);
    Object.assign(w,{b:junction,openings:first});
    f.walls.splice(index+1,0,next);
    selection={type:'wall',id:next.id};
    tool='select';
    cancelDraft();
  });
}
function wallSplitDialog(f,w) {
  const length=distance(w.a,w.b);
  if(length<.10) {toast('Pro rozdělení musí být stěna dlouhá alespoň 0,10 m.');return;}
  const max=Math.floor((length-.05+1e-9)*1000)/1000;
  openDialog('Rozdělit stěnu',grid(numberField('splitAt','Vzdálenost od začátku (m)',clamp(round(length/2,.001),.05,max),.05,max,true,.001))+
    '<p class="form-note">Místo rozdělení vyber mimo okno nebo dveře.</p>'+
    '<button type="button" class="secondary" id="pickSplit">Vybrat místo v půdorysu</button>',
  'Rozdělit',data=>splitWall(f,w,Number(data.get('splitAt'))));
  $('pickSplit').onclick=()=>{
    $('dialog').close();
    if(view!=='2d') setView('2d');
    tool='split';
    installationPanelOpen=false;
    draft={wallId:w.id};
    hover=null;
    refreshControls();
  };
}
function splitPlacement(p,scale) {
  const w=getFloor().walls.find(w=>w.id===draft?.wallId);
  if(!w) return null;
  const result=nearest(p,w.a,w.b);
  if(result.d>Math.max(w.thickness/2,10/scale)) return null;
  const offset=round(result.offset,.001);
  return {w,offset,p:offsetPoint(w.a,unit(w.a,w.b),offset)};
}
function wallEndAt(f,p,scale) {
  const w=f.walls.find(w=>selection?.type==='wall' && selection.id===w.id);
  if(!w) return null;
  const a=distance(w.a,p),b=distance(w.b,p);
  if(Math.min(a,b)>9/scale) return null;
  return a<=b?'a':'b';
}
function wallLengthDrag(w,end,dx,dy) {
  const axis=unit(w.a,w.b),len=distance(w.a,w.b);
  const shift=round(dx*axis.x+dy*axis.y,.001);
  const p=w[end];
  let min=-Infinity,max=Infinity;
  for(const key of ['x','y']) {
    if(Math.abs(axis[key])<1e-10) continue;
    const a=(-1000-p[key])/axis[key],b=(1000-p[key])/axis[key];
    min=Math.max(min,Math.min(a,b));
    max=Math.min(max,Math.max(a,b));
  }
  if(end==='a') {
    max=Math.max(0,Math.min(max,len-.05,...w.openings.map(o=>o.offset-o.width/2)));
  } else {
    min=Math.min(0,Math.max(min,.05-len,...w.openings.map(o=>o.offset+o.width/2-len)));
  }
  const delta=clamp(shift,min,max);
  const changes={[end]:offsetPoint(p,axis,delta)};
  if(end==='a') changes.openings=w.openings.map(o=>({...o,offset:o.offset-delta}));
  return {changes,moved:Math.abs(delta)>1e-8};
}
function drawWallHandles(w,tx) {
  ctx.save();
  ctx.fillStyle='#fff';
  ctx.strokeStyle='#087059';
  ctx.lineWidth=1.7;
  for(const p of [w.a,w.b]) {
    const at=tx.p(p);
    ctx.fillRect(at.x-4,at.y-4,8,8);
    ctx.strokeRect(at.x-4,at.y-4,8,8);
  }
  ctx.restore();
}

const chimneysOn=f=>f.chimneys??[];
const chimneyHeight=(c,f)=>c.height??f.height;
function validChimney(c) {
  return !!c && validPoint(c.a) && validPoint(c.b) && [Math.abs(c.a.x-c.b.x),Math.abs(c.a.y-c.b.y)].every(v=>finite(v,.10-1e-9,20+1e-9)) &&
    Number.isInteger(c.flues) && finite(c.flues,1,4) && (c.height==null || finite(c.height,.10,50));
}
function chimneyOutline(c) {
  const x=Math.min(c.a.x,c.b.x),y=Math.min(c.a.y,c.b.y);
  const x2=Math.max(c.a.x,c.b.x),y2=Math.max(c.a.y,c.b.y);
  return [point(x,y),point(x2,y),point(x2,y2),point(x,y2)];
}
function chimneyFlues(c) {
  const [a,,b]=chimneyOutline(c);
  const w=b.x-a.x,h=b.y-a.y,alongX=w>=h;
  const step=(alongX?w:h)/c.flues;
  const radius=Math.min(step,alongX?h:w)*.32;
  return Array.from({length:c.flues},(_,i)=>({
    center:alongX?point(a.x+step*(i+.5),a.y+h/2):point(a.x+w/2,a.y+step*(i+.5)),
    radius
  }));
}
function drawChimney(c,tx,active,preview=false) {
  const [a,,b]=chimneyOutline(c).map(tx.p);
  ctx.save();
  ctx.lineWidth=active?2:1.25;
  ctx.fillStyle=preview?'#a8704b21':'#d2baab';
  ctx.strokeStyle=active?'#087059':'#633f31';
  if(preview) ctx.setLineDash([5,4]);
  ctx.fillRect(a.x,a.y,b.x-a.x,b.y-a.y);
  ctx.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);
  for(const {center,radius} of chimneyFlues(c)) {
    const p=tx.p(center);
    ctx.beginPath();
    ctx.fillStyle='#fff';
    ctx.arc(p.x,p.y,radius*tx.s,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
function chimneyMesh(faces,c,f) {
  const holes=chimneyFlues(c).map(({center,radius})=>Array.from({length:16},(_,i)=>{
    const angle=2*Math.PI*i/16;
    return point(center.x+radius*Math.cos(angle),center.y+radius*Math.sin(angle));
  }));
  for(const polygon of cutSlab([chimneyOutline(c)],holes)) {
    prismMesh(faces,polygon,f.z,f.z+chimneyHeight(c,f),[.69,.46,.36]);
  }
}
function chimneyCuts(bottom,top) {
  return project.floors.flatMap(f=>chimneysOn(f).filter(c=>f.z<top-1e-8 && f.z+chimneyHeight(c,f)>bottom+1e-8).map(chimneyOutline));
}
function renderChimneyProperties(c,f) {
  const fields=fieldPoint('a',c.a,.001)+fieldPoint('b',c.b,.001)+numberField('height','Výška (m)',c.height,.10,50,false,.001)+
    numberField('flues','Počet průduchů',c.flues,1,4,false,1);
  $('properties').innerHTML='<strong class="inspector-title">Komín</strong><form id="chimneyForm">'+grid(fields)+
    '<p class="form-note">Prázdná výška převezme světlou výšku podlaží ('+meters(f.height)+').</p>'+
    '<p id="chimneyError" class="form-error" role="alert"></p><div class="form-actions">'+
    '<button class="primary">Použít</button><button id="deleteChimney" type="button" class="danger">Smazat</button></div></form>';
  $('chimneyForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const next={a:readPoint(data,'a'),b:readPoint(data,'b'),height:data.get('height')===''?null:Number(data.get('height')),
      flues:Number(data.get('flues'))};
    if(!validChimney(next)) {$('chimneyError').textContent='Strany komína musí být od 0,10 do 20 m.';return;}
    commit(()=>Object.assign(c,next));
  };
  $('deleteChimney').onclick=deleteSelection;
}
function chimneyClick(f,p) {
  if(chimneysOn(f).length>=100) {toast('Podlaží už má 100 komínů.');return;}
  if(!draft) {
    freezePlan();
    draft={a:p};
    refreshControls();
    return;
  }
  const next={id:uid(),a:draft.a,b:p,flues:1,height:null};
  if(!validChimney(next)) {toast('Strany komína musí být od 0,10 do 20 m.');return;}
  commit(()=>{
    (f.chimneys??=[]).push(next);
    selection={type:'chimney',id:next.id};
    tool='select';
    cancelDraft();
  });
}
