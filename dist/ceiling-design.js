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
const ceilingBoard={width:1.25,length:2,mm:12.5,mass:8.5};
const ceilingMountSpacing=500;
const ceilingEdges={main:150,mount:100,hanger:250};
const ceilingStockLength=3;

function ceilingDesignSpec(e) {
  const loadClass=ceilingLoadClasses.find(item=>e.mass<=item.limit);
  if(!loadClass || e.mass<e.layers*ceilingBoard.mass) {
    return {error:'Zadej celkovou plošnou hmotnost nejméně '+digits.format(e.layers*ceilingBoard.mass)+' kg/m² a nejvýše 50 kg/m².'};
  }
  const suspension=e.drop-54-e.layers*ceilingBoard.mm;
  if(suspension<15) {
    return {error:'Pro dvě úrovně CD zadej snížení alespoň '+Math.ceil(15+54+e.layers*ceilingBoard.mm)+' mm.'};
  }
  return {...loadClass,mount:ceilingMountSpacing,suspension,direct:suspension<=180};
}

function validCeilingDesign(e) {
  return e.system==='d112' && [1,2].includes(e.layers) && finite(e.mass,e.layers*ceilingBoard.mass,50) &&
    Number.isInteger(e.drop) && finite(e.drop,1,30000) && Number.isInteger(e.reserve) && finite(e.reserve,0,30) &&
    ['concrete','other'].includes(e.substrate) && !ceilingDesignSpec(e).error;
}

function ceilingAxisPositions(length,spacing,edge) {
  const count=Math.max(1,Math.ceil((length-2*edge)/spacing-1e-9)+1);
  if(count===1) return [length/2];
  return Array.from({length:count},(_,i)=>edge+i*(length-2*edge)/(count-1));
}

function designedCeilingLayout(e,f,room) {
  const spec=ceilingDesignSpec(e);
  if(spec.error) return spec;
  if(e.drop>=f.height*1000) return {error:'Spodní líc podhledu musí zůstat nad podlahou místnosti.'};
  const vertices=room.pieces.flat();
  const xs=vertices.map(p=>p.x),ys=vertices.map(p=>p.y);
  const minX=Math.min(...xs),minY=Math.min(...ys);
  const dx=Math.max(...xs)-minX,dy=Math.max(...ys)-minY;
  if(Math.abs(dx*dy-room.area)>1e-6) {
    return {error:'Automatický výpočet D112.cz podporuje obdélník rovnoběžný s osami půdorysu bez výřezů.'};
  }
  if(Math.max(dx,dy)>15+1e-8) {
    return {error:'Místnost přesahuje 15 m v jednom směru. Výpočet potřebuje samostatná dilatační pole.'};
  }
  if(Math.min(dx,dy)<.12) return {error:'Rozměr pole je příliš malý pro dvouúrovňový rošt CD 60/27.'};
  if(stairsOn(f).some(s=>cutSlab(room.pieces,[stairCorners(s)]).reduce((sum,p)=>sum+polygonArea(p),0)<room.area-1e-6) ||
    cutSlab(room.pieces,chimneyCuts(ceilingLevel(f)-e.drop/1000,ceilingLevel(f)))
      .reduce((sum,p)=>sum+polygonArea(p),0)<room.area-1e-6) {
    return {error:'Schodišťový nebo komínový otvor vyžaduje výměny. Tento rastr počítá souvislé pole.'};
  }
  const alongX=e.direction==='x',length=alongX?dx:dy,width=alongX?dy:dx;
  const at=(s,t)=>alongX?point(minX+s,minY+t):point(minX+t,minY+s);
  const rows=ceilingAxisPositions(width,spec.main/1000,ceilingEdges.main/1000);
  const columns=ceilingAxisPositions(length,spec.mount/1000,ceilingEdges.mount/1000);
  const support=ceilingAxisPositions(length,spec.hanger/1000,ceilingEdges.hanger/1000);
  const main=rows.map(t=>({a:at(0,t),b:at(length,t)}));
  const mount=columns.map(s=>({a:at(s,0),b:at(s,width)}));
  const ud=[at(0,0),at(length,0),at(length,width),at(0,width)];
  const hangers=rows.flatMap(t=>support.map(s=>at(s,t)));
  const mainLength=main.length*length,mountLength=mount.length*width;
  // Catalog masses of the selected profiles, excluding accessories and finishes.
  const basicMass=e.layers*ceilingBoard.mass+(.55*(mainLength+mountLength)+.37*2*(length+width))/room.area;
  if(e.mass<basicMass-1e-8) {
    return {error:'Už samotné desky a profily v tomto rastru mají přibližně '+
      digits.format(basicMass)+' kg/m². Započítej i ostatní vrstvy a příslušenství.'};
  }
  return {spec,main,mount,ud,hangers,connectors:main.length*mount.length,area:room.area,
    mainLength,mountLength,length,width,basicMass};
}

