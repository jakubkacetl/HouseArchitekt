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

const doorSwings={
  startLeft:'Pant u začátku · vlevo od osy',
  endLeft:'Pant u konce · vlevo od osy',
  endRight:'Pant u konce · vpravo od osy',
  startRight:'Pant u začátku · vpravo od osy'
};
const openingHasDoor=o=>!o.pocket && (o.type==='door' || isBalcony(windowVariant(o)));
const doorSwing=o=>o.swing??'startLeft';
const doorOpensRight=o=>doorSwing(o).endsWith('Right');
const doorHingeAtEnd=o=>doorSwing(o).startsWith('end');

function doorSwingField(o) {
  return '<label class="field wide">Směr otevírání<select name="swing">'+Object.entries(doorSwings).map(([id,label])=>
    '<option value="'+id+'"'+(doorSwing(o)===id?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';
}
function steppedDoorSwing(o,steps) {
  const values=Object.keys(doorSwings);
  return values[(values.indexOf(doorSwing(o))+steps+values.length)%values.length];
}
function dragDoorSwing(o,center,start,p) {
  const a=delta2(center,start),b=delta2(center,p);
  const turns=Math.atan2(cross2(a,b),a.x*b.x+a.y*b.y)/(Math.PI/2);
  return steppedDoorSwing(o,Math.round(turns));
}
function validOpeningVariant(o) {
  if(!validDoorDetails(o)) return false;
  if(o.swing!==undefined && (!openingHasDoor(o) || !Object.hasOwn(doorSwings,o.swing))) return false;
  if(o.type==='door') return o.variant===undefined && o.sill===0;
  const kind=windowVariant(o);
  if(!Object.hasOwn(windowVariants,kind) || (isBalcony(kind) && o.sill!==0)) return false;
  return !isAssembly(kind) ||
    (finite(o.doorWidth,.10,o.width-.10+1e-9) && finite(o.windowSill,0,o.height-.05+1e-9));
}
function openingParts(o) {
  const left=o.offset-o.width/2,right=o.offset+o.width/2;
  const kind=windowVariant(o),top=o.sill+o.height;
  if(o.pocket) return pocketOpeningParts(o,left,right);
  if(o.type==='door') return [{left,right,low:o.sill,top,role:'door',leaves:1,swing:doorSwing(o)}];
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
    lengthField('sill','Parapet od podlahy',o.sill,0,30,true)+
    lengthField('doorWidth','Šířka dveří v sestavě',o.doorWidth??defaultWidth,.10,29.90,true)+
    lengthField('windowSill','Parapet okna v sestavě',o.windowSill??Math.min(.9,Math.max(0,o.height-.05)),0,29.95,true);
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
    field('swing',isBalcony(kind));
  };
  const {sill,height,openingTop}=inputs;
  const sillHeight=()=>sill.disabled?0:sill.valueAsNumber;
  const setMeasurement=(input,value)=>{input.value=Number.isFinite(value)?Number(value.toFixed(6)):'';};
  const updateTop=()=>setMeasurement(openingTop,sillHeight()+height.valueAsNumber);
  sill.addEventListener('input',updateTop);
  height.addEventListener('input',updateTop);
  openingTop.addEventListener('input',()=>setMeasurement(height,openingTop.valueAsNumber-sillHeight()));
  select.onchange=()=>{
    update();
    updateTop();
  };
  update();
  updateTop();
}
function openingHandles(o,w,tx) {
  if(o.pocket) return [];
  const axis=unit(w.a,w.b),normal=point(-axis.y,axis.x);
  const center=tx.p(offsetPoint(w.a,axis,o.offset)),half=o.width*tx.s/2;
  const gap=Math.max(1,w.thickness*tx.s)/2+17;
  const handles=[
    {kind:'left',at:offsetPoint(center,axis,-Math.max(half,10))},
    {kind:'right',at:offsetPoint(center,axis,Math.max(half,10))},
    {kind:openingHasDoor(o)?'size':'height',at:offsetPoint(center,normal,-gap)}
  ];
  if(openingHasDoor(o)) handles.push({kind:'swing',at:offsetPoint(center,normal,gap),center});
  return handles;
}
function openingHandleAt(p,tx) {
  if(selection?.type!=='door' && selection?.type!=='window') return null;
  const current=selected();
  return current?openingHandles(current.entity,current.w,tx).find(h=>distance(p,h.at)<=(h.kind==='size'?12:9)):null;
}
function openingHandleCursor(handle,w) {
  if(handle.kind==='swing') return 'pointer';
  if(handle.kind==='height') return 'ns-resize';
  if(handle.kind==='size') return 'move';
  return wallThicknessCursor(unit(w.a,w.b));
}
function drawOpeningHandles(o,w,tx,activeHandle,activeSize) {
  ctx.save();
  ctx.strokeStyle='#087059';
  ctx.fillStyle='#fff';
  ctx.lineWidth=1.6;
  for(const {kind,at:{x,y}} of openingHandles(o,w,tx)) {
    if(kind==='left' || kind==='right') {
      ctx.fillRect(x-4,y-4,8,8);
      ctx.strokeRect(x-4,y-4,8,8);
      continue;
    }
    ctx.beginPath();
    ctx.arc(x,y,kind==='size'?10:8,0,2*Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    if(kind==='height' || kind==='size') {
      ctx.moveTo(x,y-5);ctx.lineTo(x,y+5);
      ctx.moveTo(x-2.5,y-2.5);ctx.lineTo(x,y-5);ctx.lineTo(x+2.5,y-2.5);
      ctx.moveTo(x-2.5,y+2.5);ctx.lineTo(x,y+5);ctx.lineTo(x+2.5,y+2.5);
      if(kind==='size') {
        ctx.moveTo(x-6,y);ctx.lineTo(x+6,y);
        ctx.moveTo(x-3.5,y-2.5);ctx.lineTo(x-6,y);ctx.lineTo(x-3.5,y+2.5);
        ctx.moveTo(x+3.5,y-2.5);ctx.lineTo(x+6,y);ctx.lineTo(x+3.5,y+2.5);
      }
    } else {
      ctx.arc(x,y,4,-Math.PI/2,Math.PI);
      ctx.moveTo(x-2.5,y-4);ctx.lineTo(x+2,y-4);ctx.lineTo(x,y-.5);
    }
    ctx.stroke();
  }
  if(activeHandle && activeHandle!=='swing') {
    const label=lengthText(activeHandle==='height' || activeSize==='height'?o.height:o.width);
    const {at}=openingHandles(o,w,tx).find(h=>h.kind===activeHandle);
    ctx.font='600 12px system-ui';
    const width=ctx.measureText(label).width;
    const x=clamp(at.x+width/2+13,width/2+6,tx.w-width/2-6);
    const y=clamp(at.y-13,10,tx.h-10);
    ctx.fillRect(x-width/2-4,y-8,width+8,16);
    ctx.fillStyle='#087059';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(label,x,y);
  }
  ctx.restore();
}
function resizeOpening(o,w,f,kind,dx,dy) {
  if(kind==='height') {
    const min=isAssembly(windowVariant(o))?o.windowSill+.05:.05;
    let max=Math.min(30,wallHeight(w,f)-o.sill);
    for(const part of openingParts(o)) for(const other of w.openings) {
      if(other===o) continue;
      for(const fixed of openingParts(other)) {
        if(part.left<fixed.right-.00001 && fixed.left<part.right-.00001 && part.low<fixed.top-.00001) {
          max=Math.min(max,fixed.low-o.sill);
        }
      }
    }
    return {height:clamp(round(o.height-dy,.001),Math.min(min,o.height),Math.max(max,o.height))};
  }
  const axis=unit(w.a,w.b),side=kind==='left'?-1:1;
  const edge=o.offset+side*o.width/2,opposite=o.offset-side*o.width/2;
  const min=isAssembly(windowVariant(o))?o.doorWidth+.10:.05;
  const length=distance(w.a,w.b);
  const [start,end]=openingSpanWithLintels(o);
  const lower=side<0?Math.max(edge-start,opposite-30):opposite+min;
  const upper=side<0?opposite-min:Math.min(length-(end-edge),opposite+30);
  const desired=clamp(edge+round(dx*axis.x+dy*axis.y,.001),Math.min(lower,edge),Math.max(upper,edge));
  const changesAt=at=>({width:Math.abs(at-opposite),offset:(at+opposite)/2});
  const parts=openingParts(o),shifted=openingParts({...o,...changesAt(edge+side)});
  const cuts=[desired];
  // Collision status can change only where a moving part edge meets a fixed edge.
  for(let i=0;i<parts.length;i++) for(const other of w.openings) {
    if(other===o) continue;
    for(const fixed of openingParts(other)) {
      const part=parts[i];
      if(part.low>=fixed.top-.00001 || fixed.low>=part.top-.00001) continue;
      if(Math.abs(shifted[i].left-part.left)>.5) cuts.push(edge+fixed.right-part.left);
      if(Math.abs(shifted[i].right-part.right)>.5) cuts.push(edge+fixed.left-part.right);
    }
  }
  const direction=Math.sign(desired-edge);
  let at=edge;
  for(const cut of cuts.filter(x=>x>=Math.min(edge,desired) && x<=Math.max(edge,desired)).sort((a,b)=>(a-b)*direction)) {
    if(openingProblem({...o,...changesAt((at+cut)/2)},w,f)) break;
    at=cut;
  }
  return changesAt(at);
}
function resizeOpeningFromCenter(o,w,f,change) {
  const axis=unit(w.a,w.b),shift=change/2;
  const left=resizeOpening(o,w,f,'left',-axis.x*shift,-axis.y*shift);
  const right=resizeOpening(o,w,f,'right',axis.x*shift,axis.y*shift);
  return {width:change>=0?Math.min(left.width,right.width):Math.max(left.width,right.width)};
}
function splitWall(f,w,offset) {
  const len=distance(w.a,w.b);
  if(f.walls.length>=600) return 'Podlaží už má 600 zdí.';
  if(!finite(offset,.05-1e-9,len-.05+1e-9)) return 'Každý úsek musí mít délku alespoň 50 mm.';
  if(w.openings.some(o=>{
    const [start,end]=openingSpanWithLintels(o);
    return offset>start+1e-8 && offset<end-1e-8;
  })) {
    return 'Stěnu rozděl mimo otvor a uložení jeho překladů.';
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
  if(length<.10) {toast('Pro rozdělení musí být stěna dlouhá alespoň 100 mm.');return;}
  const max=Math.floor((length-.05+1e-9)*1000)/1000;
  openDialog('Rozdělit stěnu',grid(lengthField('splitAt','Vzdálenost od začátku',clamp(round(length/2,.001),.05,max),.05,max,true))+
    '<p class="form-note">Místo rozdělení vyber mimo okno nebo dveře.</p>'+
    '<button type="button" class="secondary" id="pickSplit">Vybrat místo v půdorysu</button>',
  'Rozdělit',data=>splitWall(f,w,readLength(data,'splitAt')));
  $('pickSplit').onclick=()=>{
    $('dialog').close();
    if(view!=='2d') setView('2d');
    tool='split';
    workspaceMode='building';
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
    max=Math.max(0,Math.min(max,len-.05,...w.openings.map(o=>openingSpanWithLintels(o)[0])));
  } else {
    min=Math.min(0,Math.max(min,.05-len,...w.openings.map(o=>openingSpanWithLintels(o)[1]-len)));
  }
  const delta=clamp(shift,min,max);
  const changes={[end]:offsetPoint(p,axis,delta)};
  if(end==='a') changes.openings=w.openings.map(o=>({...o,offset:o.offset-delta}));
  return {changes,moved:Math.abs(delta)>1e-8};
}
function stairHandles(stair,tx) {
  const a=tx.p(stair.a),b=tx.p(stair.b),axis=unit(stair.a,stair.b),normal=point(-axis.y,axis.x);
  const middle=point((a.x+b.x)/2,(a.y+b.y)/2),half=stair.width*tx.s/2;
  const side=offsetPoint(middle,normal,half);
  const corner=offsetPoint(a,normal,-half);
  return [
    {kind:'a',at:offsetPoint(a,axis,-11),from:a,axis},
    {kind:'b',at:offsetPoint(b,axis,11),from:b,axis},
    {kind:'width',at:offsetPoint(side,normal,16),from:side,axis:normal},
    {kind:'rotate',at:offsetPoint(corner,normal,-22),from:corner,pivot:a}
  ];
}
function stairHandleAt(p,tx) {
  if(selection?.type!=='stair') return null;
  const stair=selected()?.entity;
  return stair?stairHandles(stair,tx).find(h=>distance(p,h.at)<=9):null;
}
function stairHandleCursor(handle) {
  return handle.kind==='rotate'?'grab':wallThicknessCursor(handle.axis);
}
function drawStairHandles(stair,tx) {
  ctx.save();
  ctx.strokeStyle=ctx.fillStyle='#087059';
  ctx.lineWidth=1.6;
  for(const {kind,at,from} of stairHandles(stair,tx)) {
    const {x,y}=at;
    line(from,at);
    ctx.fillStyle='#fff';
    if(kind==='a' || kind==='b') {
      ctx.fillRect(x-4,y-4,8,8);
      ctx.strokeRect(x-4,y-4,8,8);
      continue;
    }
    ctx.beginPath();
    if(kind==='width') {
      ctx.moveTo(x,y-6);ctx.lineTo(x+6,y);ctx.lineTo(x,y+6);ctx.lineTo(x-6,y);ctx.closePath();
    } else ctx.arc(x,y,8,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
    if(kind==='rotate') {
      ctx.beginPath();
      ctx.arc(x,y,4,-.35,4.55);
      ctx.stroke();
      line(point(x-.65,y-3.95),point(x-2.4,y-6));
      line(point(x-.65,y-3.95),point(x-2.9,y-2.6));
    }
  }
  ctx.restore();
}
function stairHandleDrag(stair,handle,start,p,scale,event) {
  const dx=(p.x-start.x)/scale,dy=(p.y-start.y)/scale;
  const length=distance(stair.a,stair.b),kind=handle.kind;
  let changes;
  if(kind==='rotate') {
    const {pivot}=handle;
    if(distance(p,pivot)<4) return {changes:{},moved:false,blocked:''};
    const angle=at=>Math.atan2(at.y-pivot.y,at.x-pivot.x);
    const direction=Math.atan2(stair.b.y-stair.a.y,stair.b.x-stair.a.x);
    const degrees=normalAngle(round((direction+angle(p)-angle(start))*180/Math.PI,.1));
    const step=round(degrees,90);
    const snap=!event.ctrlKey && !event.metaKey && (event.shiftKey || Math.abs(degrees-step)<=10);
    const radians=(snap?step:degrees)*Math.PI/180;
    changes={b:offsetPoint(stair.a,point(Math.cos(radians),Math.sin(radians)),length)};
  } else {
    const {axis}=handle,shift=round(dx*axis.x+dy*axis.y,.001);
    if(kind==='width') changes={width:clamp(stair.width+2*shift,.1,20)};
    else {
      const limit=kind==='a'?Math.min(shift,length-.1):Math.max(shift,.1-length);
      changes={[kind]:offsetPoint(stair[kind],axis,limit)};
    }
  }
  const end=changes.a??changes.b;
  if(end && !validPoint(end)) {
    return {changes:{},moved:false,blocked:'Konec schodiště musí zůstat v rozsahu výkresu (−1 000 000 až +1 000 000 mm).'};
  }
  return {changes,moved:end?distance(end,stair[changes.a?'a':'b'])>1e-8:changes.width!==stair.width,blocked:''};
}
function wallThicknessHandle(w,tx) {
  const axis=unit(w.a,w.b),normal=point(-axis.y,axis.x);
  const middle=tx.p(point((w.a.x+w.b.x)/2,(w.a.y+w.b.y)/2));
  const edge=offsetPoint(middle,normal,w.thickness*tx.s/2);
  return {edge,at:offsetPoint(edge,normal,14),normal};
}
function wallThicknessHandleAt(p,tx) {
  if(selection?.type!=='wall') return null;
  const w=selected()?.entity;
  if(!w) return null;
  const handle=wallThicknessHandle(w,tx);
  return distance(p,handle.at)<=10?handle:null;
}
function wallThicknessDrag(w,normal,dx,dy) {
  const change=round(2*(dx*normal.x+dy*normal.y));
  const thickness=change===0?w.thickness:clamp(round(w.thickness+change,.0001),.03,5);
  return {changes:{thickness},moved:thickness!==w.thickness};
}
function wallThicknessCursor(normal) {
  return Math.abs(normal.x)>Math.abs(normal.y)?'ew-resize':'ns-resize';
}
function drawWallHandles(w,tx,showThickness) {
  ctx.save();
  ctx.fillStyle='#fff';
  ctx.strokeStyle='#087059';
  ctx.lineWidth=1.7;
  for(const p of [w.a,w.b]) {
    const at=tx.p(p);
    ctx.fillRect(at.x-4,at.y-4,8,8);
    ctx.strokeRect(at.x-4,at.y-4,8,8);
  }
  const {edge,at,normal}=wallThicknessHandle(w,tx);
  line(edge,at);
  ctx.beginPath();
  ctx.moveTo(at.x,at.y-5);
  ctx.lineTo(at.x+5,at.y);
  ctx.lineTo(at.x,at.y+5);
  ctx.lineTo(at.x-5,at.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if(showThickness) {
    const label=lengthText(w.thickness),center=offsetPoint(at,normal,18);
    ctx.font='600 12px system-ui';
    const width=ctx.measureText(label).width;
    const x=clamp(center.x,width/2+7,tx.w-width/2-7);
    const y=clamp(center.y,10,tx.h-10);
    ctx.fillRect(x-width/2-5,y-9,width+10,18);
    ctx.fillStyle='#087059';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(label,x,y);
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
const roomLabelLimit=300;
const roomLabelsOn=f=>f.roomLabels??[];
const roomLabelPoint=p=>point(round(p.x,.001),round(p.y,.001));
const roomLabelFont='650 14px system-ui';
function addRoomLabel(f,position) {
  const p=roomLabelPoint(position);
  if(!validPoint(p)) {toast('Souřadnice musí být mezi −1 000 000 a +1 000 000 mm.');return;}
  if(roomLabelsOn(f).length>=roomLabelLimit) {toast('Podlaží už má 300 názvů místností.');return;}
  const room=roomAt(f,p),existing=room?roomLabelsOn(f).find(label=>roomAt(f,label.p)===room):null;
  if(existing) {
    selection={type:'room',id:existing.id};
    setTool('select');
    renderProperties();
    $('roomForm').elements.name.focus();
    return;
  }
  const area=room?levelList([['Čistá plocha',roomAreaText(room.area)]]):'';
  openDialog('Pojmenovat místnost',area+grid(textField('name','Název místnosti','')),'Přidat název',data=>{
    const name=data.get('name').trim();
    if(!validName(name)) return 'Zadej název místnosti.';
    const label={id:uid(),name,p};
    freezePlan();
    commit(()=>{
      (f.roomLabels??=[]).push(label);
      selection={type:'room',id:label.id};
      tool='select';
      cancelDraft();
    });
  });
  $('dialogFields').querySelector('input').focus();
}
function renderRoomProperties(label) {
  const room=roomAt(getFloor(),label.p);
  $('properties').innerHTML='<strong class="inspector-title">Název místnosti</strong><form id="roomForm">'+
    grid(textField('name','Název místnosti',label.name))+
    (room?levelList([['Čistá plocha',roomAreaText(room.area)]]):'')+
    '<p class="form-error" id="roomError" role="alert"></p><div class="form-actions">'+
    '<button class="primary">Použít</button><button type="button" id="deleteRoomLabel" class="danger">Smazat</button></div></form>';
  $('roomForm').onsubmit=event=>{
    event.preventDefault();
    const name=new FormData(event.currentTarget).get('name').trim();
    if(!validName(name)) {$('roomError').textContent='Zadej název místnosti.';return;}
    if(name!==label.name) commit(()=>{label.name=name;});
  };
  $('deleteRoomLabel').onclick=deleteSelection;
}
function roomLabelWidth(name) {
  return Math.min(300,ctx.measureText(name).width)+16;
}
function hitRoomLabel(p,scale,f) {
  ctx.save();
  ctx.font=roomLabelFont;
  const hit=[...roomLabelsOn(f)].reverse().find(label=>
    Math.abs(label.p.y-p.y)*scale<=13 && Math.abs(label.p.x-p.x)*scale<=roomLabelWidth(roomLabelText(label,f))/2);
  ctx.restore();
  return hit;
}
function drawRoomLabels(f,tx,drag,chosen) {
  if(!planLabelsVisible('rooms')) return;
  ctx.save();
  ctx.font=roomLabelFont;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  for(const label of roomLabelsOn(f)) {
    const p=label===drag?.entity?drag.changes?.p??label.p:label.p;
    const {x,y}=tx.p(p),text=roomLabelText(label,f,p);
    if(queuePlanLabel('rooms',text,point(x,y),'#172f2c','room')) continue;
    const width=roomLabelWidth(text);
    ctx.beginPath();
    ctx.roundRect(x-width/2,y-12,width,24,5);
    const active=chosen?.id===label.id;
    ctx.fillStyle=active?'#d8eee7':'#fffffff2';
    ctx.fill();
    ctx.strokeStyle=active?'#087059':'#cddbd5';
    ctx.lineWidth=active?1.5:1;
    ctx.stroke();
    ctx.fillStyle='#172f2c';
    ctx.fillText(text,x,y,300);
  }
  ctx.restore();
}
function renderChimneyProperties(c,f) {
  const fields=fieldPoint('a',c.a)+fieldPoint('b',c.b)+lengthField('height','Výška',c.height,.10,50)+
    numberField('flues','Počet průduchů',c.flues,1,4,false,1);
  $('properties').innerHTML='<strong class="inspector-title">Komín</strong><form id="chimneyForm">'+grid(fields)+
    '<p class="form-note">Prázdná výška převezme světlou výšku podlaží ('+lengthText(f.height)+').</p>'+
    '<p id="chimneyError" class="form-error" role="alert"></p><div class="form-actions">'+
    '<button class="primary">Použít</button><button id="deleteChimney" type="button" class="danger">Smazat</button></div></form>';
  $('chimneyForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const next={a:readPoint(data,'a'),b:readPoint(data,'b'),height:readLength(data,'height'),
      flues:Number(data.get('flues'))};
    if(!validChimney(next)) {$('chimneyError').textContent='Strany komína musí být od 100 do 20 000 mm.';return;}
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
  if(!validChimney(next)) {toast('Strany komína musí být od 100 do 20 000 mm.');return;}
  commit(()=>{
    (f.chimneys??=[]).push(next);
    selection={type:'chimney',id:next.id};
    tool='select';
    cancelDraft();
  });
}

const wallJoinTolerance=1e-7;
const cross2=(a,b)=>a.x*b.y-a.y*b.x;
const delta2=(a,b)=>point(b.x-a.x,b.y-a.y);

function wallProfiles(walls) {
  const profiles=walls.map((w,index)=>{
    const length=distance(w.a,w.b),half=w.thickness/2,u=unit(w.a,w.b);
    const local=(x,y)=>point(w.a.x+u.x*x-u.y*y,w.a.y+u.y*x+u.x*y);
    return {w,index,length,half,u,local,start:-half,end:length+half};
  });
  const joints=[];
  for(const p of profiles) {
    for(const end of ['start','end']) {
      const node=end==='start'?p.w.a:p.w.b;
      const ownRay=end==='start'?p.u:point(-p.u.x,-p.u.y);
      const rays=[{profile:p,u:ownRay}];
      let through=false;
      for(const q of profiles) {
        if(q===p) continue;
        if(distance(node,q.w.a)<wallJoinTolerance) rays.push({profile:q,u:q.u});
        else if(distance(node,q.w.b)<wallJoinTolerance) rays.push({profile:q,u:point(-q.u.x,-q.u.y)});
        else {
          const d=delta2(q.w.a,node),along=d.x*q.u.x+d.y*q.u.y;
          if(along>0 && along<q.length && Math.abs(cross2(q.u,d))<wallJoinTolerance) through=true;
        }
      }
      if(!through && rays.every(({u})=>ownRay.x*u.x+ownRay.y*u.y>1-wallJoinTolerance)) continue;
      p[end]=end==='start'?0:p.length;
      if(through || rays.some(({profile})=>profile.index<p.index)) continue;
      const joint=wallCorner(node,rays);
      if(joint) joints.push(joint);
    }
  }
  return {profiles,joints};
}
function wallCorner(node,rays) {
  // Only the gap on the outside of a corner needs a connector. The
  // footprints already overlap in the smaller angles between the walls.
  rays.sort((a,b)=>Math.atan2(a.u.y,a.u.x)-Math.atan2(b.u.y,b.u.x));
  for(let i=0;i<rays.length;i++) {
    const first=rays[(i+1)%rays.length],second=rays[i];
    const u=first.u,v=second.u,denominator=cross2(u,v);
    if(denominator<=wallJoinTolerance) continue;
    const a=offsetPoint(node,point(u.y,-u.x),first.profile.half);
    const b=offsetPoint(node,point(-v.y,v.x),second.profile.half);
    const miter=offsetPoint(a,u,cross2(delta2(a,b),v)/denominator);
    const outline=distance(miter,node)<=4*Math.max(first.profile.half,second.profile.half)
      ?[node,a,miter,b]:[node,a,b];
    const polygon=hull(outline);
    if(polygon.length>=3) return {polygon,walls:[first.profile.w,second.profile.w]};
  }
  return null;
}
function wallRectangle(profile,left=profile.start,right=profile.end) {
  const {local,half}=profile;
  return [local(left,-half),local(right,-half),local(right,half),local(left,half)];
}
function wallProfileSolids(profile,parts,height,add) {
  const cuts=[...new Set([profile.start,profile.end,...parts.flatMap(p=>[p.left,p.right])])].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++) {
    const left=cuts[i-1],right=cuts[i],center=(left+right)/2;
    const holes=parts.filter(p=>center>p.left && center<p.right).sort((a,b)=>a.low-b.low);
    const polygon=wallRectangle(profile,left,right);
    let bottom=0;
    for(const opening of holes) {
      if(opening.low-bottom>wallJoinTolerance) add(polygon,bottom,opening.low);
      bottom=opening.top;
    }
    if(height-bottom>wallJoinTolerance) add(polygon,bottom,height);
  }
}
function wallRegion(polygon,index,bottom=0,top=1) {
  return {polygon,index,bottom,top,minX:Math.min(...polygon.map(p=>p.x)),maxX:Math.max(...polygon.map(p=>p.x)),
    minY:Math.min(...polygon.map(p=>p.y)),maxY:Math.max(...polygon.map(p=>p.y))};
}
function wallRegionsMeet(a,b) {
  const e=wallJoinTolerance;
  return a!==b && a.maxX>=b.minX-e && b.maxX>=a.minX-e && a.maxY>=b.minY-e && b.maxY>=a.minY-e;
}

// Find the span of an edge inside a convex footprint. A shared boundary is
// blocked when the other footprint occupies its outward side or owns the edge.
function wallEdgeOverlap(a,b,region,other) {
  let start=0,end=1;
  const d=delta2(a,b),outward=point(d.y,-d.x),e=wallJoinTolerance;
  for(let i=0;i<other.polygon.length;i++) {
    const p=other.polygon[i],q=other.polygon[(i+1)%other.polygon.length],u=unit(p,q);
    const from=cross2(u,delta2(p,a)),to=cross2(u,delta2(p,b));
    if(Math.abs(from)<=e && Math.abs(to)<=e) {
      if(cross2(u,outward)<0 && region.index<other.index) return null;
      continue;
    }
    if(from< -e && to< -e) return null;
    if(from< -e) start=Math.max(start,from/(from-to));
    else if(to< -e) end=Math.min(end,from/(from-to));
    if(end-start<e) return null;
  }
  return [start,end];
}
function wallExposedIntervals(start,end,covered) {
  const gaps=[];
  for(const [a,b] of covered.sort((x,y)=>x[0]-y[0])) {
    if(b<=start) continue;
    if(a>=end) break;
    if(a-start>wallJoinTolerance) gaps.push([start,a]);
    start=Math.max(start,b);
  }
  if(end-start>wallJoinTolerance) gaps.push([start,end]);
  return gaps;
}
