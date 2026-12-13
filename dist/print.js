'use strict';

const paperSizes={A4:[297,210],A3:[420,297],A2:[594,420],A1:[841,594],A0:[1189,841]};
const pixelsPerMm=96/25.4;
const margin=42;
let planAnnotations=null;
let completeDrawingPrint=false;
const titleBlockHeight=154,sidebarWidth=336,sidebarGap=18;
function paperLayout(format,hasLegend=false,titleHeight=titleBlockHeight) {
  const [widthMm,heightMm]=paperSizes[format];
  const width=widthMm*pixelsPerMm,height=heightMm*pixelsPerMm;
  const sidebarW=sidebarWidth,sidebarX=width-margin-sidebarW,titleY=height-margin-titleHeight;
  const artW=(hasLegend?sidebarX-sidebarGap:width-margin)-margin;
  const artTop=margin,artH=(hasLegend?height-margin:titleY-sidebarGap)-artTop-32;
  const density=Math.min(3,6500/Math.max(width,height),Math.sqrt(18_000_000/(width*height)));
  return {format,widthMm,heightMm,width,height,artW,artTop,artH,sidebarX,sidebarW,titleY,density,hasLegend};
}
function planFits(bounds,layout,denominator) {
  const scale=pixelsPerMm*1000/denominator;
  return (bounds.maxX-bounds.minX)*scale<=layout.artW-132 &&
    (bounds.maxY-bounds.minY)*scale<=layout.artH-120;
}
function selectPaper(format,bounds,hasLegend,isModel,denominator,labelCount,titleHeight) {
  if(format!=='auto') return paperLayout(format,hasLegend,titleHeight);
  const formats=Object.keys(paperSizes).slice(isModel?1:labelCount>25?2:1);
  return formats.map(key=>paperLayout(key,hasLegend,titleHeight))
    .find(layout=>!bounds || planFits(bounds,layout,denominator||50))??paperLayout('A0',hasLegend,titleHeight);
}
let printingModelCanvas, printingGl, printingProgram;
const professionNames={building:'Stavba',electricity:'Elektroinstalace',water:'Voda',drain:'Kanalizace',gas:'Plyn',heating:'Vytápění'};
const completeDrawingNames={floorPlan:'Půdorys',structure:'Trámy a překlady',networks:'Sítě'};
function professionSheet(f,profession,denominator,format,{complete=false,section=null,titleHeight}={}) {
  printProfession=profession;
  completeDrawingPrint=complete;
  try {return makePrintSheet(f,false,denominator,format,true,section,titleHeight);}
  finally {printProfession=null;completeDrawingPrint=false;}
}

