'use strict';

const outdoorKinds={
  lawn:{label:'Trávník',fill:'#a4c896',edge:'#486c3e',rise:-.015},
  driveway:{label:'Cesta',fill:'#747e81',edge:'#344044',rise:-.010,width:3,tileMeters:.8},
  sidewalk:{label:'Chodník',fill:'#d6c4a9',edge:'#69563b',rise:-.005,width:1.2,tileMeters:1.2}
};
const outdoorSurfaceKinds=['driveway','sidewalk'];
const outdoorTileSize=128,outdoorTiles=new Map();
function outdoorTile(kind) {
  if(outdoorTiles.has(kind)) return outdoorTiles.get(kind);
  const tile=document.createElement('canvas');
  tile.width=tile.height=outdoorTileSize;
  const ink=tile.getContext('2d');
  ink.fillStyle=outdoorKinds[kind].fill;
  ink.fillRect(0,0,tile.width,tile.height);
  if(kind==='driveway') {
    const grains=['#4b565a','#596467','#889194','#a8afb0'];
    let seed=47;
    const random=()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
    for(let y=0;y<tile.height;y+=4) for(let x=0;x<tile.width;x+=4) {
      if(random()<.38) continue;
      ink.fillStyle=grains[Math.floor(random()*grains.length)];
      ink.fillRect(x+Math.floor(random()*2),y+Math.floor(random()*2),2+Math.floor(random()*2),2);
    }
  } else {
    const slabs=['#e4d3b7','#d6c3a4','#efdec4','#dfcbad'];
    const width=tile.width/4,height=tile.height/6,joint=3;
    ink.fillStyle='#8d7c66';
    ink.fillRect(0,0,tile.width,tile.height);
    for(let row=0;row<6;row++) for(let col=-1;col<4;col++) {
      ink.fillStyle=slabs[(row*3+col+4)%slabs.length];
      ink.fillRect((col+(row%2)*.5)*width,row*height,width-joint,height-joint);
    }
  }
  outdoorTiles.set(kind,tile);
  return tile;
}
function outdoorPattern(context,kind,origin,x,y) {
  const pattern=context.createPattern(outdoorTile(kind),'repeat');
  pattern.setTransform(new DOMMatrix([
    (x[0]-origin[0])/outdoorTileSize,(x[1]-origin[1])/outdoorTileSize,
    (y[0]-origin[0])/outdoorTileSize,(y[1]-origin[1])/outdoorTileSize,
    origin[0],origin[1]
  ]));
  return pattern;
}
const isOutdoorTool=type=>Object.hasOwn(outdoorKinds,type);
const outdoorOn=f=>f.outdoor??[];
const outdoorLimit=200, outdoorPointsMax=80;

