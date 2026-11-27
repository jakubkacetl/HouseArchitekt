'use strict';

const fenceLimit=300, gateLimit=30;
const fencesOn=f=>f.fences??[];
const gateKinds={gate:'Brána',wicket:'Branka'};
const isGate=type=>Object.hasOwn(gateKinds,type);
const fenceMountable=e=>e.system==='electricity' && ['meterCabinet','hds'].includes(e.type) ||
  e.system==='gas' && ['meter','mainValve','valve'].includes(e.type);
const fenceDevicesOn=(f,fence)=>installationOn(f).filter(e=>e.fenceId===fence.id);
const fencePoint=(fence,offset)=>offsetPoint(fence.a,unit(fence.a,fence.b),offset);
const gateEdges=gate=>[gate.offset-gate.width/2,gate.offset+gate.width/2];
const intervalsOverlap=([a,b],[c,d])=>a<d-1e-5 && c<b-1e-5;

function validFence(fence,unique) {
  return fence && unique(fence.id) && validPoint(fence.a) && validPoint(fence.b) && distance(fence.a,fence.b)>=.1-1e-8 &&
    finite(fence.thickness,.03,2) && finite(fence.height,.1,10) && Array.isArray(fence.gates) &&
    fence.gates.length<=gateLimit && fence.gates.every(g=>g && unique(g.id) && isGate(g.type) && typeof g.outward==='boolean' &&
      finite(g.offset,0,3000) && finite(g.width,.3,30) && finite(g.height,.1,fence.height)) &&
    fence.gates.every(g=>!gateProblem(g,fence,[]));
}
function fenceDeviceSpan(e,fence) {
  const {offset}=nearest(e.p,fence.a,fence.b),half=installationPointSize(e)[0]/2;
  return [offset-half,offset+half];
}
function gateProblem(gate,fence,devices) {
  const len=distance(fence.a,fence.b);
  if(!finite(gate.offset,0,len) || !finite(gate.width,.3,30) || !finite(gate.height,.1,fence.height) ||
    gateEdges(gate)[0]<-1e-5 || gateEdges(gate)[1]>len+1e-5) return 'Brána nebo branka musí ležet celá v plotu.';
  if(fence.gates.some(other=>other.id!==gate.id && intervalsOverlap(gateEdges(gate),gateEdges(other)))) {
    return 'Brána nebo branka zasahuje do jiného otvoru.';
  }
  if(devices.some(e=>intervalsOverlap(gateEdges(gate),fenceDeviceSpan(e,fence)))) {
    return 'Brána nebo branka zasahuje do zařízení v plotu.';
  }
  return '';
}
function fenceMountProblem(e,fence) {
  const span=fenceDeviceSpan(e,fence);
  if(nearest(e.p,fence.a,fence.b).d>1e-5 || span[0]<-1e-5 || span[1]>distance(fence.a,fence.b)+1e-5) {
    return 'Zařízení musí ležet celé v úseku plotu.';
  }
  return fence.gates.some(gate=>intervalsOverlap(span,gateEdges(gate)))?'Zařízení umísti mimo bránu nebo branku.':'';
}
function nearestFence(p,scale,f) {
  let best=null;
  for(const fence of fencesOn(f)) {
    const n=nearest(p,fence.a,fence.b);
    if(n.d<=Math.max(fence.thickness/2+3/scale,9/scale) && (!best || n.d<best.d)) best={fence,...n};
  }
  return best;
}
function fenceDevicePlacement(e,p,f,scale,free) {
  if(!fenceMountable(e)) return {p};
  const fence=free?null:fencesOn(f).find(item=>item.id===e.fenceId)??nearestFence(p,scale,f)?.fence;
  if(!fence) return {p,fenceId:null};
  const half=installationPointSize(e)[0]/2,len=distance(fence.a,fence.b);
  const offset=clamp(nearest(p,fence.a,fence.b).offset,half,len-half);
  return {p:fencePoint(fence,offset),fenceId:fence.id};
}
function fenceChange(f,fence,changes) {
  const next={...fence,...changes},len=distance(next.a,next.b);
  if(!validPoint(next.a) || !validPoint(next.b) || len<.1-1e-8) return {blocked:'Plot musí mít délku alespoň 0,10 m.'};
  if(!finite(next.thickness,.03,2) || !finite(next.height,.1,10)) return {blocked:'Zkontroluj výšku a tloušťku plotu.'};
  for(const gate of next.gates) {
    const blocked=gateProblem(gate,next,[]);
    if(blocked) return {blocked};
  }
  const fenceDevices=new Map();
  for(const e of fenceDevicesOn(f,fence)) {
    const p=fencePoint(next,nearest(e.p,fence.a,fence.b).offset);
    const blocked=fenceMountProblem({...e,p},next);
    if(blocked) return {blocked};
    fenceDevices.set(e,p);
  }
  const routes=[];
  for(const route of installationOn(f)) {
    if(installationType(route)[1]!=='route') continue;
    let points=route.points;
    for(const index of [0,points.length-1]) {
      const fixed=route.points[index];
      for(const [device,p] of fenceDevices) {
        if(device.system!==route.system || distance(device.p,fixed)>1e-7) continue;
        if(distance(p,fixed)>1e-7) points=routeWithMovedEndpoint(points,index,p);
        break;
      }
    }
    if(points===route.points) continue;
    if(!validInstallation({...route,points})) return {blocked:'Posun by zkrátil úsek připojené trasy pod 0,02 m.'};
    routes.push([route,points]);
  }
  return {changes,fenceDevices,routes};
}
function applyPlanChanges(entity,{changes,fenceDevices,routes}) {
  Object.assign(entity,changes);
  for(const [device,p] of fenceDevices??[]) device.p=p;
  for(const [route,points] of routes??[]) route.points=points;
}