function drawPaperModel(context,w,h,{faces,networkFaces,bounds,annotations},density) {
  const lines=gridLines(bounds),tx=projection(w,h,bounds,1.16);
  if(!printingModelCanvas) {
    printingModelCanvas=document.createElement('canvas');
    printingGl=printingModelCanvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
    printingModelCanvas.addEventListener('webglcontextrestored',()=>{printingProgram=null;});
  }
  if(printingGl && !printingGl.isContextLost()) {
    printingProgram=drawGl(printingGl,w,h,faces,lines,tx,printingProgram,density,networkFaces);
    context.drawImage(printingModelCanvas,0,0,w,h);
  } else drawModelFallback(context,w,h,faces,lines,tx,networkFaces);

  drawModelAnnotations(context,tx,annotations);
  if (!faces.length && !networkFaces.length && !annotations.length) {
    context.fillStyle='#526c66';
    context.font='16px system-ui';
    context.textAlign='center';
    context.fillText('Ve vybraných podlažích nejsou žádné viditelné prvky.',w/2,h/2);
    context.textAlign='left';
  }
}
function drawPaperScale(context,x,y,scale) {
  const target=120/scale,power=10**Math.floor(Math.log10(target));
  const metersPerBar=power*[5,2,1].find(n=>power*n<=target+1e-9);
  const size=metersPerBar*scale;
  context.strokeStyle='#334e46';
  context.beginPath();
  context.moveTo(x,y-5);
  context.lineTo(x,y);
  context.lineTo(x+size,y);
  context.lineTo(x+size,y-5);
  context.stroke();
  context.fillStyle='#334e46';
  context.font='12px system-ui';
  context.fillText('0',x,y+15);
  context.textAlign='right';
  context.fillText(lengthText(metersPerBar),x+size,y+15);
  context.textAlign='left';
}
function splitPaperText(context,text,maxWidth) {
  const lines=[];
  let line='';
  for(const word of text.split(/[ \t\r\n]+/)) {
    const next=line?line+' '+word:word;
    if(context.measureText(next).width<=maxWidth) {line=next;continue;}
    if(line) lines.push(line);
    line='';
    for(const letter of word) {
      if(line && context.measureText(line+letter).width>maxWidth) {lines.push(line);line='';}
      line+=letter;
    }
  }
  if(line) lines.push(line);
  return lines;
}
function queuePlanLabel(category,text,anchor,color,kind='network',placement=null) {
  if(!planLabelsVisible(category)) return true;
  if(!planAnnotations) return false;
  planAnnotations.labels.push({text,anchor,color,kind,...placement});
  return true;
}
function drawPlanLabels(context,w,h,{labels,occupied,labelBoxes}) {
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w+3,b.x+b.w+3)-Math.max(a.x,b.x))*
    Math.max(0,Math.min(a.y+a.h+3,b.y+b.h+3)-Math.max(a.y,b.y));
  context.save();
  context.textAlign='left';
  context.textBaseline='middle';
  const priority=label=>label.position?0:label.kind==='route'?1:2;
  for(const {text,anchor,color,kind,id,position,active,lintelOpening,worldAnchor} of labels.sort((a,b)=>priority(a)-priority(b))) {
    if(labelBoxes && !position && (anchor.x<-24 || anchor.y<-24 || anchor.x>w+24 || anchor.y>h+24)) continue;
    const font=kind==='room'?'600 15px system-ui':'600 13px system-ui';
    context.font=font;
    const lines=splitPaperText(context,text,Math.min(w*.30,285));
    if(!lines.length) continue;
    const bw=Math.max(...lines.map(line=>context.measureText(line).width))+14,bh=lines.length*16+10;
    const candidate=(x,y)=>({x:clamp(x,4,w-bw-4),y:clamp(y,4,h-bh-4),w:bw,h:bh});
    const scored=box=>occupied.reduce((sum,other)=>sum+overlap(box,other),0);
    let box=position?{x:position.x-bw/2,y:position.y-bh/2,w:bw,h:bh}:
      kind==='network'?candidate(anchor.x+14,anchor.y-bh-8):candidate(anchor.x-bw/2,anchor.y-bh/2);
    let best=position?0:scored(box);
    for(let gap=12;gap<=180 && best;gap+=16) {
      for(const [dx,dy] of [[1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]]) {
        const choice=candidate(anchor.x+(dx===0?-bw/2:dx>0?gap:-bw-gap),
          anchor.y+(dy===0?-bh/2:dy>0?gap:-bh-gap));
        const score=scored(choice);
        if(score<best) {box=choice;best=score;}
        if(!best) break;
      }
    }
    occupied.push(box);
    if(id) labelBoxes?.push({...box,id,lintelOpening,worldAnchor});
    const end=point(clamp(anchor.x,box.x,box.x+bw),clamp(anchor.y,box.y,box.y+bh));
    if(distance(anchor,end)>4) {
      context.strokeStyle=color;
      context.lineWidth=.85;
      context.globalAlpha=.7;
      line(anchor,end);
      context.globalAlpha=1;
    }
    context.fillStyle='#ffffffee';
    context.fillRect(box.x,box.y,bw,bh);
    if(kind==='route') {
      context.strokeStyle=color;
      context.lineWidth=active?2:1;
      context.strokeRect(box.x,box.y,bw,bh);
    }
    context.fillStyle=color;
    lines.forEach((label,i)=>context.fillText(label,box.x+7,box.y+13+i*16));
  }
  context.restore();
}
function createPaperCanvas(layout) {
  const {width,height,density}=layout;
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*density);
  canvas.height=Math.round(height*density);
  const context=canvas.getContext('2d',{alpha:false});
  context.scale(canvas.width/width,canvas.height/height);
  context.fillStyle='#fff';
  context.fillRect(0,0,width,height);
  return {canvas,context};
}
function paperTitleExtraRows({version,note}) {
  if(!version && !note) return [];
  const context=document.createElement('canvas').getContext('2d');
  context.font='13px system-ui';
  return [['VERZE',version],['POZNÁMKA',note]].filter(([,value])=>value).map(([label,value])=>{
    const lines=splitPaperText(context,value,sidebarWidth-16);
    return {label,lines,height:33+14*(lines.length-1)};
  });
}
function drawPaperTitle({canvas,layout,title,scope,scale},number,{name,site,author,date},extraRows=[]) {
  const context=canvas.getContext('2d'),{sidebarX:x,sidebarW:w,titleY:y,format}=layout;
  context.save();
  context.strokeStyle='#637c74';
  context.lineWidth=1;
  function cell(label,value,left,top,width,height,bold=false,wrappedLines=null) {
    context.fillStyle=bold?'#f0f5f2':'#fff';
    context.fillRect(left,top,width,height);
    context.strokeRect(left,top,width,height);
    context.fillStyle='#405c54';
    context.font='10px system-ui';
    context.fillText(label,left+8,top+12);
    context.fillStyle='#172f2c';
    context.font=(bold?'700 15':'13')+'px system-ui';
    const lines=wrappedLines??splitPaperText(context,value||'—',width-16);
    const maxLines=wrappedLines?wrappedLines.length:height<40?1:2;
    lines.slice(0,maxLines).forEach((line,i)=>{
      const more=i===maxLines-1 && lines.length>maxLines;
      context.fillText(more?line.slice(0,-1)+'…':line,left+8,top+26+i*14,width-16);
    });
  }
  cell('PROJEKT',name,x,y,w,46,true);
  cell('VÝKRES',title,x,y+46,w,42,true);
  cell('MÍSTO STAVBY',site,x,y+88,w/2,33);
  cell('ZPRACOVAL',author,x+w/2,y+88,w/2,33);
  let rowY=y+121;
  for(const {label,lines,height} of extraRows) {
    cell(label,'',x,rowY,w,height,false,lines);
    rowY+=height;
  }
  cell('MĚŘÍTKO',scale,x,rowY,90,33);
  cell('DATUM',date,x+90,rowY,111,33);
  cell('FORMÁT',format,x+201,rowY,66,33);
  cell('LIST',String(number).padStart(2,'0'),x+267,rowY,w-267,33);
  if(scope) {
    const left=margin+(layout.hasLegend && scale!=='Bez měřítka' && scale!=='—'?150:0);
    context.font='13px system-ui';
    context.fillStyle='#405c54';
    context.fillText(scope,left,layout.height-margin,Math.max(1,x-left-20));
  }
  context.restore();
}
const legendHeaderHeight=50,legendSymbolWidth=77;
function paperLegendRow(context,entry,width) {
  context.font='13px system-ui';
  const lines=splitPaperText(context,entry.label,width-legendSymbolWidth-16);
  return {entry,lines,height:Math.max(31,lines.length*16+12)};
}
function drawPaperLegendTable(context,rows,x,y,width,continued=false) {
  context.save();
  context.textBaseline='middle';
  context.strokeStyle='#b4c6be';
  context.fillStyle='#e5efe9';
  context.fillRect(x,y,width,28);
  context.strokeRect(x,y,width,28);
  context.font='700 14px system-ui';
  context.fillStyle='#172f2c';
  context.fillText(continued?'Legenda sítí · pokračování':'Legenda sítí',x+8,y+14);
  y+=28;
  context.strokeRect(x,y,legendSymbolWidth,22);
  context.strokeRect(x+legendSymbolWidth,y,width-legendSymbolWidth,22);
  context.font='600 11px system-ui';
  context.fillText('Značka',x+8,y+11);
  context.fillText('Popis',x+legendSymbolWidth+8,y+11);
  y+=22;
  for(const {entry,lines,height} of rows) {
    const {code,color,dash}=entry;
    context.strokeRect(x,y,legendSymbolWidth,height);
    context.strokeRect(x+legendSymbolWidth,y,width-legendSymbolWidth,height);
    if(code) {
      context.fillStyle=color;
      context.font='700 13px system-ui';
      context.fillText(code,x+8,y+15);
      context.strokeStyle=color;
      context.lineWidth=2;
      context.setLineDash(dash);
      context.beginPath();
      context.moveTo(x+42,y+15);
      context.lineTo(x+67,y+15);
      context.stroke();
      context.setLineDash([]);
      context.lineWidth=1;
      context.strokeStyle='#b4c6be';
    } else {
      context.save();
      context.translate(x+legendSymbolWidth/2,y+height/2);
      drawInstallationGlyph(context,entry);
      context.restore();
    }
    context.fillStyle='#172f2c';
    context.font='13px system-ui';
    lines.forEach((line,i)=>context.fillText(line,x+legendSymbolWidth+8,y+14+i*16));
    y+=height;
  }
  context.restore();
  return y;
}
function* paperLegendAppendix(entries,paper) {
  if(!entries.length) return;
  const {layout,title,scope}=paper;
  const width=layout.width-2*margin;
  const capacity=layout.titleY-margin-sidebarGap-legendHeaderHeight;
  let page=createPaperCanvas(layout),rows=[],used=0;
  function render() {
    drawPaperLegendTable(page.context,rows,margin,margin,width,true);
    return {...paper,canvas:page.canvas,title:title+' · Legenda sítí',scope,scale:'—'};
  }
  for(const entry of entries) {
    const {lines}=paperLegendRow(page.context,entry,width);
    const perPage=Math.floor((capacity-12)/16);
    for(let i=0;i<lines.length;i+=perPage) {
      const part=lines.slice(i,i+perPage),height=Math.max(31,part.length*16+12);
      if(rows.length && used+height>capacity) {
        yield render();
        page=createPaperCanvas(layout);rows=[];used=0;
      }
      rows.push({entry,lines:part,height});
      used+=height;
    }
  }
  if(rows.length) yield render();
}
function makePrintSheet(f=getFloor(),isModel=view==='3d',denominator=0,format='A4',compactRoutes=false,section=null,titleHeight) {
  const modelScene=isModel?visibleModel():null;
  const allFloors=isModel && $('showAllFloors').checked;
  const floorName=allFloors?'Všechna podlaží':f.name;
  const floorLabel=allFloors?floorName:floorName+' · '+elevation(f.z);
  const viewLabel=printProfession!==null?(completeDrawingNames[printProfession]??professionNames[printProfession]):isModel?'3D model':'2D půdorys';
  const installations=(isModel?modelScene.installations:installationOn(f)).filter(e=>networkVisible(e.system) && phaseVisible(e));
  const present=new Set(installations.map(e=>e.system+'.'+e.type));
  const symbols=installationLegendEntries().filter(e=>present.has(e.system+'.'+e.type));
  const routeReferences=compactRoutes && !isModel && planLabelsVisible('routes')?routeReferencesOn(f):new Map();
  if(completeDrawingPrint && routeReferences.size) addPaperRouteConnections(f,routeReferences);
  const legend=[...routeReferences.values(),...symbols];
  const bounds=isModel?null:bounds2(f,{doorSwing:true});
  const labelCategory={route:'routes',point:'devices',area:'heatingAreas'};
  const labelCount=installations.filter(e=>planLabelsVisible(labelCategory[installationType(e)[1]])).length;
  const layout=selectPaper(format,bounds,legend.length>0,isModel,denominator,labelCount,titleHeight);
  const {density,artW,artTop,artH}=layout;
  if(bounds && denominator && !planFits(bounds,layout,denominator)) {
    throw new Error('Výkres „'+f.name+' · '+viewLabel+'“ se v měřítku 1 : '+denominator+' na list '+layout.format+' nevejde.');
  }
  const {canvas,context}=createPaperCanvas(layout);
  const scope=floorLabel+(modelScene?.annotations.length?' · Kóty promítnuté na úroveň podlaží':'');
  context.save();
  context.translate(margin,artTop);
  context.beginPath();
  context.rect(0,0,artW,artH);
  context.clip();
  let scale;
  if (isModel) drawPaperModel(context,artW,artH,modelScene,density);
  else {
    const fixedScale=denominator?pixelsPerMm*1000/denominator:
      Math.min((artW-132)/Math.max(1,bounds.maxX-bounds.minX),(artH-120)/Math.max(1,bounds.maxY-bounds.minY));
    const tx=fittedPlanTransform(artW,artH,bounds,{fixedScale});
    scale=tx.s;
    const screenContext=ctx;
    ctx=context;
    planAnnotations={labels:[],occupied:[],routeReferences};
    try {
      drawPlanArtwork(artW,artH,tx,f);
      drawPlanLabels(context,artW,artH,planAnnotations);
      if(section && printProfession==='floorPlan') drawSectionMark(context,tx,f,section);
    } finally {
      ctx=screenContext;
      planAnnotations=null;
    }
  }
  context.restore();
  context.strokeStyle='#cddbd5';
  context.strokeRect(margin,artTop,artW,artH);
  if(!isModel) drawPaperScale(context,margin,artTop+artH+14,scale);
  const paper={canvas,layout,title:viewLabel+' · '+floorName,scope,
    scale:isModel?'Bez měřítka':paperScaleLabel(denominator)};
  const legendLimit=layout.titleY-layout.artTop-sidebarGap-legendHeaderHeight-22;
  let legendHeight=0;
  const rows=[];
  for(const entry of legend) {
    const row=paperLegendRow(context,entry,layout.sidebarW);
    if(legendHeight+row.height>legendLimit) break;
    rows.push(row);
    legendHeight+=row.height;
  }
  if(legend.length) {
    const bottom=drawPaperLegendTable(context,rows,layout.sidebarX,artTop,layout.sidebarW);
    if(rows.length<legend.length) {
      context.font='12px system-ui';
      context.fillStyle='#405c54';
      context.fillText('Pokračování na dalším listu',layout.sidebarX+8,bottom+17);
    }
  }
  return {...paper,appendix:paperLegendAppendix(legend.slice(rows.length),paper)};
}
const paperScaleLabel=denominator=>denominator?'1 : '+denominator:'Grafické';
const paperDate=()=>new Intl.DateTimeFormat('cs-CZ',{dateStyle:'medium'}).format(new Date());

