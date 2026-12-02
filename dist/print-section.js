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
function paperSectionLine(requestedAxis,percent,floors) {
  const bounds=sectionWallBounds(floors)??{x:[0,10],y:[0,6]};
  const extent=([lo,hi])=>hi-lo;
  const transverse=extent(bounds.x)<=extent(bounds.y)?'x':'y';
  const along=requestedAxis==='transverse'?transverse:requestedAxis==='longitudinal'?(transverse==='x'?'y':'x'):requestedAxis;
  const across=along==='x'?'y':'x';
  const [min,max]=bounds[along],[low,high]=bounds[across];
  const floorRanges=floors.map(f=>sectionWallBounds([f])?.[across]).filter(Boolean);
  const overlapLow=Math.max(low,...floorRanges.map(range=>range[0]));
  const overlapHigh=Math.min(high,...floorRanges.map(range=>range[1]));
  const centered=overlapHigh>overlapLow?(overlapLow+overlapHigh)/2:(low+high)/2;
  const position=percent==null?centered:low+(high-low)*percent/100;
  const at=value=>along==='x'?point(value,position):point(position,value);
  return {along,across,position,min,max,at,bounds};
}
const sectionContentOptions={
  levels:'Výškové kóty podlaží',rooms:'Názvy a světlé výšky místností',
  foundation:'Výška základů',layers:'Skladby podlah a stropů',structure:'Trámy a překlady',
  details:'Samostatný přehled údajů',locator:'Půdorys s vyznačenou čárou A–A'
};
function sectionExportFields(floors) {
  function floorSelect(name,label,selected) {
    return '<label class="field">'+label+'<select name="'+name+'">'+floors.map((floor,i)=>
      '<option value="'+i+'"'+(i===selected?' selected':'')+'>'+escapeHtml(floor.name)+'</option>').join('')+'</select></label>';
  }
  return '<div class="field-grid"><label class="field">Směr řezu A–A<select name="sectionAxis">'+
    '<option value="transverse">Příčný · kratší rozměr</option><option value="longitudinal">Podélný · delší rozměr</option>'+
    '<option value="x">Podél osy X</option><option value="y">Podél osy Y</option></select></label>'+
    '<label class="field">Poloha řezu (%)<input type="number" name="sectionOffset" min="0" max="100" step="0.1" placeholder="Automaticky"></label>'+
    floorSelect('sectionFrom','Od podlaží',0)+floorSelect('sectionTo','Po podlaží',floors.length-1)+'</div>'+
    '<canvas id="sectionExportPreview" class="section-export-preview" width="620" height="220" aria-label="Půdorys s polohou čáry řezu A–A"></canvas>'+
    '<p id="sectionExportPosition" class="form-note" aria-live="polite"></p>'+
    '<fieldset class="section-export-content"><legend>Obsah výkresu</legend>'+
    Object.entries(sectionContentOptions).map(([key,label])=>
      '<label class="toolbar-check"><input type="checkbox" name="'+key+'"'+(key==='locator'?'':' checked')+'> '+label+'</label>').join('')+
    '</fieldset><p class="form-note">Základy se zobrazí při zahrnutí nejnižšího podlaží. Řez respektuje vybranou fázi rekonstrukce.</p>';
}
function readSectionExport(data,ordered) {
  const start=Number(data.get('sectionFrom')),end=Number(data.get('sectionTo'));
  if(start>end) return null;
  const floors=ordered.slice(start,end+1),axis=data.get('sectionAxis'),offset=data.get('sectionOffset');
  const options={axis,...Object.fromEntries(Object.keys(sectionContentOptions).map(key=>[key,data.has(key)]))};
  return {floors,options,section:paperSectionLine(axis,offset===''?null:Number(offset),floors)};
}
function sectionLocatorFloor({floors,section}) {
  const intersects=f=>{
    const across=sectionWallBounds([f])?.[section.across];
    return across && section.position>=across[0] && section.position<=across[1];
  };
  const active=getFloor();
  return floors.includes(active) && intersects(active)?active:floors.find(intersects)??floors[0];
}
function initSectionPreview(floors) {
  const canvas=$('sectionExportPreview'),context=canvas.getContext('2d');
  const form=$('dialogForm'),caption=$('sectionExportPosition');
  let preview=null;
  function render() {
    context.clearRect(0,0,canvas.width,canvas.height);
    const cut=readSectionExport(new FormData(form),floors);
    if(!cut) {
      preview=null;
      caption.textContent='Vyber platný rozsah podlaží.';
      return;
    }
    const {section}=cut,{x,y}=section.bounds;
    const [minX,maxX]=x,[minY,maxY]=y;
    const w=canvas.width,h=canvas.height;
    const scale=Math.min((w-84)/(maxX-minX),(h-84)/(maxY-minY));
    const tx=fittedPlanTransform(w,h,{minX,maxX,minY,maxY},{fixedScale:scale});
    const floor=sectionLocatorFloor(cut);
    preview={section,tx};
    context.lineCap='round';
    context.strokeStyle='#526c66';
    for(const wall of floor.walls.filter(phaseVisible)) {
      const a=tx.p(wall.a),b=tx.p(wall.b);
      context.lineWidth=Math.max(1,wall.thickness*scale);
      context.beginPath();
      context.moveTo(a.x,a.y);
      context.lineTo(b.x,b.y);
      context.stroke();
    }
    // Show the selected position even if the line misses the highlighted floor.
    const start=tx.p(section.at(section.min)),end=tx.p(section.at(section.max));
    context.strokeStyle=context.fillStyle='#185a55';
    context.lineWidth=2;
    context.setLineDash([9,4,2,4]);
    context.beginPath();
    context.moveTo(start.x,start.y);
    context.lineTo(end.x,end.y);
    context.stroke();
    context.setLineDash([]);
    context.font='700 15px system-ui';
    context.textAlign='center';
    context.textBaseline='middle';
    const axis=unit(start,end);
    for(const p of [offsetPoint(start,axis,-15),offsetPoint(end,axis,15)]) context.fillText('A',p.x,p.y);
    caption.textContent='Náhled · '+floor.name+' · '+section.across.toUpperCase()+' = '+lengthText(section.position)+
      '. Kliknutím do půdorysu změníš polohu řezu.';
  }
  for(const key of ['sectionAxis','sectionOffset','sectionFrom','sectionTo']) form.elements[key].oninput=render;
  canvas.onclick=event=>{
    if(!preview) return;
    const {section,tx}=preview,{across,bounds}=section,[low,high]=bounds[across];
    const rect=canvas.getBoundingClientRect();
    const p=tx.inverse(point((event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height));
    form.elements.sectionOffset.value=String(clamp((p[across]-low)/(high-low)*100,0,100).toFixed(1));
    render();
  };
  render();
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
  const start=offsetPoint(a,axis,-17),end=offsetPoint(b,axis,17);
  context.beginPath();
  context.moveTo(start.x,start.y);
  context.lineTo(end.x,end.y);
  context.stroke();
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
function collectSection(section,floors,options) {
  const lowest=orderedFloors(project.floors)[0],includesBase=floors.includes(lowest);
  const foundation=includesBase && options.foundation?project.foundation:null;
  const cut=pieces=>lineInPieces(section.at(section.min),section.at(section.max),pieces)
    .map(span=>span.map(t=>section.min+t*(section.max-section.min)));
  const solids=[],rooms=[],stacks=[],lintels=[];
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
      if(options.layers) add(cutSlab(outline,[...holes,...chimneyCuts(bottom,top)]),bottom,top,i%2?'layer2':'layer1');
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
    for(const beam of (options.structure?beamsOn(f).filter(phaseVisible):[])) {
      const {bottom,top}=beamElevations(beam,f);
      for(const segment of beamLayout(beam,f).segments) {
        add([stairCorners({...segment,width:beam.width})],bottom,top,'beam');
      }
    }
    if(options.structure) for(const w of walls) for(const opening of w.openings) for(const lintel of lintelsOn(opening).filter(phaseVisible)) {
      const [a,b]=lintelEnds(opening,lintel,w),bottom=f.z+lintelPosition(opening,lintel).bottom;
      const spans=cut([stairCorners({a,b,width:lintel.width})]);
      addSpans(spans,bottom,bottom+lintel.height,'lintel');
      if(spans.length) lintels.push({floor:f.name,type:opening.type,lintel,length:distance(a,b),location:spans[0][0],
        couplingNote:lintelCouplingNote(opening,lintel.coupling),rodCount:opening.lintelRodCounts?.[lintel.coupling]});
    }
    const roomLabels=roomLabelsOn(f);
    for(const room of (options.rooms?detectedRooms(f):[])) {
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
    Math.min(floors[0].z,foundation?.bottom??Infinity));
  const top=solids.reduce((max,s)=>Math.max(max,s.top),Math.max(...floors.map(ceilingLevel),foundation?.top??-Infinity));
  return {floors,foundation,includesBase,solids,rooms,stacks,lintels,bottom,top};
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
function drawSectionArtwork(context,layout,section,data,scale,options) {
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
  for(const f of (options.levels?floors:[])) {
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
  for(const f of (options.levels?[...floors].reverse():[])) {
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
  for(const {f,spans,code,name} of rooms) {
    for(const [lo,hi] of spans) {
      const cx=x((lo+hi)/2),cy=y(f.z+f.height/2);
      const available=(hi-lo)*scale-6;
      if(available<18 || f.height*scale<15) continue;
      const roomLabel=options.details?code:name;
      const label=roomLabel+' · '+lengthText(f.height);
      const lines=splitPaperText(context,label,available);
      const visible=lines.length<=2 && f.height*scale>=lines.length*13?lines:[roomLabel];
      visible.forEach((text,i)=>drawSectionLegendText(context,text,cx,cy+i*13,available));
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
    drawSectionLegendText(context,'Základy · '+lengthText(foundation.top-foundation.bottom),0,0,Math.max(95,y2-y1));
    context.restore();
  }
  context.font='13px system-ui';
  const note=!solids.length?'Řez v této poloze neprotíná zakreslené stavební konstrukce.':
    rooms.length && options.details?'M1, M2… označují místnosti v přehledu řezu.':'';
  if(note) drawSectionLegendText(context,note,margin+10,layout.artTop+layout.artH-14,layout.artW-20);
  context.restore();
}
function* sectionDetails(layout,data,options) {
  const {foundation,includesBase,floors,rooms,stacks,lintels}=data;
  const lines=[
    ...(options.foundation && includesBase?[
      ['Úrovně základů',true],
      [foundation?'Spodní hrana '+elevation(foundation.bottom)+' · horní hrana '+elevation(foundation.top)+
        ' · výška '+lengthText(foundation.top-foundation.bottom):'Výška základů není zadána.']
    ]:[]),
    ...(options.levels || rooms.length?[['Podlaží a místnosti',true],...floors.flatMap(f=>{
      const items=rooms.filter(room=>room.f===f);
      if(!options.levels && !items.length) return [];
      const levels=' · hotová podlaha '+elevation(f.z)+' · spodní líc stropu '+elevation(ceilingLevel(f))+' · světlá výška '+lengthText(f.height);
      return [[f.name+(options.levels?levels:'')],...items.map(room=>[room.code+' · '+room.name+' · světlá výška '+lengthText(f.height)])];
    })]:[]),
    ...(options.layers?stacks.flatMap(({title,layers,note})=>[
      [title,true],
      layers.length?[layers.map(({name,mm})=>name+' · '+mm+' mm').join('  /  ')+'  |  Celkem '+Math.round(layerThickness(layers)*1000)+' mm']:
        ['Skladba není zadána.'],
      ...(note?[[note]]:[])
    ]):[]),
    ...(lintels.length?[['Překlady v řezu',true],...lintels.map(({floor,type,lintel,length,location,couplingNote,rodCount})=>
      [floor+' · '+(type==='door'?'Dveře':'Okno')+' · '+lengthText(location)+' · '+lintelTitle(lintel)+
        ' · '+lintelSizing(lintel,length)+' · '+lintelCouplingLabel(lintel)+(rodCount?' · '+rodCount+'× závitová tyč':'')+(couplingNote?' · '+couplingNote:'')])]:[])
  ];
  if(!lines.length) return;
  const paper={layout,title:'Řez A–A · Přehled údajů',scale:'—'};
  let current=createPaperCanvas(layout),y=layout.artTop;
  for(const [text,heading] of lines) {
    const font=heading?'700 15px system-ui':'14px system-ui';
    current.context.font=font;
    for(const line of splitPaperText(current.context,text,layout.artW-10)) {
      if(y+24>layout.titleY-sidebarGap) {
        yield {...paper,canvas:current.canvas};
        current=createPaperCanvas(layout);y=layout.artTop;
      }
      current.context.font=font;
      current.context.fillStyle='#172f2c';
      current.context.fillText(line,margin,y+14);
      y+=heading?25:20;
    }
  }
  yield {...paper,canvas:current.canvas};
}
function makeSectionSheet({section,floors,options},denominator,format,titleHeight) {
  const data=collectSection(section,floors,options);
  const width=section.max-section.min,height=data.top-data.bottom;
  const targetScale=pixelsPerMm*1000/(denominator||50);
  const candidates=(format==='auto'?Object.keys(paperSizes).slice(1):[format]).map(key=>paperLayout(key,false,titleHeight));
  const layout=candidates.find(item=>sectionPaperFits(item,width,height,targetScale))??candidates.at(-1);
  if(denominator && !sectionPaperFits(layout,width,height,targetScale)) {
    throw new Error('Řez A–A se v měřítku 1 : '+denominator+' na list '+layout.format+' nevejde.');
  }
  const scale=denominator?targetScale:Math.min(
    (layout.artW-sectionPadding.left-sectionPadding.right)/Math.max(width,.01),
    (layout.artH-sectionPadding.top-sectionPadding.bottom)/Math.max(height,.01));
  const {canvas,context}=createPaperCanvas(layout);
  const title=options.axis==='transverse'?'Příčný řez A–A':options.axis==='longitudinal'?'Podélný řez A–A':'Řez A–A';
  const scope='Podél osy '+section.along.toUpperCase()+' · '+section.across.toUpperCase()+' = '+lengthText(section.position);
  drawSectionArtwork(context,layout,section,data,scale,options);
  drawPaperScale(context,margin,layout.artTop+layout.artH+14,scale);
  return {canvas,layout,title,scope,scale:paperScaleLabel(denominator),appendix:options.details?sectionDetails(layout,data,options):[]};
}
