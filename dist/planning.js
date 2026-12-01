'use strict';

const phases={existing:'Stávající',removed:'K odstranění',new:'Nové'};
const phaseOf=e=>e.phase??'existing';
let phaseView='all',printProfession=null;
function phaseVisible(e) {
  const phase=phaseOf(e);
  return phaseView==='all' || phaseView===phase ||
    phaseView==='before' && phase!=='new' || phaseView==='after' && phase!=='removed';
}
function phaseFields(e) {
  return '<label class="field wide">Stav při rekonstrukci<select name="phase">'+
    Object.entries(phases).map(([key,name])=>'<option value="'+key+'"'+(phaseOf(e)===key?' selected':'')+'>'+name+'</option>').join('')+'</select></label>';
}
function visibleWalls(f) {
  return f.walls.filter(phaseVisible).map(w=>({...w,openings:w.openings.filter(phaseVisible)}));
}
const roomAreaText=area=>digits.format(area)+' m²';
const roomCache=new WeakMap();
function pointInPolygon(p,polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const a=polygon[i],b=polygon[j];
    if(nearest(p,a,b).d<1e-7) return true;
    if((a.y>p.y)!==(b.y>p.y) && p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}
function roomWallConnections(profiles,footprints) {
  const regions=footprints.map((polygon,i)=>wallRegion(polygon,i));
  const connections=[];
  for(const [i,profile] of profiles.entries()) {
    for(let j=0;j<i;j++) {
      if(!wallRegionsMeet(regions[i],regions[j])) continue;
      const other=profiles[j],pieces=[footprints[i],footprints[j]];
      // A wall can end at the face of another wall without reaching its axis.
      // Link the axes only where the entire connection lies in the drawn walls.
      for(const [{w},target] of [[profile,other],[other,profile]]) {
        for(const a of [w.a,w.b]) {
          const {offset,d}=nearest(a,target.w.a,target.w.b);
          if(d<=wallJoinTolerance) continue;
          const b=target.local(offset,0);
          const spans=lineInPieces(a,b,pieces);
          if(spans.length===1 && spans[0][0]<1e-8 && spans[0][1]>1-1e-8) {
            connections.push({a,b});
          }
        }
      }
    }
  }
  return connections;
}
function detectedRooms(f,before=['before','existing','removed'].includes(phaseView)) {
  const cache=roomCache.get(f);
  if(cache?.revision===meshRevision && cache.before===before) return cache.rooms;
  const walls=f.walls.filter(w=>phaseOf(w)!==(before?'new':'removed')),{profiles,joints}=wallProfiles(walls);
  const rectangles=profiles.map(p=>wallRectangle(p));
  const footprints=[...rectangles,...joints.map(j=>j.polygon)];
  const cycles=wallCycles([...walls,...roomWallConnections(profiles,rectangles)]).filter(loop=>polygonArea(loop)>1e-6);
  const rooms=cycles.map(outline=>{
    const nested=cycles.filter(other=>other!==outline && other.every(p=>pointInPolygon(p,outline)));
    const pieces=cutSlab(outlinePieces(outline),[...footprints,...nested.flatMap(outlinePieces)]);
    return {outline,pieces,area:pieces.reduce((sum,p)=>sum+polygonArea(p),0)};
  }).filter(room=>room.area>.01).sort((a,b)=>a.area-b.area);
  roomCache.set(f,{revision:meshRevision,before,rooms});
  return rooms;
}
const roomAt=(f,p,before)=>detectedRooms(f,before).find(room=>room.pieces.some(piece=>pointInPolygon(p,piece)));
const roomNameAt=(f,p)=>{
  const room=roomAt(f,p);
  return room?roomLabelsOn(f).find(label=>roomAt(f,label.p)===room)?.name??'':'';
};
function roomLabelText(label,f,p=label.p) {
  const room=roomAt(f,p);
  return room?label.name+' · '+roomAreaText(room.area):label.name;
}
function roomsDialog() {
  openDialog('Místnosti podle podlaží',orderedFloors(project.floors).map(f=>{
    const rooms=detectedRooms(f),labels=roomLabelsOn(f);
    const rows=rooms.map(room=>[labels.filter(l=>roomAt(f,l.p)===room).map(l=>escapeHtml(l.name)).join(' / ')||'Bez názvu',roomAreaText(room.area)]);
    for(const label of labels.filter(l=>!roomAt(f,l.p))) rows.push([escapeHtml(label.name),'Ruční popisek']);
    return '<h3>'+escapeHtml(f.name)+'</h3>'+(rows.length?levelList(rows):'<p class="form-note">Zatím bez místností a popisků.</p>');
  }).join(''),'Zavřít',()=>{});
}
function lineInPieces(a,b,pieces) {
  const segments=[];
  for(const piece of pieces) {
    let start=0,end=1;
    for(const [i,p] of piece.entries()) {
      const q=piece[(i+1)%piece.length],u=turn(p,q,a),v=turn(p,q,b);
      if(u< -1e-8 && v< -1e-8) {end=-1;break;}
      if(u< -1e-8) start=Math.max(start,u/(u-v));
      else if(v< -1e-8) end=Math.min(end,u/(u-v));
    }
    if(end-start>1e-9) segments.push([start,end]);
  }
  const merged=[];
  for(const [lo,hi] of segments.sort((x,y)=>x[0]-y[0])) {
    if(merged.length && lo<=merged.at(-1)[1]+1e-8) merged.at(-1)[1]=Math.max(hi,merged.at(-1)[1]);
    else merged.push([lo,hi]);
  }
  return merged;
}
const heatingRoomCache=new WeakMap();
function heatingRoomLayout(e,f,manifold) {
  const cached=heatingRoomCache.get(e);
  if(cached?.revision===meshRevision && cached.f===f && cached.manifold===manifold) return cached.result;
  const result=calculateHeatingRoom(e,f,manifold);
  heatingRoomCache.set(e,{revision:meshRevision,f,manifold,result});
  return result;
}
function calculateHeatingRoom(e,f,manifold) {
  const room=roomAt(f,e.roomAnchor,false);
  if(!room) return {error:'Zóna už neleží v uzavřené místnosti.'};
  const holes=(e.exclusions??[]).map(({a,b})=>[
    point(Math.min(a.x,b.x),Math.min(a.y,b.y)),point(Math.max(a.x,b.x),Math.min(a.y,b.y)),
    point(Math.max(a.x,b.x),Math.max(a.y,b.y)),point(Math.min(a.x,b.x),Math.max(a.y,b.y))]);
  const pieces=cutSlab(room.pieces,holes),area=pieces.reduce((sum,p)=>sum+polygonArea(p),0);
  if(area<.01) return {error:'Po odečtení výluk nezbyla topná plocha.'};
  const along=e.direction==='x'?'x':'y',across=along==='x'?'y':'x';
  const at=(x,y)=>along==='x'?point(x,y):point(y,x);
  const nodes=pieces.flat(),min=Math.min(...nodes.map(p=>p[along])),max=Math.max(...nodes.map(p=>p[along]));
  const lo=Math.min(...nodes.map(p=>p[across])),hi=Math.max(...nodes.map(p=>p[across]));
  const rows=Math.ceil((hi-lo)/(e.spacing/1000)),step=(hi-lo)/rows,run=max-min;
  if(rows>1600 || run>80) return {error:'Rozděl topnou plochu na menší zóny.'};
  const z=e.mountHeight??defaultInstallationElevation(e,'area');
  const lead=p=>[vertex(p.x,p.y,z),vertex(manifold.p.x,p.y,z),vertex(manifold.p.x,manifold.p.y,z),
    vertex(manifold.p.x,manifold.p.y,manifold.mountHeight??defaultInstallationElevation(manifold,'point'))];
  const withLeads=(first,last,inArea)=>{
    const leads=manifold?[lead(first),lead(last)]:[];
    return {leads,total:inArea+(manifold?leads.reduce((sum,path)=>sum+spatialLength(path),0):e.leads)};
  };
  const loops=[];
  let current;
  for(let i=0;i<rows;i++) {
    const row=lo+(i+.5)*step,intervals=lineInPieces(at(min,row),at(max,row),pieces);
    if(i%2) intervals.reverse();
    for(const interval of intervals) {
      const [x,y]=i%2?[interval[1],interval[0]]:interval;
      const first=at(min+x*run,row),last=at(min+y*run,row),length=distance(first,last);
      if(length<.02) continue;
      if(current) {
        const from=current.path.at(-1),connector=distance(from,first),span=lineInPieces(from,first,pieces);
        const inArea=current.inArea+connector+length,next=withLeads(current.path[0],last,inArea);
        if(connector<=step*2.5 && (connector<1e-8 || span.length===1 && span[0][0]<1e-8 && span[0][1]>1-1e-8) && next.total<=e.limit) {
          current.path.push(first,last);
          Object.assign(current,next,{inArea});
          continue;
        }
      }
      const next=withLeads(first,last,length);
      if(next.total>e.limit) return {error:'Do limitu se nevejde řada včetně přívodů. Změň směr nebo limit.'};
      current={path:[first,last],inArea:length,...next};
      loops.push(current);
    }
    if(!intervals.length) current=null;
  }
  return loops.length?{area,step,pieces,loops}:{error:'Rozteč je příliš velká pro tvar topné plochy.'};
}
function addRoomHeating(f,p) {
  const room=roomAt(f,p,false);
  if(!room) {toast('Klikni do místnosti s uzavřeným obvodem.');return;}
  const xs=room.outline.map(p=>p.x),ys=room.outline.map(p=>p.y);
  const a=point(Math.min(...xs),Math.min(...ys)),b=point(Math.max(...xs),Math.max(...ys));
  if(!validArea(a,b)) {toast('Rozměry topné plochy musí být mezi 100 až 80 000 mm.');return;}
  const manifold=heatingManifolds(f)[0];
  addInstallation(f,{system:'underfloor',type:'zone',name:roomNameAt(f,p),roomAnchor:p,a,b,spacing:150,limit:90,
    leads:0,direction:b.x-a.x>=b.y-a.y?'x':'y',manifoldId:manifold?.id??null});
  setTool('select');
}
function addHeatingExclusion(p) {
  const e=selected()?.entity;
  if(!e?.roomAnchor) return;
  if(!draft) {freezePlan();draft={a:p};refreshControls();return;}
  if(!validArea(draft.a,p)) {toast('Vyznač dva protilehlé rohy výluky.');return;}
  if((e.exclusions?.length??0)>=30) {toast('Topná zóna už má 30 výluk.');return;}
  commit(()=>{(e.exclusions??=[]).push({a:draft.a,b:p});tool='select';cancelDraft();});
}
function drawRoomHeating(e,f,tx,active) {
  const layout=heatingRoomLayout(e,f,heatingManifold(e,f));
  const draw=points=>{
    ctx.beginPath();
    points.map(tx.p).forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  };
  ctx.save();
  ctx.fillStyle=active?'#25ab9433':'#25ab941a';
  for(const piece of layout.pieces??roomAt(f,e.roomAnchor)?.pieces??[]) {draw(piece);ctx.fill();}
  for(const [i,loop] of (layout.loops??[]).entries()) {
    ctx.strokeStyle=loopColors[i%loopColors.length];
    ctx.lineWidth=active?1.8:1.2;
    draw(loop.path);
    ctx.stroke();
    ctx.setLineDash([4,3]);
    for(const lead of loop.leads) {draw(lead.map(([x,y])=>point(x,y)));ctx.stroke();}
    ctx.setLineDash([]);
  }
  if(planLabelsVisible('heatingAreas')) {
    const {x,y}=tx.p(e.roomAnchor);
    ctx.font='600 11px system-ui';
    ctx.fillStyle='#075a51';
    const text=layout.error?'Upravit topnou zónu':layout.loops.length+' smyček · '+roomAreaText(layout.area);
    if(!queuePlanLabel('heatingAreas',[e.name,text].filter(Boolean).join(' · '),point(x,y),'#075a51')) ctx.fillText(text,x+8,y+16);
  }
  ctx.restore();
}
function clipModelFaces(faces,axis,limit) {
  return faces.flatMap(face=>{
    const vertices=[];
    for(const [i,a] of face.vertices.entries()) {
      const b=face.vertices[(i+1)%face.vertices.length],da=a[axis]-limit,db=b[axis]-limit;
      if(da<=0) vertices.push(a);
      if(da*db<0) vertices.push(a.map((v,j)=>v+(b[j]-v)*da/(da-db)));
    }
    return vertices.length>=3?[{...face,vertices}]:[];
  });
}
function modelSection(bounds) {
  const key=$('modelSectionAxis').value;
  if(!key) return null;
  const min=bounds['min'+key],max=bounds['max'+key],ratio=Number($('modelSectionOffset').value)/100;
  return {axis:['X','Y','Z'].indexOf(key),limit:min+(max-min)*ratio};
}