function addPaperRouteConnections(f,references) {
  const otherFloors=new Map([[f,references]]);
  function add(id,otherFloor,otherId) {
    const reference=references.get(id);
    if(!reference) return;
    if(!otherFloors.has(otherFloor)) otherFloors.set(otherFloor,routeReferencesOn(otherFloor));
    const target=otherFloors.get(otherFloor).get(otherId);
    if(target) reference.label+=' · Propojeno s '+otherFloor.name+' ('+target.code+')';
  }
  for(const {e,floor,target} of projectRouteLinks(project.floors)) {
    if(floor===f) add(e.id,target.floor,target.e.id);
    if(target.floor===f) add(target.e.id,floor,e.id);
  }
}
function completeDrawingSheets(floors) {
  const professions=['electricity','water','drain','gas','heating'];
  const professionOf=e=>['radiator','underfloor'].includes(e.system)?'heating':e.system;
  const links=projectRouteLinks(floors).filter(({e,target})=>phaseVisible(e) && phaseVisible(target.e));
  return floors.flatMap(f=>{
    const present=new Set(installationOn(f).filter(phaseVisible).map(professionOf));
    for(const {e,floor,target} of links) if(f.z>=floor.z && f.z<=target.floor.z) present.add(professionOf(e));
    return ['floorPlan','structure',...(present.size?professions.filter(key=>present.has(key)):['networks'])]
      .map(profession=>({f,profession}));
  });
}
const tileMarginMm=8,tileOverlapMm=10;