function hitFence(p,scale,f) {
  const hit=nearestFence(p,scale,f);
  if(!hit) return null;
  const {fence,offset}=hit;
  const gate=fence.gates.find(g=>Math.abs(offset-g.offset)<=g.width/2);
  return gate?{type:gate.type,id:gate.id,fenceId:fence.id}:{type:'fence',id:fence.id};
}
function gateCandidate(p,scale,f,type) {
  const hit=nearestFence(p,scale,f);
  if(!hit) return null;
  const len=distance(hit.fence.a,hit.fence.b),width=Math.max(.3,Math.min(type==='gate'?3:1,Math.floor(len*1000+1e-6)/1000));
  const height=Math.min(1.5,hit.fence.height);
  const gate={type,width,offset:clamp(round(hit.offset,.01),width/2,len-width/2),height,outward:false};
  return {...hit,gate,blocked:gateProblem(gate,hit.fence,fenceDevicesOn(f,hit.fence))};
}
function movedGate(f,fence,gate,dx,dy) {
  const axis=unit(fence.a,fence.b),half=gate.width/2;
  const offset=clamp(gate.offset+round(dx*axis.x+dy*axis.y,.001),half,distance(fence.a,fence.b)-half);
  const blocked=gateProblem({...gate,offset},fence,fenceDevicesOn(f,fence));
  return {blocked,changes:Math.abs(offset-gate.offset)>1e-8?{offset}:{}};
}
function fenceDevicePose(e,f,depth) {
  const fence=e.fenceId && fencesOn(f).find(item=>item.id===e.fenceId);
  if(!fence) return {p:e.p,angle:0};
  const axis=unit(fence.a,fence.b);
  return {p:offsetPoint(e.p,point(axis.y,-axis.x),(fence.thickness+depth)/2+.002),
    angle:Math.atan2(axis.y,axis.x)};
}
function addGate(p,scale,f) {
  const hit=gateCandidate(p,scale,f,tool);
  if(!hit) {toast('Klikni na úsek plotu.');return;}
  if(hit.blocked) {toast(hit.blocked);return;}
  const {fence,gate}=hit;
  if(fence.gates.length>=gateLimit) {toast('Úsek plotu už má 30 otvorů.');return;}
  commit(()=>{
    gate.id=uid();
    fence.gates.push(gate);
    selection={type:gate.type,id:gate.id,fenceId:fence.id};
    tool='select';
    cancelDraft();
  });
}
function renderFenceProperties({entity,f,fence}) {
  const isFence=entity===fence;
  const fields=isFence?fieldPoint('a',entity.a,.001)+fieldPoint('b',entity.b,.001)+
    numberField('thickness','Tloušťka (m)',entity.thickness,.03,2,false,.001)+
    numberField('height','Výška (m)',entity.height,.1,10,false,.001):
    numberField('width','Šířka (m)',entity.width,.3,30,false,.001)+
    numberField('height','Výška (m)',entity.height,.1,fence.height,false,.001)+
    numberField('offset','Střed od začátku plotu (m)',entity.offset,0,distance(fence.a,fence.b),true,.001)+
    '<label class="toolbar-check"><input name="outward" type="checkbox"'+(entity.outward?' checked':'')+'> Obrátit směr otevírání</label>';
  $('properties').innerHTML=installationMarkup(isFence?'Plot':gateKinds[entity.type],grid(fields),
    isFence?'<p class="form-note">Délka úseku '+meters(distance(entity.a,entity.b))+'. Vložená zařízení a otvory se posouvají s plotem.</p>':'');
  $('deleteInstallation').onclick=deleteSelection;
  $('installationForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget),n=key=>Number(data.get(key));
    const changes=isFence?{a:readPoint(data,'a'),b:readPoint(data,'b'),thickness:n('thickness'),height:n('height')}:
      {width:n('width'),height:n('height'),offset:n('offset'),outward:data.has('outward')};
    const result=isFence?fenceChange(f,fence,changes):
      {changes,blocked:gateProblem({...entity,...changes},fence,fenceDevicesOn(f,fence))};
    if(result.blocked) {$('installationError').textContent=result.blocked;return;}
    commit(()=>applyPlanChanges(entity,result));
  };
}

