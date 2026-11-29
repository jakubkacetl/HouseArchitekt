'use strict';

function sectionWallBounds(floors) {
  const x=[Infinity,-Infinity],y=[Infinity,-Infinity];
  for(const f of floors) for(const w of f.walls.filter(phaseVisible)) {
    x[0]=Math.min(x[0],Math.min(w.a.x,w.b.x)-w.thickness/2);
    x[1]=Math.max(x[1],Math.max(w.a.x,w.b.x)+w.thickness/2);
    y[0]=Math.min(y[0],Math.min(w.a.y,w.b.y)-w.thickness/2);
    y[1]=Math.max(y[1],Math.max(w.a.y,w.b.y)+w.thickness/2);
  }
  return Number.isFinite(x[0])?{x,y}:null;
}
function paperSectionLine(requestedAxis,percent) {
  const bounds=sectionWallBounds(project.floors)??{x:[0,10],y:[0,6]};
  const extent=([lo,hi])=>hi-lo;
  const along=requestedAxis==='auto'?(extent(bounds.x)<=extent(bounds.y)?'x':'y'):requestedAxis;
  const across=along==='x'?'y':'x';
  const [min,max]=bounds[along],[low,high]=bounds[across];
  const floorRanges=project.floors.map(f=>sectionWallBounds([f])?.[across]).filter(Boolean);
  const overlapLow=Math.max(low,...floorRanges.map(range=>range[0]));
  const overlapHigh=Math.min(high,...floorRanges.map(range=>range[1]));
  const centered=overlapHigh>overlapLow?(overlapLow+overlapHigh)/2:(low+high)/2;
  const position=percent==null?centered:low+(high-low)*percent/100;
  const at=value=>along==='x'?point(value,position):point(position,value);
  return {along,across,position,min,max,at};
}
function drawSectionMark(context,tx,f,section) {
  const bounds=sectionWallBounds([f]);
  if(!bounds || section.position<bounds[section.across][0] || section.position>bounds[section.across][1]) return;
  const [a,b]=bounds[section.along].map(value=>tx.p(section.at(value)));
  const axis=unit(a,b);
  context.save();
  context.strokeStyle=context.fillStyle='#185a55';
  context.lineWidth=1.6;
  context.setLineDash([12,4,2,4]);
  line(offsetPoint(a,axis,-17),offsetPoint(b,axis,17));
  context.setLineDash([]);
  context.font='700 15px system-ui';
  context.textAlign='center';
  context.textBaseline='middle';
  for(const p of [offsetPoint(a,axis,-29),offsetPoint(b,axis,29)]) {
    context.beginPath();
    context.arc(p.x,p.y,10,0,2*Math.PI);
    context.fill();
    context.fillStyle='#fff';
    context.fillText('A',p.x,p.y);
    context.fillStyle='#185a55';
  }
  context.restore();
}
function collectSection(section) {
  const floors=orderedFloors(project.floors),lowest=floors[0],foundation=project.foundation;
  const cut=pieces=>lineInPieces(section.at(section.min),section.at(section.max),pieces)
    .map(span=>span.map(t=>section.min+t*(section.max-section.min)));
  const solids=[],rooms=[],stacks=[];
  const add=(pieces,bottom,top,kind)=>addSpans(cut(pieces),bottom,top,kind);
  function addSpans(spans,bottom,top,kind) {
    if(top<=bottom) return;
    for(const [left,right] of spans) solids.push({left,right,bottom,top,kind});
  }
  function stack(f,title,layers,bottom,holes) {
    const outline=outlinePieces(floorOutline(f));
    const first=bottom;
    for(const [i,layer] of layers.entries()) {
      const top=bottom+layer.mm/1000;
      add(cutSlab(outline,[...holes,...chimneyCuts(bottom,top)]),bottom,top,i%2?'layer2':'layer1');
      bottom=top;
    }
    stacks.push({title,layers,bottom:first,top:bottom});
  }
  for(const f of floors) {
    const walls=visibleWalls(f),{profiles,joints}=wallProfiles(walls);
    for(const profile of profiles) {
      const {w}=profile;
      wallProfileSolids(profile,w.openings.flatMap(openingParts),wallHeight(w,f),
        (polygon,bottom,top)=>add([polygon],f.z+bottom,f.z+top,'wall'));
    }
    for(const joint of joints) add([joint.polygon],f.z,f.z+Math.min(...joint.walls.map(w=>wallHeight(w,f))),'wall');
    for(const beam of beamsOn(f).filter(phaseVisible)) {
      const {bottom,top}=beamElevations(beam,f);
      for(const segment of beamLayout(beam,f).segments) {
        add([stairCorners({...segment,width:beam.width})],bottom,top,'beam');
      }
    }
    for(const w of walls) for(const opening of w.openings) for(const lintel of lintelsOn(opening).filter(phaseVisible)) {
      const [a,b]=lintelEnds(opening,lintel,w),bottom=f.z+opening.sill+opening.height;
      add([stairCorners({a,b,width:lintel.width})],bottom,bottom+lintel.height,'lintel');
    }
    const roomLabels=roomLabelsOn(f);
    for(const room of detectedRooms(f)) {
      const spans=cut(room.pieces);
      if(!spans.length) continue;
      const label=roomLabels.find(item=>room.pieces.some(piece=>pointInPolygon(item.p,piece)));
      rooms.push({f,name:label?.name??'Místnost bez názvu',spans,code:'M'+(rooms.length+1)});
    }
    if(f===lowest) {
      const layers=baseFloorLayers(f);
      stack(f,f.name+' · Skladba nejnižší podlahy',layers,f.z-layerThickness(layers),incomingStairs(f).map(stairCorners));
    }
    const upper=nextFloor(f);
    stack(f,f.name+' · Strop'+(upper?' a podlaha podlaží '+upper.name:''),ceilingLayers(f),
      ceilingLevel(f),stairsOn(f).map(stairCorners));
    const last=stacks.at(-1);
    if(upper && last.layers.length && Math.abs(last.top-upper.z)>.001) {
      last.note='Horní líc skladby '+elevation(last.top)+' · hotová podlaha nad ní '+elevation(upper.z)+'.';
    }
  }
  const bottom=solids.reduce((min,s)=>Math.min(min,s.bottom),
    Math.min(lowest.z-layerThickness(baseFloorLayers(lowest)),foundation?.bottom??Infinity));
  const top=solids.reduce((max,s)=>Math.max(max,s.top),Math.max(...stacks.map(s=>s.top),foundation?.top??-Infinity));
  return {floors,foundation,solids,rooms,stacks,bottom,top};
}
const sectionPadding={left:55,right:190,top:40,bottom:62};
function sectionPaperFits(layout,width,height,scale) {
  return scale*width<=layout.artW-sectionPadding.left-sectionPadding.right &&
    scale*height<=layout.artH-sectionPadding.top-sectionPadding.bottom;
}
function drawSectionLegendText(context,text,x,y,maxWidth) {
  context.fillStyle='#183a35';
  context.fillText(text,x,y,maxWidth);
}
function drawSectionArtwork(context,layout,section,data,scale) {
  const {floors,foundation,solids,rooms,bottom,top}=data;
  const w=(section.max-section.min)*scale,h=(top-bottom)*scale;
  const left=margin+sectionPadding.left+(layout.artW-sectionPadding.left-sectionPadding.right-w)/2;
  const yTop=layout.artTop+sectionPadding.top+(layout.artH-sectionPadding.top-sectionPadding.bottom-h)/2;
  const x=value=>left+(value-section.min)*scale,y=value=>yTop+(top-value)*scale;
  const right=x(section.max);
  context.save();
  context.strokeStyle='#cddbd5';
  context.strokeRect(margin,layout.artTop,layout.artW,layout.artH);
  context.font='13px system-ui';
  context.textBaseline='middle';
  for(const f of floors) {
    const yLevel=y(f.z);
    context.strokeStyle='#68847b';
    context.setLineDash([6,4]);
    context.beginPath();
    context.moveTo(left-12,yLevel);
    context.lineTo(right+22,yLevel);
    context.stroke();
    context.setLineDash([]);
  }
  const fills={wall:'#d3d7d3',layer1:'#bad7cb',layer2:'#e5eee9',beam:'#d4ae86',lintel:'#9ab3c4'};
  for(const {left,right,bottom,top,kind} of solids) {
    context.fillStyle=fills[kind];
    context.strokeStyle='#526761';
    const wide=x(right)-x(left),high=y(bottom)-y(top);
    context.fillRect(x(left),y(top),wide,high);
    context.strokeRect(x(left),y(top),wide,high);
  }
  // Keep the level names legible even where Z levels are close together.
  let lastY=-Infinity;
  for(const f of [...floors].sort((a,b)=>b.z-a.z)) {
    const lineY=y(f.z),labelY=Math.max(lineY,lastY+16);
    lastY=labelY;
    if(labelY>layout.artTop+layout.artH-45) break;
    context.strokeStyle='#68847b';
    context.beginPath();
    context.moveTo(right+22,lineY);
    context.lineTo(right+35,labelY);
    context.stroke();
    drawSectionLegendText(context,elevation(f.z)+' · '+f.name,right+39,labelY,145);
  }
  context.textAlign='center';
  context.font='700 12px system-ui';
  for(const {f,spans,code} of rooms) {
    for(const [lo,hi] of spans) {
      const cx=x((lo+hi)/2),cy=y(f.z+f.height/2);
      const available=(hi-lo)*scale-6;
      if(available<18 || f.height*scale<15) continue;
      const label=code+' · '+meters(f.height);
      drawSectionLegendText(context,context.measureText(label).width<=available?label:code,cx,cy,available);
    }
  }
  context.textAlign='left';
  if(foundation) {
    const ax=left-24,y1=y(foundation.top),y2=y(foundation.bottom);
    context.strokeStyle='#185a55';
    context.beginPath();
    context.moveTo(ax-5,y1);context.lineTo(ax+5,y1);
    context.moveTo(ax,y1);context.lineTo(ax,y2);
    context.moveTo(ax-5,y2);context.lineTo(ax+5,y2);
    context.stroke();
    context.save();
    context.translate(ax-10,(y1+y2)/2);
    context.rotate(-Math.PI/2);
    context.textAlign='center';
    drawSectionLegendText(context,'Základy · '+levelFormat.format(foundation.top-foundation.bottom)+' m',0,0,Math.max(95,y2-y1));
    context.restore();
  }
  context.font='13px system-ui';
  drawSectionLegendText(context,solids.length?'M1, M2… označují místnosti v přehledu řezu.':'Řez v této poloze neprotíná zakreslené stavební konstrukce.',
    margin+10,layout.artTop+layout.artH-14,layout.artW-20);
  context.restore();
}
function* sectionDetails(layout,data) {
  const {foundation,floors,rooms,stacks}=data;
  const lines=[
    ['Úrovně základů',true],
    [foundation?'Spodní hrana '+elevation(foundation.bottom)+' · horní hrana '+elevation(foundation.top)+
      ' · výška '+levelFormat.format(foundation.top-foundation.bottom)+' m':'Výška základů není zadána.'],
    ['Výškové úrovně a místnosti',true],
    ...floors.flatMap(f=>[
      [f.name+' · hotová podlaha '+elevation(f.z)+' · spodní líc stropu '+elevation(ceilingLevel(f))+' · světlá výška '+meters(f.height)],
      ...rooms.filter(room=>room.f===f).map(room=>[room.code+' · '+room.name+' · světlá výška '+meters(f.height)])
    ]),
    ...stacks.flatMap(({title,layers,note})=>[
      [title,true],
      layers.length?[layers.map(({name,mm})=>name+' · '+mm+' mm').join('  /  ')+'  |  Celkem '+Math.round(layerThickness(layers)*1000)+' mm']:
        ['Skladba není zadána.'],
      ...(note?[[note]]:[])
    ])
  ];
  function page() {
    const result=createPaperCanvas(layout);
    drawPaperHeading(result.context,layout.width,'Řez A–A · Výškové úrovně, místnosti a skladby · '+layout.format);
    return result;
  }
  let current=page(),y=layout.artTop;
  for(const [text,heading] of lines) {
    const font=heading?'700 15px system-ui':'14px system-ui';
    current.context.font=font;
    for(const line of splitPaperText(current.context,text,layout.artW-10)) {
      if(y+24>layout.height-margin) {
        yield current.canvas;
        current=page();y=layout.artTop;
      }
      current.context.font=font;
      current.context.fillStyle='#172f2c';
      current.context.fillText(line,margin,y+14);
      y+=heading?25:20;
    }
  }
  yield current.canvas;
}
function makeSectionSheet(section,denominator,format) {
  const data=collectSection(section);
  const width=section.max-section.min,height=data.top-data.bottom;
  const targetScale=pixelsPerMm*1000/(denominator||50);
  const candidates=(format==='auto'?Object.keys(paperSizes).slice(1):[format]).map(key=>paperLayout(key,[],true));
  const layout=candidates.find(item=>sectionPaperFits(item,width,height,targetScale))??candidates.at(-1);
  if(denominator && !sectionPaperFits(layout,width,height,targetScale)) {
    throw new Error('Řez A–A se v měřítku 1 : '+denominator+' na list '+layout.format+' nevejde.');
  }
  const scale=denominator?targetScale:Math.min(
    (layout.artW-sectionPadding.left-sectionPadding.right)/Math.max(width,.01),
    (layout.artH-sectionPadding.top-sectionPadding.bottom)/Math.max(height,.01));
  const {canvas,context}=createPaperCanvas(layout);
  drawPaperHeading(context,layout.width,'Příčný řez A–A · podél osy '+section.along.toUpperCase()+
    ' · '+section.across.toUpperCase()+' = '+meters(section.position)+(denominator?' · 1 : '+denominator:'')+' · '+layout.format);
  drawSectionArtwork(context,layout,section,data,scale);
  drawPaperScale(context,margin,layout.artTop+layout.artH+14,scale);
  return {canvas,appendix:sectionDetails(layout,data),widthMm:layout.widthMm,heightMm:layout.heightMm};
}