function tileGrid(layout,format) {
  // All drawing sheets reserve an outer margin. Keep a little white space around the original content.
  const sourceInset=tileMarginMm;
  const sourceW=layout.widthMm-2*sourceInset,sourceH=layout.heightMm-2*sourceInset;
  const [long,short]=paperSizes[format];
  function grid(widthMm,heightMm) {
    const usableW=widthMm-2*tileMarginMm,usableH=heightMm-2*tileMarginMm;
    const stepX=usableW-tileOverlapMm,stepY=usableH-tileOverlapMm;
    const columns=Math.max(1,Math.ceil((sourceW-tileOverlapMm)/stepX-1e-9));
    const rows=Math.max(1,Math.ceil((sourceH-tileOverlapMm)/stepY-1e-9));
    return {widthMm,heightMm,usableW,usableH,stepX,stepY,columns,rows};
  }
  const portrait=grid(short,long),landscape=grid(long,short);
  const best=landscape.columns*landscape.rows<portrait.columns*portrait.rows?landscape:portrait;
  return {...best,sourceInset,sourceW,sourceH};
}

function* printablePages(page,format,sheetNumber) {
  const {canvas:source,layout}=page;
  if(!format || paperSizes[format][0]>=layout.widthMm) {
    yield page;
    return;
  }
  const {widthMm,heightMm,usableW,usableH,stepX,stepY,columns,rows,sourceInset,sourceW,sourceH}=tileGrid(layout,format);
  const width=widthMm*pixelsPerMm,height=heightMm*pixelsPerMm;
  const tileLayout={widthMm,heightMm,width,height,density:layout.density};
  const sourceScaleX=source.width/layout.widthMm,sourceScaleY=source.height/layout.heightMm;
  const edge=tileMarginMm*pixelsPerMm,markReach=2.5*pixelsPerMm;
  const halfOverlap=tileOverlapMm/2*pixelsPerMm;
  for(let row=0;row<rows;row++) for(let column=0;column<columns;column++) {
    const left=column*stepX,top=row*stepY;
    const cropW=Math.min(usableW,sourceW-left),cropH=Math.min(usableH,sourceH-top);
    const artW=cropW*pixelsPerMm,artH=cropH*pixelsPerMm;
    const {canvas,context}=createPaperCanvas(tileLayout);
    context.drawImage(source,(sourceInset+left)*sourceScaleX,(sourceInset+top)*sourceScaleY,
      cropW*sourceScaleX,cropH*sourceScaleY,edge,edge,artW,artH);

    // Guide marks bracket each shared strip at its midpoint, outside the drawing.
    context.strokeStyle='#293c37';
    context.lineWidth=.75;
    context.beginPath();
    function verticalMark(x) {
      context.moveTo(x,edge-markReach);
      context.lineTo(x,edge-1);
      context.moveTo(x,edge+artH+1);
      context.lineTo(x,edge+artH+markReach);
    }
    function horizontalMark(y) {
      context.moveTo(edge-markReach,y);
      context.lineTo(edge-1,y);
      context.moveTo(edge+artW+1,y);
      context.lineTo(edge+artW+markReach,y);
    }
    if(column>0) verticalMark(edge+halfOverlap);
    if(column<columns-1) verticalMark(edge+artW-halfOverlap);
    if(row>0) horizontalMark(edge+halfOverlap);
    if(row<rows-1) horizontalMark(edge+artH-halfOverlap);
    context.stroke();
    context.fillStyle='#293c37';
    context.font='8px system-ui';
    context.textAlign='center';
    context.fillText('List '+String(sheetNumber).padStart(2,'0')+' · díl '+(row*columns+column+1)+'/'+(rows*columns)+
      ' · řádek '+(row+1)+'/'+rows+' · sloupec '+(column+1)+'/'+columns,width/2,height-5.5*pixelsPerMm);
    yield {canvas,layout:tileLayout};
  }
}

