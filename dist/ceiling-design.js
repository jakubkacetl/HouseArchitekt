'use strict';

const ceilingDesignSources={
  system:'https://knauf.com/cs-CZ/systemy/sucha-vystavba/podhledy/zavesene-podhledy-d-11',
  standard:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=96719',
  profiles:'https://csnonline.agentura-cas.cz/Detailnormy.aspx?k=97403'
};

// Selected pairs from the D112.cz CD/CD table (D11, p. 9), in millimeters.
const ceilingLoadClasses=[
  {limit:15,main:1000,hanger:950},
  {limit:30,main:1000,hanger:750},
  {limit:50,main:800,hanger:700}
];
const ceilingBoards={
  white:{label:'Bílá · Knauf WHITE',name:'WHITE',mass:8.5,
    source:'https://knauf.com/cs-CZ/p/vyrobek/deska-knauf-white-12-5-10003_0106'},
  red:{label:'Protipožární · Knauf RED PIANO',name:'RED PIANO',mass:10.1,
    source:'https://knauf.com/cs-CZ/p/vyrobek/deska-knauf-red-piano-12-5-13044_0106'},
  blue:{label:'Akustická · Knauf BLUE AKUSTIK',name:'BLUE AKUSTIK',mass:12.1,
    source:'https://knauf.com/cs-CZ/p/vyrobek/deska-knauf-blue-akustik-12-5-28565_0106'}
};
const ceilingBoardFormat={width:1.25,length:2,mm:12.5};
const ceilingAccessoryAllowance=1;
const ceilingMassLimit=ceilingLoadClasses.at(-1).limit;
const ceilingBoardFor=e=>ceilingBoards[e.board??'white'];
const ceilingMountSpacing=500;
const ceilingEdges={main:150,mount:100,hanger:250};
const ceilingStockLength=3;

function ceilingDesignSpec(e) {
  const finishedDepth=54+e.layers*ceilingBoardFormat.mm;
  const suspension=e.drop-finishedDepth;
  if(suspension<15) {
    return {error:'Pro dvě úrovně CD zadej snížení alespoň '+Math.ceil(15+finishedDepth)+' mm.'};
  }
  return {mount:ceilingMountSpacing,suspension,direct:suspension<=180};
}

function validCeilingDesign(e) {
  return e.system==='d112' && [1,2].includes(e.layers) &&
    (e.board===undefined?finite(e.mass,e.layers*ceilingBoards.white.mass,ceilingMassLimit):
      Object.hasOwn(ceilingBoards,e.board) && finite(e.extraMass,0,ceilingMassLimit)) &&
    Number.isInteger(e.drop) && finite(e.drop,1,30000) && Number.isInteger(e.reserve) && finite(e.reserve,0,30) &&
    ['concrete','other'].includes(e.substrate) && !ceilingDesignSpec(e).error;
}

function ceilingAxisPositions(length,spacing,edge) {
  const count=Math.max(1,Math.ceil((length-2*edge)/spacing-1e-9)+1);
  if(count===1) return [length/2];
  return Array.from({length:count},(_,i)=>edge+i*(length-2*edge)/(count-1));
}

function ceilingBoundary(pieces) {
  const regions=pieces.map((polygon,i)=>wallRegion(polygon,i));
  const edges=regions.flatMap(region=>{
    const neighbors=regions.filter(other=>wallRegionsMeet(region,other));
    return region.polygon.flatMap((a,i)=>{
      const b=region.polygon[(i+1)%region.polygon.length],d=delta2(a,b);
      if(distance(a,b)<wallJoinTolerance) return [];
      const covered=neighbors.map(other=>wallEdgeOverlap(a,b,region,other)).filter(Boolean);
      return wallExposedIntervals(0,1,covered).map(([lo,hi])=>({a:offsetPoint(a,d,lo),b:offsetPoint(a,d,hi)}));
    });
  });
  // Join consecutive collinear fragments created by the polygon clipping.
  const boundary=[];
  while(edges.length) {
    let {a,b}=edges.pop();
    const axis=unit(a,b);
    const aligned=({a,b})=>{
      const u=unit(a,b);
      return Math.abs(cross2(axis,u))<1e-7 && axis.x*u.x+axis.y*u.y>0;
    };
    for(let index;(index=edges.findIndex(edge=>distance(edge.a,b)<1e-7 && aligned(edge)))>=0;) {
      b=edges.splice(index,1)[0].b;
    }
    for(let index;(index=edges.findIndex(edge=>distance(edge.b,a)<1e-7 && aligned(edge)))>=0;) {
      a=edges.splice(index,1)[0].a;
    }
    boundary.push({a,b});
  }
  return boundary;
}