function ceilingDesignFields(e) {
  const mass=numberField('mass','Celková plošná hmotnost (kg/m²)',e.mass,8.5,50,true,.1)
    .replace('placeholder="Dle podlaží"','required placeholder="Desky, rošt, izolace a další plošné zatížení"');
  return buildingSelect('direction','Směr nosných profilů',{x:'Podél osy X',y:'Podél osy Y'},e.direction)+
    buildingSelect('layers','Opláštění Knauf WHITE 12,5 mm',{1:'1 vrstva',2:'2 vrstvy'},String(e.layers))+
    mass+millimeterField('drop','Snížení od nosného stropu k hotovému líci',e.drop,1,30000)+
    buildingSelect('substrate','Podklad kotvení závěsů',{other:'Jiný nebo zatím neověřený',concrete:'Ověřený železobeton'},e.substrate)+
    numberField('reserve','Rezerva opláštění (%)',e.reserve,0,30,true,1);
}

function ceilingDesignInput(data,e) {
  return {...e,system:'d112',direction:data.get('direction'),layers:Number(data.get('layers')),
    mass:Number(data.get('mass')),drop:Number(data.get('drop')),reserve:Number(data.get('reserve')),substrate:data.get('substrate')};
}

function ceilingDesignSummary(layout,e) {
  const {spec,area,main,mount,hangers,connectors,length,width}=layout;
  const perimeter=2*(length+width);
  const stockPerRun=run=>Math.ceil(run/ceilingStockLength-1e-9);
  const cdPieces=main.length*stockPerRun(length)+mount.length*stockPerRun(width);
  const udPieces=2*(stockPerRun(length)+stockPerRun(width));
  const udFix=side=>Math.max(2,Math.ceil(side/.625-1e-9)+1);
  const boards=Math.ceil(area*(1+e.reserve/100)/(ceilingBoard.width*ceilingBoard.length)-1e-9)*e.layers;
  const boardsAcross=Math.ceil(width/ceilingBoard.width-1e-9);
  const screws=mount.length*(Math.ceil(width/.17-1e-9)+boardsAcross+1);
  const items=[
    ['Dosazení do tabulky D112.cz',digits.format(e.mass)+' kg/m² · třída do '+spec.limit+' kg/m²'],
    ['Desky a profily bez příslušenství',digits.format(layout.basicMass)+' kg/m² · orientačně'],
    ['Max. rozteče nosné / montážní / závěsy',spec.main+' / '+spec.mount+' / '+spec.hanger+' mm'],
    ['Nosný CD 60/27',main.length+' řad · '+meters(layout.mainLength)],
    ['Montážní CD 60/27',mount.length+' řad · '+meters(layout.mountLength)],
    ['Obvodový UD 28/27',meters(perimeter)+' · '+udPieces+' ks po 3 m'],
    ['CD 60/27 celkem',cdPieces+' ks po 3 m · bez využití odřezků mezi řadami'],
    ['Podélné spojky CD',cdPieces-main.length-mount.length+' ks · minimální odhad před rozpisem spojů'],
    ['Křížové spojky CD/CD',connectors+' ks'],
    ['Závěsy 0,40 kN',hangers.length+' ks · '+(spec.direct?'přímý závěs CD':'Nonius pro CD')],
    ['Výška zavěšení nad roštem',levelFormat.format(spec.suspension)+' mm'],
    ['Snížení hotového podhledu',e.drop+' mm'],
    ['Kotvení závěsů',hangers.length+' bodů · '+(e.substrate==='concrete'?'stropní hřeb Knauf DN 6 po ověření podkladu a kotevních podmínek':'kotvu a polohu ověř podle nosného podkladu')],
    ['Kotvení UD podle podkladu',2*(udFix(length)+udFix(width))+' bodů při rozteči do 625 mm'],
    ['Desky WHITE 1250 × 2000 × 12,5 mm',boards+' ks · odhad podle plochy a rezervy '+e.reserve+' %'],
    ['Šrouby TN 3,5 × 25 mm',screws+' ks · odhad pro první vrstvu'],
    ['Tmel Knauf Uniflott',digits.format(area*(e.layers===2?.5:.3))+' kg · orientačně'],
    ['Výztužná páska na čelní spáry',meters(area*.45)+' · orientačně'],
    ['Separační páska Trenn-Fix po obvodu',meters(perimeter)]
  ];
  if(e.layers===2) items.push(['Šrouby TN 3,5 × 35 mm',screws+' ks · odhad pro druhou vrstvu']);
  if(spec.direct || e.mass>=40) items.push(['Šrouby LN 3,5 × 11 mm (závěs–CD)',2*hangers.length+' ks']);
  if(!spec.direct) items.push(['Nonius · horní díl, spodní díl a závlačka',hangers.length+' ks od každého dílu']);
  return levelList([['Čistá plocha podhledu',roomAreaText(area)],...items]);
}