// Sequential PDF writer: only the current JPEG is passed to the sink.
// A disk-backed sink avoids retaining all page images in JavaScript.
function createPdfWriter(write) {
  const encoder=new TextEncoder(),offsets=[],pageIds=[];
  let position=0,nextId=3;
  async function append(part) {
    const bytes=typeof part==='string'?encoder.encode(part):part;
    await write(bytes);
    position+=bytes.byteLength??bytes.size;
  }
  async function object(id,...content) {
    offsets[id]=position;
    await append(id+' 0 obj\n');
    for(const part of content) await append(part);
    await append('\nendobj\n');
  }
  return {
    async start() {
      await append('%PDF-1.4\n');
      await append(new Uint8Array([37,226,227,207,211,10]));
      await object(1,'<< /Type /Catalog /Pages 2 0 R >>');
    },
    async addPage({jpeg,pixelWidth,pixelHeight,widthMm,heightMm}) {
      const width=widthMm*72/25.4,height=heightMm*72/25.4,id=nextId;
      nextId+=3;pageIds.push(id);
      await object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+
        '] /Resources << /XObject << /Drawing '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
      await object(id+1,'<< /Type /XObject /Subtype /Image /Width '+pixelWidth+' /Height '+pixelHeight+
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size+' >>\nstream\n',jpeg,'\nendstream');
      const content='q\n'+width+' 0 0 '+height+' 0 0 cm\n/Drawing Do\nQ\n';
      await object(id+2,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
    },
    async finish() {
      await object(2,'<< /Type /Pages /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>');
      const startXref=position;
      await append('xref\n0 '+nextId+'\n0000000000 65535 f \n');
      for(let id=1;id<nextId;id++) await append(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
      await append('trailer\n<< /Size '+nextId+' /Root 1 0 R >>\nstartxref\n'+startXref+'\n%%EOF\n');
    }
  };
}
async function createPdfSink() {
  // OPFS is origin-private; no permission dialog or permanent user file.
  let root,handle,stream,name;
  try {
    root=await navigator.storage.getDirectory();
    name='housearchitekt-export-'+crypto.randomUUID()+'.pdf';
    handle=await root.getFileHandle(name,{create:true});
    stream=await handle.createWritable();
    return {
      disk:true,
      write:part=>stream.write(part),
      async finish(filename,validate=()=>{}) {
        await stream.close();stream=null;
        const file=await handle.getFile();
        validate();
        const url=URL.createObjectURL(file);
        const a=document.createElement('a');a.href=url;a.download=filename;a.click();
        // Keep the backing file available while the browser starts downloading.
        setTimeout(()=>{URL.revokeObjectURL(url);root.removeEntry(name).catch(()=>{});},60000);
      },
      async abort() {
        if(stream) await stream.abort().catch(()=>{});
        await root.removeEntry(name).catch(()=>{});
      }
    };
  } catch {
    if(stream) await stream.abort().catch(()=>{});
    if(root && name) await root.removeEntry(name).catch(()=>{});
  }
  const parts=[];
  return {disk:false,async write(part){parts.push(part);},
    async finish(filename,validate=()=>{}){validate();downloadFile(new Blob(parts,{type:'application/pdf'}),filename);parts.length=0;},
    async abort(){parts.length=0;}};
}
function initPrint() {
  const sheet=$('printSheet'),pdfButton=$('exportPdf'),floorsButton=$('exportFloorsPdf'),professionButton=$('exportProfessions');
  const completeButton=$('exportProjectPdf'),sectionButton=$('exportSectionPdf');
  const pdfButtons=[pdfButton,floorsButton,professionButton,completeButton,sectionButton].filter(Boolean);
  function preparePrint() {
    const {appendix,...paper}=makePrintSheet();
    const metadata={name:project.name,date:paperDate()};
    const canvases=[paper,...appendix].map((page,i)=>{
      drawPaperTitle(page,i+1,metadata);
      return page.canvas;
    });
    sheet.replaceChildren(...canvases);
  }
  addEventListener('beforeprint',()=>{
    if (!sheet.firstElementChild) preparePrint();
  });
  addEventListener('afterprint',()=>sheet.replaceChildren());
  $('printView').onclick=()=>{
    setMenu(false);
    try {
      preparePrint();
      window.print();
    } catch {
      sheet.replaceChildren();
      toast('Výkres se nepodařilo připravit pro tisk.');
    }
  };
  async function exportPdf({allFloors,professions,denominator,format,tileFormat,complete,cut,metadata}) {
    setMenu(false);
    for(const button of pdfButtons) button.disabled=true;
    let sink;
    try {
      const extraRows=paperTitleExtraRows(metadata);
      const titleHeight=titleBlockHeight+extraRows.reduce((total,row)=>total+row.height,0);
      const viewName=view==='3d' && $('showAllFloors').checked?'všechna podlaží':getFloor().name;
      const suffix=cut?'řez A–A':complete?'kompletní výkresy':professions?'výkresy profesí':
        allFloors?'všechna podlaží - 2D':viewName+' - '+view.toUpperCase();
      const name=projectFilename(project.name+' - '+suffix+(tileFormat?' - díly '+tileFormat:''))+'.pdf';
      const floors=allFloors?orderedFloors(project.floors):[getFloor()];
      const source=project,revision=meshRevision;
      const renderState=()=>JSON.stringify([drawingLayers,phaseView,view,project.active,$('showAllFloors').checked]);
      const settings=renderState();
      const validate=()=>{if(source!==project || revision!==meshRevision || settings!==renderState()) throw new Error('Výkres byl během exportu změněn.');};
      sink=await createPdfSink();
      const writer=createPdfWriter(part=>sink.write(part));
      await writer.start();
      const maxPdfImageBytes=128*1024*1024;
      let imageBytes=0;
      validate();
      const sheets=complete?completeDrawingSheets(floors):
        floors.flatMap(f=>professions?professions.map(profession=>({f,profession})):[{f}]);
      function* renderSheets() {
        if(cut) {
          const drawing=makeSectionSheet(cut,denominator,format,titleHeight);
          yield drawing;
          if(cut.options.locator) {
            const locatorFloor=sectionLocatorFloor(cut);
            const locator=professionSheet(locatorFloor,'floorPlan',0,drawing.layout.format,{section:cut.section,titleHeight});
            yield {...locator,title:'Poloha řezu A–A · '+locatorFloor.name};
          }
          return;
        }
        for(const {f,profession} of sheets) {
          if(source!==project || revision!==meshRevision || settings!==renderState()) {
            throw new Error('Výkres byl během exportu změněn.');
          }
          yield profession?professionSheet(f,profession,denominator,format,{complete,titleHeight}):
            makePrintSheet(f,!allFloors && view==='3d',denominator,format,true,null,titleHeight);
        }
      }
      let sheetNumber=0;
      for(const {appendix,...paper} of renderSheets()) {
        function* sheetPages() {
          yield paper;
          yield* appendix;
        }
        for(const page of sheetPages()) {
          drawPaperTitle(page,++sheetNumber,metadata,extraRows);
          try {
            for(const {canvas,layout:{widthMm,heightMm}} of printablePages(page,tileFormat,sheetNumber)) {
              try {
                const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96));
                if(!jpeg) throw new Error('Chybí obrázek výkresu.');
                imageBytes+=jpeg.size;
                if(imageBytes>maxPdfImageBytes) throw new Error('Výkres překročil bezpečný limit velikosti exportu (128 MiB). Exportuj jednotlivá podlaží nebo profese samostatně.');
                if(source!==project || revision!==meshRevision || settings!==renderState())
                  throw new Error('Výkres byl během exportu změněn.');
                await writer.addPage({jpeg,pixelWidth:canvas.width,pixelHeight:canvas.height,widthMm,heightMm});
              } finally {
                if(canvas!==page.canvas) canvas.width=canvas.height=0;
              }
            }
          } finally {
            page.canvas.width=page.canvas.height=0;
          }
        }
      }
      await writer.finish();
      if(source!==project || revision!==meshRevision || settings!==renderState()) throw new Error('Výkres byl během exportu změněn.');
      await sink.finish(name,validate);
      sink=null;
    } catch(error) {
      if(sink) await sink.abort();
      toast('PDF se nepodařilo uložit. '+error.message);
    } finally {
      for(const button of pdfButtons) button.disabled=false;
    }
  }
  function exportOptions(allFloors,byProfession=false,complete=false,sectionOnly=false) {
    setMenu(false);
    const scaleField=sectionOnly || byProfession || allFloors || view==='2d'
      ?'<label class="field wide">Měřítko<select name="scale"><option value="0">Přizpůsobit listu</option>'+
        [25,50,75,100,150,200,250,500,1000].map(value=>'<option value="'+value+'">1 : '+value+'</option>').join('')+
        '</select></label>':'';
    const formatField='<label class="field wide">Formát listu<select name="format"><option value="auto">Automaticky podle výkresu</option>'+
      Object.entries(paperSizes).map(([key,[w,h]])=>'<option value="'+key+'">'+key+' ('+w+' × '+h+' mm)</option>').join('')+
      '</select></label>';
    const tileField='<label class="field wide">Rozdělení pro tisk<select name="tileFormat">'+
      '<option value="">Bez rozdělení</option>'+Object.keys(paperSizes).slice(0,-1).map(key=>
        '<option value="'+key+'">Rozdělit na listy '+key+'</option>').join('')+
      '</select></label><p class="form-note" id="tileHelp" hidden>Díly mají překryv 10 mm, rysky a pořadová čísla. Pro slepení je vytiskni ve skutečné velikosti (100 %).</p>';
    const professionFields=byProfession?Object.entries(professionNames).map(([key,label])=>
      '<label class="toolbar-check"><input type="checkbox" name="profession" value="'+key+'" checked> '+label+'</label>').join('')+
      '<label class="toolbar-check"><input type="checkbox" name="allFloors" checked> Všechna podlaží</label>':'';
    const floors=sectionOnly?orderedFloors(project.floors):[];
    const sectionFields=sectionOnly?sectionExportFields(floors):'';
    const titleFields='<div class="field-grid"><label class="field">Místo stavby<input name="site" maxlength="100"></label>'+
      '<label class="field">Zpracoval<input name="author" maxlength="80"></label>'+
      '<label class="field wide">Verze výkresu<input name="drawingVersion" maxlength="40"></label>'+
      '<label class="field wide">Poznámka<textarea name="drawingNote" rows="3" maxlength="240"></textarea></label></div>';
    openDialog(sectionOnly?'Export řezu budovy':complete?'Kompletní výkresy':byProfession?'Výkresy po profesích':'Export výkresu do PDF',
      formatField+tileField+scaleField+titleFields+professionFields+sectionFields+
      (scaleField?'<p class="form-note">Pro dodržení zvoleného měřítka tiskni ve skutečné velikosti.</p>':''),
      'Stáhnout PDF',data=>{
        const professions=byProfession?data.getAll('profession'):null;
        if(professions?.length===0) return 'Vyber alespoň jednu profesi.';
        const cut=sectionOnly?readSectionExport(data,floors):null;
        if(sectionOnly && !cut) return 'Spodní podlaží musí být na stejné nebo nižší úrovni než horní.';
        const metadata={name:project.name,site:data.get('site').trim(),author:data.get('author').trim(),date:paperDate(),
          version:data.get('drawingVersion').trim(),note:data.get('drawingNote').trim()};
        exportPdf({allFloors:byProfession?data.has('allFloors'):allFloors,professions,denominator:Number(data.get('scale')),
          format:data.get('format'),tileFormat:data.get('tileFormat'),complete,cut,metadata});
      });
    const form=$('dialogForm'),format=form.elements.namedItem('format'),tiles=form.elements.namedItem('tileFormat');
    function updateTileFormats() {
      const largest=format.value==='auto'?paperSizes.A3[0]:paperSizes[format.value][0];
      for(const option of tiles.options) option.disabled=!!option.value && paperSizes[option.value][0]>=largest;
      if(tiles.selectedOptions[0].disabled) tiles.value='';
      tiles.disabled=largest===paperSizes.A4[0];
      $('tileHelp').hidden=!tiles.value;
    }
    format.onchange=tiles.onchange=updateTileFormats;
    updateTileFormats();
    if(sectionOnly) initSectionPreview(floors);
  }
  pdfButton.onclick=()=>exportOptions(false);
  floorsButton.onclick=()=>exportOptions(true);
  professionButton.onclick=()=>exportOptions(false,true);
  completeButton.onclick=()=>exportOptions(true,false,true);
  if(sectionButton) sectionButton.onclick=()=>exportOptions(false,false,false,true);
}