function fenceSections(fence) {
  const sections=[];
  let from=0;
  for(const gate of [...fence.gates].sort((a,b)=>a.offset-b.offset)) {
    const [left,right]=gateEdges(gate);
    if(left>from+1e-5) sections.push([from,left]);
    from=right;
  }
  const len=distance(fence.a,fence.b);
  if(len>from+1e-5) sections.push([from,len]);
  return sections;
}
function drawGate(fence,gate,tx,selected=false,preview=false) {
  const [left,right]=gateEdges(gate);
  const a=tx.p(fencePoint(fence,left)),b=tx.p(fencePoint(fence,right));
  const direction=gate.outward?-1:1,axis=unit(a,b),normal=point(-axis.y*direction,axis.x*direction);
  const double=gate.type==='gate',radius=gate.width*tx.s/(double?2:1);
  const angle=Math.atan2(axis.y,axis.x),swing=direction*Math.PI/2;
  ctx.save();
  ctx.strokeStyle=gate.blocked?'#a13f35':selected?'#087059':'#51615b';
  ctx.lineWidth=selected?2:1;
  ctx.setLineDash(preview?[4,3]:[]);
  for(const [hinge,start,end] of double?[[a,angle,angle+swing],[b,angle+Math.PI,angle+Math.PI-swing]]:[[a,angle,angle+swing]]) {
    line(hinge,offsetPoint(hinge,normal,radius));
    ctx.beginPath();
    ctx.arc(hinge.x,hinge.y,radius,start,end,end<start);
    ctx.stroke();
  }
  ctx.setLineDash([4,3]);
  line(a,b);
  ctx.restore();
}
function drawFence(fence,tx,chosen) {
  const active=chosen?.id===fence.id;
  ctx.save();
  ctx.strokeStyle=active?'#087059':'#4e5e57';
  ctx.lineWidth=Math.max(2,fence.thickness*tx.s);
  for(const [a,b] of fenceSections(fence)) line(tx.p(fencePoint(fence,a)),tx.p(fencePoint(fence,b)));
  ctx.restore();
  for(const gate of fence.gates) drawGate(fence,gate,tx,gate.id===chosen?.id);
}
function fenceOutline(fence) {
  const axis=unit(fence.a,fence.b),normal=point(-axis.y,axis.x),half=fence.thickness/2;
  return [offsetPoint(fence.a,normal,half),offsetPoint(fence.a,normal,-half),
    offsetPoint(fence.b,normal,half),offsetPoint(fence.b,normal,-half)];
}
function fenceDrawingBounds(fence) {
  const axis=unit(fence.a,fence.b);
  return [...fenceOutline(fence),...fence.gates.flatMap(gate=>{
    const [left,right]=gateEdges(gate),reach=gate.width/(gate.type==='gate'?2:1);
    const normal=point(-axis.y,axis.x),sign=gate.outward?-1:1;
    return [offsetPoint(fencePoint(fence,left),normal,reach*sign),offsetPoint(fencePoint(fence,right),normal,reach*sign)];
  })];
}
function fenceMesh(faces,fence,f) {
  const axis=unit(fence.a,fence.b),normal=point(-axis.y,axis.x);
  const toWorld=(along,across,up)=>{
    const p=offsetPoint(fencePoint(fence,along),normal,across);
    return vertex(p.x,p.y,f.z+up);
  };
  const half=fence.thickness/2;
  for(const [a,b] of fenceSections(fence)) box(faces,toWorld,a,b,-half,half,0,fence.height,[.57,.65,.61]);
  for(const gate of fence.gates) {
    const [left,right]=gateEdges(gate);
    const thickness=Math.min(.04,half);
    const spans=gate.type==='gate'?[[left,gate.offset],[gate.offset,right]]:[[left,right]];
    for(const [a,b] of spans) box(faces,toWorld,a+.015,b-.015,-thickness,thickness,.04,gate.height,[.33,.43,.40]);
  }
}