function ceilingClippedSegments(a,b,pieces) {
  const axis=delta2(a,b),length=distance(a,b);
  return lineInPieces(a,b,pieces).filter(([lo,hi])=>(hi-lo)*length>1e-6)
    .map(([lo,hi])=>({a:offsetPoint(a,axis,lo),b:offsetPoint(a,axis,hi)}));
}

function ceilingProfileRuns(boundary,pieces,direction,spacing,edge) {
  const across=direction==='x'?'y':'x';
  const vertices=boundary.flatMap(({a,b})=>[a,b]);
  const along=vertices.map(p=>p[direction]);
  const min=Math.min(...along),max=Math.max(...along);
  const breaks=vertices.map(p=>p[across]).sort((a,b)=>a-b)
    .filter((value,i,values)=>i===0 || value-values[i-1]>1e-6);
  const at=(s,t)=>direction==='x'?point(s,t):point(t,s);
  // Each band gets profiles even when a niche is narrower than the whole-room pitch.
  return breaks.slice(1).flatMap((end,i)=>{
    const start=breaks[i];
    return ceilingAxisPositions(end-start,spacing,edge).flatMap(offset=>
      ceilingClippedSegments(at(min,start+offset),at(max,start+offset),pieces));
  });
}

const ceilingRunLength=runs=>runs.reduce((sum,{a,b})=>sum+distance(a,b),0);

function ceilingCutEdges(boundary,walls) {
  return boundary.flatMap(({a,b})=>{
    const length=distance(a,b),axis=unit(a,b);
    const covered=walls.flatMap(edge=>{
      const project=p=>{
        const d=delta2(a,p);
        return [d.x*axis.x+d.y*axis.y,cross2(axis,d)];
      };
      const [s,offsetS]=project(edge.a),[t,offsetT]=project(edge.b);
      return Math.max(Math.abs(offsetS),Math.abs(offsetT))<1e-7?[[Math.min(s,t),Math.max(s,t)]]:[];
    });
    return wallExposedIntervals(0,length,covered).map(([lo,hi])=>({a:offsetPoint(a,axis,lo),b:offsetPoint(a,axis,hi)}));
  });
}