function crossesOutdoorEdge(a,b,c,d) {
  const openCross=(u,v)=>u>1e-9 && v<-1e-9 || v>1e-9 && u<-1e-9;
  const touches=(p,a,b)=>nearest(p,a,b).d<1e-8;
  return openCross(turn(a,b,c),turn(a,b,d)) && openCross(turn(c,d,a),turn(c,d,b)) ||
    touches(a,c,d) || touches(b,c,d) || touches(c,a,b) || touches(d,a,b);
}
function outdoorProblem(e) {
  const polygon=e.kind==='lawn',points=e.points;
  if(!Array.isArray(points) || points.length<(polygon?3:2) || points.length>outdoorPointsMax || !points.every(validPoint)) {
    return polygon?'Trávník potřebuje alespoň tři platné rohy.':'Trasa potřebuje alespoň dva platné body.';
  }
  if(!polygon && !finite(e.width,.1,50)) return 'Zadej šířku od 100 do 50 000 mm.';
  for(let i=polygon?0:1;i<points.length;i++) {
    if(distance(points[i],points.at(i-1))<.05-1e-8) return 'Sousední body musí být vzdálené alespoň 50 mm.';
  }
  if(!polygon) return '';
  const edges=points.map((a,i)=>[a,points[(i+1)%points.length]]);
  for(let i=0;i<edges.length;i++) {
    const [a,b]=edges[i],c=points[(i+2)%points.length];
    if(nearest(c,a,b).d<1e-8 || nearest(a,b,c).d<1e-8) return 'Okraj trávníku se nesmí překrývat.';
    for(let j=i+2;j<edges.length;j++) {
      if(i===0 && j===edges.length-1) continue;
      if(crossesOutdoorEdge(a,b,...edges[j])) return 'Okraj trávníku se nesmí křížit.';
    }
  }
  if(Math.abs(polygonArea(points))<1e-8 || !outlinePieces(outdoorWinding(points)).length) return 'Trávník musí mít nenulovou plochu.';
  return '';
}
function outdoorWinding(points) {
  return polygonArea(points)>0?points:points.slice().reverse();
}
function validOutdoor(e,unique) {
  return e && unique(e.id) && isOutdoorTool(e.kind) && !outdoorProblem(e);
}
function outdoorParts(e) {
  if(e.kind==='lawn') return [outdoorWinding(e.points)];
  const half=e.width/2,parts=[];
  let previous;
  for(let i=1;i<e.points.length;i++) {
    const a=e.points[i-1],b=e.points[i];
    if(distance(a,b)<1e-8) continue;
    const axis=unit(a,b),normal=point(-axis.y,axis.x);
    parts.push([offsetPoint(a,normal,-half),offsetPoint(b,normal,-half),
      offsetPoint(b,normal,half),offsetPoint(a,normal,half)]);
    if(previous) {
      const direction=Math.sign(turn(e.points[i-2],a,b));
      const outer=direction*-half;
      if(direction) parts.push(outdoorWinding([a,offsetPoint(a,previous,outer),offsetPoint(a,normal,outer)]));
    }
    previous=normal;
  }
  return parts;
}
function visibleOutdoor(f) {
  if(!exteriorVisible()) return [];
  const elements=outdoorOn(f);
  return Object.keys(outdoorKinds).flatMap(kind=>elements.filter(e=>e.kind===kind));
}
function outdoorSnap(p,f,scale,free) {
  let result=point(round(p.x,.01),round(p.y,.01)),best=10/scale;
  if(free) return result;
  for(const fence of visibleFences(f)) {
    const candidates=[fence.a,fence.b,...fence.gates.map(g=>fencePoint(fence,g.offset))];
    for(const target of candidates) {
      const d=distance(p,target);
      if(d<best) {result=target;best=d;}
    }
  }
  return result;
}
function outdoorClick(p,scale,f,free) {
  const next=outdoorSnap(p,f,scale,free);
  if(!validPoint(next)) {toast('Souřadnice musí být mezi −1 000 000 a +1 000 000 mm.');return;}
  if(!draft) {
    freezePlan();
    draft={outdoorPoints:[next]};
  } else {
    const points=draft.outdoorPoints;
    if(tool==='lawn' && points.length>=3 && distance(p,points[0])<=11/scale) {finishOutdoor();return;}
    if(distance(next,points.at(-1))<.05-1e-8) return;
    if(points.length>=outdoorPointsMax) {toast('Plocha nebo trasa může mít nejvýše 80 bodů.');return;}
    points.push(next);
  }
  refreshControls();
}
function finishOutdoor() {
  const f=getFloor(),points=draft?.outdoorPoints;
  if(!points) return;
  const e={id:uid(),kind:tool,points};
  if(tool!=='lawn') e.width=outdoorKinds[tool].width;
  const error=outdoorProblem(e);
  if(error) {toast(error);return;}
  if(outdoorOn(f).length>=outdoorLimit) {toast('Podlaží už má 200 venkovních ploch.');return;}
  commit(()=>{
    (f.outdoor??=[]).push(e);
    selection={type:'outdoor',id:e.id};
    tool='select';
    cancelDraft();
  });
}
function hitOutdoor(p,f) {
  const e=visibleOutdoor(f).reverse().find(e=>outdoorParts(e).some(part=>pointInPolygon(p,part)));
  return e?{type:'outdoor',id:e.id}:null;
}
function outdoorVertexAt(p,tx) {
  if(selection?.type!=='outdoor') return -1;
  return selected()?.entity.points.findIndex(q=>distance(p,tx.p(q))<=9)??-1;
}
function outdoorDrag(e,index,dx,dy,f,scale,free) {
  if(index>=0) {
    const p=e.points[index];
    const q=outdoorSnap(point(p.x+dx,p.y+dy),f,scale,free);
    const points=e.points.with(index,q);
    return {changes:{points},moved:distance(p,q)>1e-8,blocked:outdoorProblem({...e,points})};
  }
  const xs=e.points.map(p=>p.x),ys=e.points.map(p=>p.y);
  const x=clamp(round(dx),-1000-Math.min(...xs),1000-Math.max(...xs));
  const y=clamp(round(dy),-1000-Math.min(...ys),1000-Math.max(...ys));
  return {changes:{points:e.points.map(p=>point(p.x+x,p.y+y))},moved:x!==0 || y!==0};
}
function renderOutdoorProperties(e) {
  const polygon=e.kind==='lawn',kind=outdoorKinds[e.kind];
  const summary=polygon?levelList([['Plocha',digits.format(Math.abs(polygonArea(e.points)))+' m²']]):
    levelList([['Délka osy',lengthText(routeLength(e.points))]]);
  const fields=(polygon?'':grid(lengthField('width','Šířka',e.width,.1,50,true)))+
    '<details class="route-points"><summary>Souřadnice bodů</summary>'+
    e.points.map((p,i)=>grid(installationCoordinates('p'+i,p,'bodu '+(i+1)))).join('')+'</details>';
  $('properties').innerHTML=installationMarkup(kind.label,fields,summary);
  $('deleteInstallation').onclick=deleteSelection;
  $('installationForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const points=e.points.map((p,i)=>{
      const q=readPoint(data,'p'+i);
      return q.x===fromMillimeters(toMillimeters(p.x)) && q.y===fromMillimeters(toMillimeters(p.y))?p:q;
    });
    const changes=polygon?{points}:{points,width:readLength(data,'width')};
    const error=outdoorProblem({...e,...changes});
    if(error) {$('installationError').textContent=error;return;}
    commit(()=>Object.assign(e,changes));
  };
}
function outdoorLabelAnchor(e) {
  if(e.kind!=='lawn') return routeLabelPlacement(e.points)?.center;
  const pieces=outlinePieces(outdoorWinding(e.points));
  const piece=pieces.reduce((largest,part)=>polygonArea(part)>polygonArea(largest)?part:largest,[]);
  if(!piece.length) return null;
  return point(piece.reduce((sum,p)=>sum+p.x,0)/piece.length,piece.reduce((sum,p)=>sum+p.y,0)/piece.length);
}
function drawOutdoor(e,tx,active=false,blocked=false) {
  const kind=outdoorKinds[e.kind],parts=outdoorParts(e);
  ctx.save();
  ctx.globalAlpha=blocked ? .48 : 1;
  ctx.fillStyle=kind.fill;
  if(kind.tileMeters) {
    const {x,y}=tx.p(point(0,0)),size=kind.tileMeters*tx.s;
    ctx.fillStyle=outdoorPattern(ctx,e.kind,[x,y],[x+size,y],[x,y+size]);
  }
  ctx.strokeStyle=blocked?'#a13f35':active?'#087059':kind.edge;
  ctx.lineWidth=1;
  ctx.beginPath();
  for(const part of parts) {
    const [first,...rest]=part.map(tx.p);
    ctx.moveTo(first.x,first.y);
    for(const p of rest) ctx.lineTo(p.x,p.y);
    ctx.closePath();
  }
  ctx.fill();
  if(e.kind==='lawn') ctx.stroke();
  if(!active && planLabelsVisible('outdoor')) {
    const anchor=outdoorLabelAnchor(e);
    if(anchor) queuePlanLabel('outdoor',kind.label,tx.p(anchor),kind.edge,'room');
  }
  ctx.restore();
}
function drawOutdoorHandles(e,tx) {
  ctx.save();
  ctx.strokeStyle='#087059';
  ctx.fillStyle='#fff';
  for(const p of e.points.map(tx.p)) {
    ctx.fillRect(p.x-4,p.y-4,8,8);
    ctx.strokeRect(p.x-4,p.y-4,8,8);
  }
  ctx.restore();
}
function drawOutdoorDraft(tx) {
  const points=draft?.outdoorPoints??[];
  const kind=outdoorKinds[tool],p=hover.point;
  if(!p) return;
  const displayed=points.length && distance(p,points.at(-1))<.05?points:[...points,p];
  if(displayed.length>=(tool==='lawn'?3:2)) {
    drawOutdoor({kind:tool,points:displayed,width:kind.width},tx,true,true);
  }
  ctx.save();
  ctx.strokeStyle=ctx.fillStyle=kind.edge;
  ctx.setLineDash([5,4]);
  for(let i=1;i<displayed.length;i++) line(tx.p(displayed[i-1]),tx.p(displayed[i]));
  ctx.restore();
  drawOutdoorHandles({points:displayed},tx);
}
function outdoorMesh(faces,e,f) {
  const style=outdoorKinds[e.kind],z=f.z+style.rise,color=installationMeshColor(style.fill);
  const parts=e.kind==='lawn'?outlinePieces(outdoorWinding(e.points)):outdoorParts(e);
  for(const polygon of parts) {
    face(faces,polygon.map(p=>vertex(p.x,p.y,z)),color);
    if(style.tileMeters) faces.at(-1).outdoorSurface=e.kind;
  }
}
