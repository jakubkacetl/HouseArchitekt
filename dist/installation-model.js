'use strict';

const routeDiameters={electricity:12,water:20,drain:110,radiator:20,underfloor:16};
const pointSizes={
  electricity:{panel:[.36,.12,.48],junction:[.086,.055,.086],wallbox:[.25,.15,.4],light:[.24,.24,.08]},
  water:{outlet:[.035,.06,.035],valve:[.1,.06,.06],riser:[.045,.045,.22]},
  drain:{fixture:[.11,.11,.1],drain:[.15,.15,.06],riser:[.11,.11,.3],cleanout:[.125,.14,.16]},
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
function installationRoutePath(e,floorZ,radius) {
  const grade=e.system==='drain'?e.slope/100:0;
  const start=e.system==='drain'
    ?(e.invert??defaultInstallationElevation(e,'route'))+radius/Math.hypot(1,grade)
    :e.mountHeight??defaultInstallationElevation(e,'route');
  let run=0;
  return e.points.map((p,i)=>{
    if(i && e.system==='drain') run+=distance(e.points[i-1],p);
    return vertex(p.x,p.y,floorZ+start-run*grade);
  });
}
function installationTube(faces,path,radius,color,grade=0) {
  const sides=8;
  const rings=path.map(([x,y,z],i)=>{
    const from=path[Math.max(0,i-1)],to=path[Math.min(path.length-1,i+1)];
    const dx=to[0]-from[0],dy=to[1]-from[1];
    // At a reversal, use the incoming segment to keep the ring defined.
    const horizontal=Math.hypot(dx,dy);
    const ux=horizontal?dx/horizontal:(x-from[0])/Math.hypot(x-from[0],y-from[1]);
    const uy=horizontal?dy/horizontal:(y-from[1])/Math.hypot(x-from[0],y-from[1]);
    const slope=-Math.atan(grade);
    return Array.from({length:sides},(_,j)=>{
      const angle=j*2*Math.PI/sides;
      const lateral=Math.cos(angle)*radius,vertical=Math.sin(angle)*radius;
      return vertex(x-uy*lateral-ux*Math.sin(slope)*vertical,
        y+ux*lateral-uy*Math.sin(slope)*vertical,z+Math.cos(slope)*vertical);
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
function heatingMesh(faces,e,floorZ,radius) {
  const layout=heatingLoops(e);
  if(layout.error) return;
  const x=Math.min(e.a.x,e.b.x),y=Math.min(e.a.y,e.b.y);
  const z=floorZ+(e.mountHeight??defaultInstallationElevation(e,'area'));
  const toWorld=(along,across)=>e.direction==='x'?vertex(x+along,y+across,z):vertex(x+across,y+along,z);
  const bendSteps=6;
  for(const [i,loop] of layout.loops.entries()) {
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
    installationTube(faces,path,radius,installationMeshColor(loopColors[i%loopColors.length]));
  }
}
function installationMesh(faces,e,floorZ) {
  const shape=installationType(e)[1];
  const color=installationMeshColor(installationInk(e));
  if(shape==='point') {
    const [width,depth,height]=installationPointSize(e);
    const z=floorZ+(e.mountHeight??defaultInstallationElevation(e,shape));
    const angle=(e.angle??0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    const toWorld=(x,y,offset)=>vertex(e.p.x+x*c-y*s,e.p.y+x*s+y*c,z+offset);
    box(faces,toWorld,-width/2,width/2,-depth/2,depth/2,-height/2,height/2,color);
    return;
  }
  // For drains, use the nominal diameter to approximate the outside of the pipe.
  const radius=(e.size??routeDiameters[e.system])/2000;
  if(shape==='area') heatingMesh(faces,e,floorZ,radius);
  else installationTube(faces,installationRoutePath(e,floorZ,radius),radius,color,e.system==='drain'?e.slope/100:0);
}
