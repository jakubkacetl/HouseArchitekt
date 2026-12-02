'use strict';

let highlightedCircuit='',reviewMarker=null;
function drawReviewMarker(f,tx) {
  if(reviewMarker?.floor!==f) return;
  const {x,y}=tx.p(reviewMarker.p);
  ctx.save();
  ctx.strokeStyle='#9b302e';
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.arc(x,y,13,0,Math.PI*2);
  ctx.stroke();
  ctx.restore();
}
function circuitMatches(e,f,key) {
  if(circuitKey(e.circuit)===key) return true;
  return e.type==='panel' && installationOn(f).some(route=>route.system==='electricity' && route.points &&
    circuitKey(route.circuit)===key && phaseVisible(route) && [route.points[0],route.points.at(-1)].some(p=>distance(p,e.p)<.012));
}
function circuitOverview() {
  openDialog('Okruhy u rozvaděče','<label class="field wide">Okruh<select id="reviewCircuit" name="circuit">'+
    '<option value="">Bez zvýraznění</option>'+electricalCircuits().map(name=>'<option value="'+escapeHtml(circuitKey(name))+'"'+
    (highlightedCircuit===circuitKey(name)?' selected':'')+'>'+escapeHtml(name)+'</option>').join('')+'</select></label><div id="circuitDetails"></div>',
    'Použít',data=>{
      highlightedCircuit=data.get('circuit');
      if(highlightedCircuit) {revealInstallationLayer('electricity');setView('2d');}
      requestDraw();
    });
  const select=$('reviewCircuit');
  function render() {
    const rows=orderedFloors(project.floors).flatMap(f=>installationOn(f)
      .filter(e=>e.system==='electricity' && phaseVisible(e) && select.value && circuitMatches(e,f,select.value))
      .map(e=>{
        const room=roomNameAt(f,e.p??e.points.at(-1));
        return [escapeHtml(f.name+(room?' · '+room:'')),escapeHtml(e.name||installationType(e)[0])];
      }));
    $('circuitDetails').innerHTML=rows.length?levelList(rows):'<p class="form-note">Okruh přiřadíš ve vlastnostech elektroinstalace.</p>';
  }
  select.onchange=render;
  render();
}
const installationLabel=e=>e.name||installationType(e)[0];
const installed=e=>phaseOf(e)!=='removed';
const reviewedLinks=()=>projectRouteLinks(project.floors).filter(({e,target})=>installed(e) && installed(target.e) && compatibleRouteCircuit(e,target.e));
function routeConnections(e,f,routes,anchors) {
  const path=installationRoutePath(e,f.z);
  const candidates=routes.filter(other=>other!==e && other.system===e.system && compatibleRouteCircuit(e,other))
    .map(other=>routeWithDeviceDrops(other,f));
  return routeEnds.map(end=>{
    const p=path[endpointIndex(e,end)];
    return anchors.has(e.id+':'+end) || !!routeDropDevice(e,f,p) ||
      candidates.some(other=>other.slice(1).some((b,i)=>spatialDistance(p,closestPoint3(p,other[i],b))<.012));
  });
}
const dot3=(p,q)=>p.reduce((sum,v,i)=>sum+v*q[i],0);
const delta3=(a,b)=>b.map((v,i)=>v-a[i]);
const step3=(p,dir,t)=>p.map((v,i)=>v+dir[i]*t);
function closestPoint3(p,a,b) {
  const dir=delta3(a,b),length=dot3(dir,dir);
  return length?step3(a,dir,clamp(dot3(dir,delta3(a,p))/length,0,1)):a;
}
function closestSegments(a,b,c,d) {
  const u=delta3(a,b),v=delta3(c,d),w=delta3(c,a);
  const uu=dot3(u,u),vv=dot3(v,v),uv=dot3(u,v),uw=dot3(u,w),vw=dot3(v,w),det=uu*vv-uv*uv;
  if(det>uu*vv*1e-10) {
    const t=(uv*vw-vv*uw)/det,s=(uu*vw-uv*uw)/det;
    if(t>=0 && t<=1 && s>=0 && s<=1) return [step3(a,u,t),step3(c,v,s)];
  }
  const candidates=[[a,closestPoint3(a,c,d)],[b,closestPoint3(b,c,d)],[closestPoint3(c,a,b),c],[closestPoint3(d,a,b),d]];
  return candidates.reduce((best,pair)=>spatialDistance(...pair)<spatialDistance(...best)?pair:best);
}
function segmentBoxHit(a,b,origin,angle,half,radius) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const local=p=>{
    const [x,y,z]=delta3(origin,p);
    return [x*c+y*s,-x*s+y*c,z];
  };
  const start=local(a),end=local(b);
  let min=0,max=1;
  for(let i=0;i<3;i++) {
    const bound=half[i]+radius,d=end[i]-start[i];
    if(Math.abs(d)<1e-9) {if(Math.abs(start[i])>=bound) return null;continue;}
    const t1=(-bound-start[i])/d,t2=(bound-start[i])/d;
    min=Math.max(min,Math.min(t1,t2));
    max=Math.min(max,Math.max(t1,t2));
    if(max<=min) return null;
  }
  return step3(a,delta3(a,b),(min+max)/2);
}
function deviceVolume(e,floor) {
  const origin=vertex(e.p.x,e.p.y,floor.z+(e.mountHeight??defaultInstallationElevation(e,'point')));
  const half=installationPointSize(e).map(n=>n/2),angle=(e.angle??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  return {e,floor,origin,half,angle,axes:[[c,s,0],[-s,c,0]]};
}
function deviceVolumesMeet(one,two) {
  const delta=delta3(one.origin,two.origin);
  if(Math.abs(delta[2])>=one.half[2]+two.half[2]) return false;
  const radius=(volume,axis)=>volume.axes.reduce((sum,local,i)=>sum+Math.abs(dot3(axis,local))*volume.half[i],0);
  return [...one.axes,...two.axes].every(axis=>Math.abs(dot3(axis,delta))<radius(one,axis)+radius(two,axis)-1e-8);
}
// At an intentional shared endpoint, exclude only the local fitting volume.
function segmentOverlapOutsideJoint(one,two,allowJoint) {
  const clearance=one.r+two.r;
  const near=closestSegments(one.a,one.b,two.a,two.b);
  if(spatialDistance(...near)>=clearance-1e-7) return null;
  if(!allowJoint) return near[0];
  const joint=[one.a,one.b].find(p=>[two.a,two.b].some(q=>spatialDistance(p,q)<1e-6));
  if(!joint) return near[0];
  const trim=seg=>{
    const far=spatialDistance(seg.a,joint)<1e-6?seg.b:seg.a;
    const length=spatialDistance(joint,far);
    return length>clearance?[step3(joint,delta3(joint,far),clearance/length),far]:null;
  };
  const a=trim(one),b=trim(two);
  if(!a || !b) {
    // Collinear same-direction segments overlap even if shorter than a fitting.
    const u=delta3(joint,spatialDistance(one.a,joint)<1e-6?one.b:one.a);
    const v=delta3(joint,spatialDistance(two.a,joint)<1e-6?two.b:two.a);
    return dot3(u,v)>0 && dot3(u,v)**2>=dot3(u,u)*dot3(v,v)*(1-1e-9)?near[0]:null;
  }
  const outside=closestSegments(...a,...b);
  return spatialDistance(...outside)<clearance-1e-7?outside[0]:null;
}
function reviewNetworks() {
  const entries=installationRouteEntries(project.floors).filter(({e})=>installed(e)),links=reviewedLinks();
  const anchors=new Set(links.flatMap(({e,end,target})=>[e.id+':'+end,target.e.id+':'+target.end]));
  const byFloor=new Map(project.floors.map(f=>[f.id,installationOn(f).filter(e=>installed(e) && installationType(e)[1]==='route')]));
  const rows=[],segments=[];
  for(const {e,floor} of entries) {
    routeConnections(e,floor,byFloor.get(floor.id),anchors).forEach((connected,i)=>{
      if(connected) return;
      const p=e.points[endpointIndex(e,routeEnds[i])];
      const riser=entries.some(({e:other,floor:f})=>f!==floor && other.system===e.system &&
        routeEnds.some(end=>distance(other.points[endpointIndex(other,end)],p)<.03));
      rows.push({e,floor,p,title:(riser?'Možná nenapojená stoupačka':'Volný konec trasy')+' · '+installationLabel(e)});
    });
  }
  function addPath(path,e,floor) {
    const r=routeRadius(e);
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i];
      if(spatialDistance(a,b)>1e-7) segments.push({a,b,r,e,floor,box:a.map((v,j)=>[Math.min(v,b[j])-r,Math.max(v,b[j])+r])});
    }
  }
  for(const {e,floor} of entries) addPath(routeWithDeviceDrops(e,floor),e,floor);
  for(const {e,floor,end,target} of links) addPath(linkedRoutePath(e,floor,end,target),e,floor);
  segments.sort((a,b)=>a.box[0][0]-b.box[0][0]);
  const pairKey=(a,b)=>[a.id,b.id].sort().join('|');
  const reported=new Set();
  const report=(one,two,at)=>{
    const key=pairKey(one.e,two.e);
    if(reported.has(key)) return;
    reported.add(key);
    const [x,y,z]=at;
    const floor=orderedFloors(project.floors).findLast(f=>f.z<=z+.02 &&
      (f===one.floor || one.e.points))??one.floor;
    rows.push({e:one.e,floor:one.floor,viewFloor:floor,p:point(x,y),title:'Prostorový překryv · '+installationLabel(one.e)+' / '+installationLabel(two.e)});
  };
  for(const [i,one] of segments.entries()) {
    for(let j=i+1;j<segments.length && segments[j].box[0][0]<=one.box[0][1];j++) {
      const two=segments[j],key=pairKey(one.e,two.e);
      if(one.e===two.e || reported.has(key) || one.box.some(([lo,hi],k)=>lo>two.box[k][1] || hi<two.box[k][0])) continue;
      const allowJoint=one.e.system===two.e.system && compatibleRouteCircuit(one.e,two.e);
      const overlap=segmentOverlapOutsideJoint(one,two,allowJoint);
      if(overlap) report(one,two,overlap);
    }
  }
  const devices=project.floors.flatMap(floor=>installationOn(floor).filter(e=>installed(e) && installationPoint(e)).map(e=>deviceVolume(e,floor)));
  for(const [i,device] of devices.entries()) {
    const {e,floor,origin,angle,half}=device;
    const radius=Math.hypot(half[0],half[1]);
    for(const seg of segments) {
      if(seg.box[0][0]>origin[0]+radius) break;
      if(seg.box[0][1]<origin[0]-radius || seg.box[1][0]>origin[1]+radius || seg.box[1][1]<origin[1]-radius ||
        seg.box[2][0]>origin[2]+half[2] || seg.box[2][1]<origin[2]-half[2]) continue;
      if(seg.floor===floor && seg.e.system===e.system && [seg.e.points[0],seg.e.points.at(-1)].some(p=>distance(p,e.p)<1e-6)) continue;
      const hit=segmentBoxHit(seg.a,seg.b,origin,angle,half,seg.r);
      if(hit) report(device,seg,hit);
    }
    for(let j=i+1;j<devices.length;j++) {
      const other=devices[j];
      if(deviceVolumesMeet(device,other)) report(device,other,origin);
    }
  }
  return rows;
}
function networkReviewDialog() {
  const results=reviewNetworks(),rows=results.slice(0,300);
  const markup=rows.length?'<fieldset class="network-review"><legend>Nálezy</legend><div class="network-review-list">'+
    rows.map(({floor,viewFloor,title},i)=>
      '<label class="network-review-row"><input type="radio" name="issue" value="'+i+'"'+(i===0?' checked':'')+'>'+
      '<span class="network-review-text"><span class="network-review-floor">'+escapeHtml((viewFloor??floor).name)+'</span>'+
      '<span>'+escapeHtml(title)+'</span></span></label>').join('')+'</div></fieldset>':
    '<p class="form-note">Kontrola tras v návrhu nenašla volné konce ani prostorové překryvy.</p>';
  openDialog('Kontrola sítí',markup+(results.length>300?'<p class="form-note">Zobrazeno prvních 300 z '+results.length+' nálezů.</p>':''),rows.length?'Přejít na nález':'Zavřít',data=>{
    const issue=rows[Number(data.get('issue'))];
    if(!issue) return;
    phaseView=$('phaseView').value='all';
    const f=issue.viewFloor??issue.floor;
    chooseFloor(f);
    setView('2d');
    setTool('select');
    workspaceMode='networks';
    revealInstallationLayer(issue.e.system);
    if(f===issue.floor) selection={type:'installation',id:issue.e.id};
    reviewMarker={floor:f,p:issue.p};
    const tx=planTransform(),at=tx.p(issue.p);
    planView.x+=tx.w/2-at.x;
    planView.y+=tx.h/2-at.y;
    renderProperties();
    refreshControls();
  });
}
function materialRows() {
  const counts=new Map(),links=reviewedLinks();
  const add=(system,type,unit,quantity)=>{
    const key=JSON.stringify([system,type,unit]),row=counts.get(key)??{system,type,unit,quantity:0};
    row.quantity+=quantity;
    counts.set(key,row);
  };
  for(const f of project.floors) for(const e of installationOn(f).filter(installed)) {
    const [type,shape]=installationType(e),system=installationSystems[e.system].label;
    if(shape==='route') {
      const length=spatialLength(routeWithDeviceDrops(e,f))+links.filter(link=>link.e===e)
        .reduce((sum,{end,target})=>sum+spatialLength(linkedRoutePath(e,f,end,target)),0);
      add(system,(e.materialType?.trim()||type)+(e.size?' · '+e.size+' mm':''),'mm',length*millimetersPerMeter);
    } else if(shape==='area') {
      const layout=heatingLoops(e,heatingManifold(e,f),f),length=layout.loops?.reduce((sum,loop)=>sum+loop.total,0);
      if(length>0) add(system,'Potrubí smyček'+(e.size?' · '+e.size+' mm':''),'mm',length*millimetersPerMeter);
    } else add(system,e.type==='socketGroup'?installationSystems.electricity.types.socket[0]:type,'ks',e.type==='socketGroup'?e.count:1);
  }
  return [...counts.values()].sort((a,b)=>a.system.localeCompare(b.system,'cs') || a.type.localeCompare(b.type,'cs'));
}
function materialDialog() {
  const rows=materialRows();
  const values=reserve=>rows.map(r=>[r.system,r.type,r.unit,r.quantity,r.unit==='ks'?Math.ceil(r.quantity*(1+reserve/100)):r.quantity*(1+reserve/100)]);
  const csvCell=v=>{
    if(typeof v==='number') return String(round(v,.01)).replace('.',',');
    const safe=/^\s*[=+@\-\t\r\n]/.test(v)?"'"+v:v;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  openDialog('Orientační soupis materiálu',grid(numberField('reserve','Rezerva (%)',0,0,100,true,1))+
    '<div class="table-scroll" id="materialRows"></div>',rows.length?'Stáhnout CSV':'Zavřít',data=>{
    if(!rows.length) return;
    const table=[['Síť','Položka','Jednotka','Množství','S rezervou'],...values(Number(data.get('reserve')))];
    downloadFile(new Blob(['\ufeff',table.map(row=>row.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),
      projectFilename(project.name)+' - materiál.csv');
  });
  const input=$('dialogFields').querySelector('[name=reserve]');
  const render=()=>{
    $('materialRows').innerHTML='<table class="levels-table"><thead><tr><th>Síť</th><th>Položka</th><th>Základ</th><th>S rezervou</th></tr></thead><tbody>'+
      values(Number(input.value)).map(([system,type,unit,original,total])=>'<tr><td>'+escapeHtml(system)+'</td><td>'+escapeHtml(type)+'</td><td>'+
        millimeterFormat.format(original)+' '+unit+'</td><td>'+millimeterFormat.format(total)+' '+unit+'</td></tr>').join('')+'</tbody></table>';
  };
  input.oninput=render;
  render();
}
const alignableSockets=new Set(['socket','socketGroup','socketUsb','socketThreePhase','data','dataDouble','tv']);
function nearbyNetworkSnap(p,f,scale,system,shape,type) {
  const mode=$('networkSnapMode').value,range=13/scale;
  if(mode==='riser' && shape==='route') {
    const ordered=orderedFloors(project.floors),i=ordered.indexOf(f);
    const targets=[ordered[i-1],ordered[i+1]].filter(Boolean).flatMap(floor=>installationOn(floor).filter(phaseVisible))
      .filter(e=>e.system===system && (installationType(e)[1]==='route' || e.type==='riser'))
      .flatMap(e=>e.points?[e.points[0],e.points.at(-1)]:[e.p]);
    return targets.reduce((best,q)=>distance(p,q)<(best?distance(p,best):range)?q:best,null);
  }
  if(mode==='wall' && shape==='route') {
    const offset=clamp(fromMillimeters($('networkWallOffset').value)||0,0,5);
    let best=null,bestDistance=range;
    for(const w of f.walls.filter(phaseVisible)) {
      const axis=unit(w.a,w.b),u=point(-axis.y,axis.x);
      for(const side of [-1,1]) {
        const a=offsetPoint(w.a,u,side*(w.thickness/2+offset)),b=offsetPoint(w.b,u,side*(w.thickness/2+offset));
        const hit=nearest(p,a,b);
        if(hit.d<bestDistance) {bestDistance=hit.d;best=offsetPoint(a,axis,hit.offset);}
      }
    }
    return best;
  }
  if(mode==='align' && shape==='point' && system==='electricity' && alignableSockets.has(type)) {
    const sockets=installationOn(f).filter(e=>e.system===system && alignableSockets.has(e.type) && phaseVisible(e));
    const socket=sockets.reduce((best,e)=>distance(e.p,p)<(best?distance(best.p,p):3)?e:best,null);
    if(socket) {
      const q=socket.p,dx=Math.abs(q.x-p.x),dy=Math.abs(q.y-p.y);
      if(Math.min(dx,dy)<range) return dx<dy?point(q.x,p.y):point(p.x,q.y);
    }
  }
  return null;
}