function designedCeilingLayout(e,f,room) {
  const suspension=ceilingDesignSpec(e);
  if(suspension.error) return suspension;
  if(e.drop>=f.height*1000) return {error:'Spodní líc podhledu musí zůstat nad podlahou místnosti.'};
  const top=ceilingLevel(f);
  const openings=[...stairsOn(f).map(stairCorners),...chimneyCuts(top-e.drop/1000,top)];
  const pieces=cutSlab(room.pieces,openings);
  const area=pieces.reduce((sum,p)=>sum+polygonArea(p),0);
  if(area<.01) return {error:'Po odečtení prostupů nezbyla plocha pro podhled.'};
  const vertices=pieces.flat();
  const xs=vertices.map(p=>p.x),ys=vertices.map(p=>p.y);
  const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
  if(Math.max(dx,dy)>15+1e-8) {
    return {error:'Místnost přesahuje 15 000 mm v jednom směru. Výpočet potřebuje samostatná dilatační pole.'};
  }
  if(Math.min(dx,dy)<.12) return {error:'Rozměr pole je příliš malý pro dvouúrovňový rošt CD 60/27.'};
  const boundary=ceilingBoundary(pieces);
  if(!boundary.length) return {error:'Nelze určit obvod podhledu.'};
  const hasCuts=area<room.area-1e-6;
  const walls=hasCuts?ceilingBoundary(room.pieces):boundary;
  const ud=hasCuts?walls.flatMap(({a,b})=>ceilingClippedSegments(a,b,pieces)):walls;
  const cutEdges=hasCuts?ceilingCutEdges(boundary,ud):[];
  const complex=hasCuts || Math.abs(dx*dy-area)>1e-6;
  const perimeter=ceilingRunLength(ud);
  const cross=e.direction==='x'?'y':'x';
  const mount=ceilingProfileRuns(boundary,pieces,cross,suspension.mount/1000,ceilingEdges.mount/1000);
  const mountLength=ceilingRunLength(mount);
  const board=ceilingBoardFor(e);
  const boardMass=e.layers*board.mass;
  const automatic=e.board!==undefined;
  let spec,main,mainLength,basicMass,total;
  for(const loadClass of ceilingLoadClasses) {
    if(!automatic && e.mass>loadClass.limit) continue;
    main=ceilingProfileRuns(boundary,pieces,e.direction,loadClass.main/1000,ceilingEdges.main/1000);
    mainLength=ceilingRunLength(main);
    const profileMass=(.55*(mainLength+mountLength)+.37*perimeter)/area;
    basicMass=boardMass+profileMass;
    total=automatic?Math.ceil((basicMass+ceilingAccessoryAllowance+e.extraMass)*10-1e-8)/10:e.mass;
    if(total<=loadClass.limit) {
      spec={...loadClass,...suspension};
      break;
    }
  }
  if(!spec) return {error:'Vypočtená plošná hmotnost překračuje podporovaných '+ceilingMassLimit+' kg/m².'};
  if(!automatic && total<basicMass-1e-8) {
    return {error:'Starší ručně zadaná hmotnost je nižší než hmotnost desek a profilů. Otevři úpravu rastru pro přepočet.'};
  }
  const hangers=main.flatMap(({a,b})=>ceilingAxisPositions(distance(a,b),spec.hanger/1000,ceilingEdges.hanger/1000)
    .map(offset=>offsetPoint(a,unit(a,b),offset)));
  let connectors=0;
  const connected=new Set();
  for(const first of main) for(const second of mount) {
    const p=e.direction==='x'?point(second.a.x,first.a.y):point(first.a.x,second.a.y);
    if(nearest(p,first.a,first.b).d<1e-7 && nearest(p,second.a,second.b).d<1e-7) {
      connectors++;
      connected.add(first);
      connected.add(second);
    }
  }
  return {spec,main,mount,ud,cutEdges,hangers,connectors,area,perimeter,complex,
    isolated:main.length+mount.length-connected.size,mainLength,mountLength,basicMass,boardMass,total};
}

function ceilingDesignFields(e) {
  const boards=Object.fromEntries(Object.entries(ceilingBoards).map(([key,board])=>
    [key,board.label+' · '+digits.format(board.mass)+' kg/m²']));
  return buildingSelect('direction','Směr nosných profilů',{x:'Podél osy X',y:'Podél osy Y'},e.direction)+
    buildingSelect('board','Typ sádrokartonové desky · 12,5 mm',boards,e.board??'white')+
    buildingSelect('layers','Počet vrstev opláštění',{1:'1 vrstva',2:'2 vrstvy'},String(e.layers))+
    numberField('extraMass','Izolace a další rovnoměrné zatížení (kg/m²)',e.extraMass,0,ceilingMassLimit,true,.1)+
    millimeterField('drop','Snížení od nosného stropu k hotovému líci',e.drop,1,30000)+
    buildingSelect('substrate','Podklad kotvení závěsů',{other:'Jiný nebo zatím neověřený',concrete:'Ověřený železobeton'},e.substrate)+
    numberField('reserve','Rezerva opláštění (%)',e.reserve,0,30,true,1);
}

function ceilingDesignInput(data,e) {
  return {...e,system:'d112',direction:data.get('direction'),layers:Number(data.get('layers')),
    board:data.get('board'),extraMass:Number(data.get('extraMass')),drop:Number(data.get('drop')),
    reserve:Number(data.get('reserve')),substrate:data.get('substrate')};
}

