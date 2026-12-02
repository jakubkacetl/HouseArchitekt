'use strict';

const routeDiameters={electricity:12,water:20,drain:110,gas:25,radiator:20,underfloor:16};
const pointSizes={
  electricity:{meterCabinet:[.55,.20,.65],hds:[.38,.19,.36],panel:[.36,.12,.48],junction:[.086,.055,.086],wallbox:[.25,.15,.4],light:[.24,.24,.08]},
  water:{outlet:[.035,.06,.035],valve:[.1,.06,.06],riser:[.045,.045,.22]},
  drain:{fixture:[.11,.11,.1],drain:[.15,.15,.06],riser:[.11,.11,.3],cleanout:[.125,.14,.16]},
  gas:{mainValve:[.12,.08,.08],meter:[.22,.14,.22],valve:[.08,.06,.06],appliance:[.06,.06,.06],riser:[.05,.05,.22]},
  radiator:{manifold:[.45,.12,.35]},
  underfloor:{manifold:[.55,.13,.45]}
};
const socketSpacing=.071;
function installationPointSize(e) {
  if(radiatorPoint(e)) return [e.length,e.depth,.6];
  const [width,depth,height]=pointSizes[e.system][e.type]??[.086,.045,.086];
  const groupWidth=e.type==='socketGroup'?width+(e.count-1)*socketSpacing:width;
  return [groupWidth,depth,height];
}
function defaultInstallationElevation(e,shape) {
  if(shape==='area') return -.03;
  if(shape==='route') return e.system==='drain'?-.15:0;
  if(radiatorPoint(e)) return .12+installationPointSize(e)[2]/2;
  if(e.type==='drain') return 0;
  if(e.type==='light') return 2.4;
  if(wallSwitch(e)) return 1.1;
  if(e.type==='manifold' || e.type==='outlet' || e.type==='valve') return .5;
  return .3;
}
function installationMeshColor(hex) {
  return [1,3,5].map(i=>Number.parseInt(hex.slice(i,i+2),16)/255);
}
const routeRadius=e=>(e.size??routeDiameters[e.system])/2000;
const endpointIndex=(e,end)=>end==='start'?0:e.points.length-1;
const spatialDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const spatialLength=path=>path.reduce((sum,p,i)=>sum+(i?spatialDistance(p,path[i-1]):0),0);
const drainAxisOffset=e=>routeRadius(e)/Math.hypot(1,e.slope/100);
function installationRoutePath(e,floorZ) {
  const grade=e.system==='drain'?e.slope/100:0;
  const start=e.system==='drain'
    ?(e.invert??defaultInstallationElevation(e,'route'))+drainAxisOffset(e)
    :e.mountHeight??defaultInstallationElevation(e,'route');
  let run=0;
  return e.points.map((p,i)=>{
    if(i && grade) run+=distance(e.points[i-1],p);
    return vertex(p.x,p.y,floorZ+(e.pointHeights?.[i]??start-run*grade));
  });
}
function compatibleRouteCircuit(e,other) {
  if(e.system!=='electricity') return true;
  if(other.type==='panel' && !other.circuit) return !!circuitKey(e.circuit);
  return circuitKey(e.circuit)===circuitKey(other.circuit);
}
function routeDropDevice(e,f,[x,y]) {
  return installationOn(f).find(item=>item.system===e.system && installationPoint(item) &&
    phaseOf(item)!=='removed' && compatibleRouteCircuit(e,item) && distance(item.p,point(x,y))<1e-7);
}
function routeWithDeviceDrops(e,f,path=installationRoutePath(e,f.z)) {
  const connection=([x,y,z])=>{
    const target=routeDropDevice(e,f,[x,y,z]);
    if(!target) return [];
    z=f.z+(target.mountHeight??defaultInstallationElevation(target,'point'));
    const {p}=fenceDevicePose(target,f,installationPointSize(target)[1]);
    const at=vertex(p.x,p.y,z);
    return target.fenceId?[at,vertex(x,y,z)]:[at];
  };
  return [...connection(path[0]),...path,...connection(path.at(-1)).reverse()];
}
function linkedRoutePath(e,f,end,target) {
  const from=installationRoutePath(e,f.z)[endpointIndex(e,end)];
  const to=installationRoutePath(target.e,target.floor.z)[endpointIndex(target.e,target.end)];
  // If an endpoint is moved, keep the riser over its lower anchor and bridge the offset upstairs.
  return [from,vertex(from[0],from[1],to[2]),to];
}
function installationTube(faces,path,radius,color) {
  const sides=8;
  const points=path.filter((p,i)=>!i || spatialDistance(p,path[i-1])>1e-9);
  if(points.length<2) return;
  const rings=points.map(([x,y,z],i)=>{
    const from=points[Math.max(0,i-1)],to=points[Math.min(points.length-1,i+1)];
    let dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2];
    if(Math.hypot(dx,dy,dz)<1e-9) [dx,dy,dz]=[x-from[0],y-from[1],z-from[2]];
    const length=Math.hypot(dx,dy,dz),horizontal=Math.hypot(dx,dy);
    const [ux,uy]=horizontal>1e-9?[dx/horizontal,dy/horizontal]:[1,0];
    return Array.from({length:sides},(_,j)=>{
      const angle=j*2*Math.PI/sides;
      const lateral=Math.cos(angle)*radius,vertical=Math.sin(angle)*radius;
      return vertex(x-uy*lateral-ux*(dz/length)*vertical,
        y+ux*lateral-uy*(dz/length)*vertical,z+(horizontal/length)*vertical);
    });
  });
  face(faces,rings[0].slice().reverse(),color);
  face(faces,rings.at(-1),color);
  for(let i=1;i<rings.length;i++) {
    for(let j=0;j<sides;j++) {
      const next=(j+1)%sides;
      face(faces,[rings[i-1][j],rings[i-1][next],rings[i][next],rings[i][j]],color);
    }
  }
}
function heatingMesh(faces,e,f,radius) {
  const layout=heatingLoops(e,heatingManifold(e,f),f);
  if(layout.error) return;
  const z=f.z+(e.mountHeight??defaultInstallationElevation(e,'area'));
  const toWorld=(along,across)=>{
    const p=heatingCoordinates(e,along,across);
    return vertex(p.x,p.y,z);
  };
  const bendSteps=6;
  for(const [i,loop] of layout.loops.entries()) {
    const color=installationMeshColor(loopColors[i%loopColors.length]);
    if(loop.path) {
      installationTube(faces,loop.path.map(p=>vertex(p.x,p.y,z)),radius,color);
      for(const lead of loop.leads) installationTube(faces,lead.map(([x,y,z])=>vertex(x,y,z+f.z)),radius,color);
      continue;
    }
    const start=(loop.first+.5)*layout.step,turnRadius=layout.radius;
    const path=[toWorld(turnRadius,start)];
    for(let row=0;row<loop.lines;row++) {
      const across=start+row*layout.step,right=row%2===0;
      const along=right?layout.run-turnRadius:turnRadius;
      path.push(toWorld(along,across));
      if(row===loop.lines-1) continue;
      for(let step=1;step<=bendSteps;step++) {
        const angle=step*Math.PI/bendSteps;
        path.push(toWorld(along+(right?1:-1)*turnRadius*Math.sin(angle),across+turnRadius*(1-Math.cos(angle))));
      }
    }
    installationTube(faces,path,radius,color);
    for(const lead of loop.leads??[]) {
      installationTube(faces,lead.map(([x,y,z])=>vertex(x,y,z+f.z)),radius,color);
    }
  }
}
function installationMesh(faces,e,f) {
  const floorZ=f.z;
  const shape=installationType(e)[1];
  const color=installationMeshColor(installationInk(e));
  if(shape==='point') {
    const [width,depth,height]=installationPointSize(e);
    const z=floorZ+(e.mountHeight??defaultInstallationElevation(e,shape));
    const pose=fenceDevicePose(e,f,depth);
    const angle=pose.angle+(e.angle??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const toWorld=(x,y,offset)=>vertex(pose.p.x+x*c-y*s,pose.p.y+x*s+y*c,z+offset);
    box(faces,toWorld,-width/2,width/2,-depth/2,depth/2,-height/2,height/2,color);
    return;
  }
  // For drains, use the nominal diameter to approximate the outside of the pipe.
  const radius=routeRadius(e);
  if(shape==='area') heatingMesh(faces,e,f,radius);
  else installationTube(faces,routeWithDeviceDrops(e,f),radius,color);
}