function ceilingDesignSummary(layout,e) {
  const {spec,area,main,mount,ud,hangers,connectors,perimeter}=layout;
  const countStock=runs=>runs.reduce((sum,{a,b})=>sum+Math.ceil(distance(a,b)/ceilingStockLength-1e-9),0);
  const cdPieces=countStock(main)+countStock(mount);
  const udPieces=countStock(ud);
  const udFix=ud.reduce((sum,{a,b})=>sum+Math.max(2,Math.ceil(distance(a,b)/.625-1e-9)+1),0);
  const boards=Math.ceil(area*(1+e.reserve/100)/(ceilingBoardFormat.width*ceilingBoardFormat.length)-1e-9)*e.layers;
  const screws=mount.reduce((sum,{a,b})=>{
    const length=distance(a,b);
    return sum+Math.ceil(length/.17-1e-9)+Math.ceil(length/ceilingBoardFormat.width-1e-9)+1;
  },0);
  const items=[
    ['Celková plošná hmotnost',digits.format(layout.total)+' kg/m² · třída do '+spec.limit+' kg/m²'],
    ['Samotné opláštění',digits.format(layout.boardMass)+' kg/m² · '+sourceLink(ceilingBoardFor(e).source,ceilingBoardFor(e).name+' 12,5')],
    ['Desky a profily bez příslušenství',digits.format(layout.basicMass)+' kg/m² · orientačně'],
    ['Max. rozteče nosné / montážní / závěsy',spec.main+' / '+spec.mount+' / '+spec.hanger+' mm'],
    ['Nosný CD 60/27',main.length+' úseků · '+lengthText(layout.mainLength)],
    ['Montážní CD 60/27',mount.length+' úseků · '+lengthText(layout.mountLength)],
    ['Obvodový UD 28/27',lengthText(perimeter)+' · '+udPieces+' ks po 3 000 mm'],
    ['CD 60/27 celkem',cdPieces+' ks po 3 000 mm · bez využití odřezků mezi řadami'],
    ['Podélné spojky CD',cdPieces-main.length-mount.length+' ks · minimální odhad před rozpisem spojů'],
    ['Křížové spojky CD/CD',connectors+' ks'],
    ['Závěsy 0,40 kN',hangers.length+' ks · '+(spec.direct?'přímý závěs CD':'Nonius pro CD')],
    ['Výška zavěšení nad roštem',millimeterFormat.format(spec.suspension)+' mm'],
    ['Snížení hotového podhledu',e.drop+' mm'],
    ['Kotvení závěsů',hangers.length+' bodů · '+(e.substrate==='concrete'?'stropní hřeb Knauf DN 6 po ověření podkladu a kotevních podmínek':'kotvu a polohu ověř podle nosného podkladu')],
    ['Kotvení UD podle podkladu',udFix+' bodů při rozteči do 625 mm'],
    ['Desky '+ceilingBoardFor(e).name+' 1250 × 2000 × 12,5 mm',boards+' ks · odhad podle plochy a rezervy '+e.reserve+' %'],
    ['Šrouby TN 3,5 × 25 mm',screws+' ks · odhad pro první vrstvu'],
    ['Tmel Knauf Uniflott',digits.format(area*(e.layers===2?.5:.3))+' kg · orientačně'],
    ['Výztužná páska na čelní spáry',lengthText(area*.45)+' · orientačně'],
    ['Separační páska Trenn-Fix po obvodu',lengthText(perimeter)]
  ];
  if(e.layers===2) items.push(['Šrouby TN 3,5 × 35 mm',screws+' ks · odhad pro druhou vrstvu']);
  if(spec.direct || layout.total>=40) items.push(['Šrouby LN 3,5 × 11 mm (závěs–CD)',2*hangers.length+' ks']);
  if(!spec.direct) items.push(['Nonius · horní díl, spodní díl a závlačka',hangers.length+' ks od každého dílu']);
  const details=layout.complex?'<p class="form-note">Výkaz pokrývá základní rošt. U šikmin, vnitřních rohů a výřezů ověř místní rozteče, oporu hran desek, kotvení a dilatace podle detailu Knauf.</p>':'';
  const cutNote=layout.cutEdges.length?'<p class="form-note">Oranžové hrany označují prostupy k dopracování. Výkaz u nich nezahrnuje výměny, jejich závěsy ani požární odstupy.</p>':'';
  const isolated=layout.isolated?'<p class="form-note">'+layout.isolated+' úseků roštu nemá křížení. Jejich napojení vyžaduje místní doplnění profilů nebo změnu směru roštu.</p>':'';
  return details+cutNote+isolated+levelList([['Čistá plocha podhledu',roomAreaText(area)],...items]);
}
