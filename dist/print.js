'use strict';

const paperSizes={A4:[297,210],A3:[420,297],A2:[594,420],A1:[841,594],A0:[1189,841]};
const pixelsPerMm=96/25.4;
const margin=42;
let planAnnotations=null;
let completeDrawingPrint=false;
function paperLayout(format,entries,isModel) {
  const [widthMm,heightMm]=paperSizes[format];
  const width=widthMm*pixelsPerMm,height=heightMm*pixelsPerMm;
  const artW=width-2*margin,artTop=margin+59;
  const legendInset=isModel?0:150;
  const columns=Math.max(1,Math.floor((artW-legendInset)/230));
  const legendHeight=Math.max(isModel?0:30,entries.length?Math.ceil(entries.length/columns)*44+5:0);
  const density=Math.min(3,6500/Math.max(width,height),Math.sqrt(18_000_000/(width*height)));
  return {format,widthMm,heightMm,width,height,artW,artTop,artH:height-artTop-margin-legendHeight,legendInset,columns,density,legendHeight};
}
function planFits(bounds,layout,denominator) {
  const scale=pixelsPerMm*1000/denominator;
  return (bounds.maxX-bounds.minX)*scale<=layout.artW-132 &&
    (bounds.maxY-bounds.minY)*scale<=layout.artH-120;
}
function selectPaper(format,bounds,legend,isModel,denominator,labelCount) {
  if(format!=='auto') return paperLayout(format,legend,isModel);
  const formats=Object.keys(paperSizes).slice(isModel?1:labelCount>25?2:1);
  return formats.map(key=>paperLayout(key,legend,isModel))
    .find(layout=>!bounds || planFits(bounds,layout,denominator||50))??paperLayout('A0',legend,isModel);
}
let printingModelCanvas, printingGl, printingProgram;
const professionNames={building:'Stavba',electricity:'Elektroinstalace',water:'Voda',drain:'Kanalizace',gas:'Plyn',heating:'Vytápění'};
const completeDrawingNames={floorPlan:'Půdorys',structure:'Trámy a překlady',networks:'Sítě'};
function professionSheet(f,profession,denominator,format,section=null) {
  printProfession=profession;
  completeDrawingPrint=!!section;
  try {return makePrintSheet(f,false,denominator,format,true,section);}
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
  context.fillText(metersPerBar.toLocaleString('cs-CZ')+' m',x+size,y+15);
  context.textAlign='left';
}
function splitPaperText(context,text,maxWidth) {
  const lines=[];
  let line='';
  for(const word of text.split(/\s+/)) {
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
function drawPaperLegend(context,entries,left,y,width,columns) {
  const columnWidth=width/columns;
  context.font='12px system-ui';
  context.textBaseline='middle';
  entries.forEach((entry,i)=>{
    const x=left+(i%columns)*columnWidth, lineY=y+Math.floor(i/columns)*44;
    context.save();
    context.translate(x+15,lineY-1);
    drawInstallationGlyph(context,entry);
    context.restore();
    context.fillStyle='#334e46';
    splitPaperText(context,entry.label,columnWidth-42).forEach((label,j)=>context.fillText(label,x+35,lineY+j*13));
  });
}
function queuePlanLabel(text,anchor,color,kind='network',route=null) {
  if(!planAnnotations) return false;
  planAnnotations.labels.push({text,anchor,color,kind,...route});
  return true;
}
function drawPlanLabels(context,w,h,{labels,occupied,routeBoxes}) {
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w+3,b.x+b.w+3)-Math.max(a.x,b.x))*
    Math.max(0,Math.min(a.y+a.h+3,b.y+b.h+3)-Math.max(a.y,b.y));
  context.save();
  context.textAlign='left';
  context.textBaseline='middle';
  const priority=label=>label.position?0:label.kind==='route'?1:2;
  for(const {text,anchor,color,kind,id,position,active} of labels.sort((a,b)=>priority(a)-priority(b))) {
    if(routeBoxes && !position && (anchor.x<-24 || anchor.y<-24 || anchor.x>w+24 || anchor.y>h+24)) continue;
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
    if(id) routeBoxes?.push({...box,id});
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
function paperRouteRows(context,references,width) {
  const columns=Math.max(1,Math.floor(width/340)), columnWidth=width/columns;
  const rows=[];
  context.font='13px system-ui';
  for(const reference of references.values()) {
    const lines=splitPaperText(context,reference.label,columnWidth-86);
    const index=rows.length && rows.at(-1).items.length<columns?rows.length-1:rows.length;
    const row=rows[index]??={height:0,items:[]};
    row.items.push({...reference,lines,x:row.items.length*columnWidth});
    row.height=Math.max(row.height,lines.length*16+8);
  }
  return rows;
}
function drawPaperRouteRows(context,rows,y) {
  context.textBaseline='middle';
  context.fillStyle='#172f2c';
  context.font='700 15px system-ui';
  context.fillText('Legenda tras',margin,y+7);
  y+=22;
  for(const {items,height} of rows) {
    for(const {code,lines,x,color,dash} of items) {
      const left=margin+x;
      context.fillStyle=color;
      context.font='700 13px system-ui';
      context.fillText(code,left,y+7);
      context.strokeStyle=color;
      context.lineWidth=2;
      context.setLineDash(dash);
      context.beginPath();
      context.moveTo(left+43,y+7);
      context.lineTo(left+66,y+7);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle='#172f2c';
      context.font='13px system-ui';
      lines.forEach((text,i)=>context.fillText(text,left+75,y+7+i*16));
    }
    y+=height;
  }
  context.textBaseline='alphabetic';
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
function drawPaperHeading(context,width,subtitle) {
  context.fillStyle='#172f2c';
  context.font='700 27px system-ui';
  context.fillText(project.name,margin,margin+20,width-2*margin);
  context.fillStyle='#526c66';
  context.font='14px system-ui';
  context.fillText(subtitle,margin,margin+44,width-2*margin);
}
function* paperRouteAppendix(rows,layout,subtitle) {
  let page=[],height=0;
  const limit=layout.height-layout.artTop-margin-22;
  const render=items=>{
    const {canvas,context}=createPaperCanvas(layout);
    drawPaperHeading(context,layout.width,subtitle);
    drawPaperRouteRows(context,items,layout.artTop);
    return canvas;
  };
  for(const row of rows) {
    if(page.length && height+row.height>limit) {
      yield render(page);
      page=[];
      height=0;
    }
    page.push(row);
    height+=row.height;
  }
  if(page.length) yield render(page);
}
function makePrintSheet(f=getFloor(),isModel=view==='3d',denominator=0,format='A4',compactRoutes=false,section=null) {
  const modelScene=isModel?visibleModel():null;
  const floorLabel=isModel && $('showAllFloors').checked?'Všechna podlaží':f.name+' · '+elevation(f.z);
  const viewLabel=printProfession!==null?(completeDrawingNames[printProfession]??professionNames[printProfession]):isModel?'3D model':'2D půdorys';
  const installations=(isModel?modelScene.installations:installationOn(f)).filter(e=>networkVisible(e.system) && phaseVisible(e));
  const present=new Set(installations.map(e=>e.system+'.'+e.type));
  const legend=installationLegendEntries().filter(e=>present.has(e.system+'.'+e.type));
  const bounds=isModel?null:bounds2(f,{doorSwing:true});
  const layout=selectPaper(format,bounds,legend,isModel,denominator,networkLabelsVisible()?installations.length:0);
  const {width,density,artW,artTop,legendInset,columns,legendHeight}=layout;
  const {canvas,context}=createPaperCanvas(layout);
  const routeReferences=compactRoutes && !isModel && networkLabelsVisible()?routeReferencesOn(f):new Map();
  if(section && routeReferences.size) addPaperRouteConnections(f,routeReferences);
  const routeRows=paperRouteRows(context,routeReferences,artW);
  const routesHeight=routeRows.length?routeRows.reduce((total,row)=>total+row.height,24):0;
  const canFitRoutes=routesHeight<=layout.artH*.24 &&
    (!denominator || planFits(bounds,{...layout,artH:layout.artH-routesHeight},denominator));
  const artH=layout.artH-(canFitRoutes?routesHeight:0);
  if(bounds && denominator && !planFits(bounds,layout,denominator)) {
    throw new Error('Výkres „'+f.name+' · '+viewLabel+'“ se v měřítku 1 : '+denominator+' na list '+layout.format+' nevejde.');
  }
  const annotationLabel=modelScene?.annotations.length?' · Kóty promítnuté na úroveň podlaží':'';
  const viewSubtitle=viewLabel+' · '+floorLabel;
  const appendixNote=canFitRoutes?'':' · Legenda tras na následujícím listu';
  drawPaperHeading(context,width,viewSubtitle+annotationLabel+(denominator?' · 1 : '+denominator:'')+' · '+layout.format+appendixNote);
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
  drawPaperLegend(context,legend,margin+legendInset,artTop+artH+16,artW-legendInset,columns);
  if(canFitRoutes && routeRows.length) drawPaperRouteRows(context,routeRows,artTop+artH+legendHeight);
  const appendix=paperRouteAppendix(canFitRoutes?[]:routeRows,layout,viewSubtitle+' · '+layout.format);
  return {canvas,appendix,widthMm:layout.widthMm,heightMm:layout.heightMm};
}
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
function pdfFromJpegs(pages) {
  const encoder=new TextEncoder(), parts=[], offsets=[];
  let position=0;
  function append(part) {
    const bytes=typeof part==='string'?encoder.encode(part):part;
    parts.push(bytes);
    position+=bytes.byteLength??bytes.size;
  }
  function object(...content) {
    offsets.push(position);
    append(offsets.length+' 0 obj\n');
    content.forEach(append);
    append('\nendobj\n');
  }

  append('%PDF-1.4\n');
  append(new Uint8Array([37,226,227,207,211,10]));
  object('<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds=pages.map((_,i)=>3+3*i);
  object('<< /Type /Pages /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] /Count '+pages.length+' >>');
  for(const [i,{jpeg,pixelWidth,pixelHeight,widthMm,heightMm}] of pages.entries()) {
    const width=widthMm*72/25.4,height=heightMm*72/25.4;
    const id=pageIds[i];
    object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+
      '] /Resources << /XObject << /Drawing '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
    object('<< /Type /XObject /Subtype /Image /Width '+pixelWidth+' /Height '+pixelHeight+
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.size+' >>\nstream\n',
    jpeg,'\nendstream');
    const content='q\n'+width+' 0 0 '+height+' 0 0 cm\n/Drawing Do\nQ\n';
    object('<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
  }

  const startXref=position;
  append('xref\n0 '+(offsets.length+1)+'\n0000000000 65535 f \n');
  for (const offset of offsets) append(String(offset).padStart(10,'0')+' 00000 n \n');
  append('trailer\n<< /Size '+(offsets.length+1)+' /Root 1 0 R >>\nstartxref\n'+startXref+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
function initPrint() {
  const sheet=$('printSheet'),pdfButton=$('exportPdf'),floorsButton=$('exportFloorsPdf'),professionButton=$('exportProfessions');
  const completeButton=$('exportProjectPdf');
  function preparePrint() {sheet.replaceChildren(makePrintSheet().canvas);}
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
  async function exportPdf(allFloors,professions,denominator,format,section=null) {
    setMenu(false);
    pdfButton.disabled=floorsButton.disabled=professionButton.disabled=completeButton.disabled=true;
    try {
      const viewName=view==='3d' && $('showAllFloors').checked?'všechna podlaží':getFloor().name;
      const suffix=section?'kompletní výkresy a řez':professions?'výkresy profesí':allFloors?'všechna podlaží - 2D':viewName+' - '+view.toUpperCase();
      const name=projectFilename(project.name+' - '+suffix)+'.pdf';
      const floors=allFloors?orderedFloors(project.floors):[getFloor()];
      const pages=[],source=project,revision=meshRevision;
      const renderState=()=>JSON.stringify([drawingLayers,phaseView,view]);
      const settings=renderState();
      const sheets=section?[...completeDrawingSheets(floors),{f:null}]:
        floors.flatMap(f=>professions?professions.map(profession=>({f,profession})):[{f}]);
      for(const {f,profession} of sheets) {
        if(source!==project || revision!==meshRevision || settings!==renderState()) {
          throw new Error('Výkres byl během exportu změněn.');
        }
        const {canvas,appendix,widthMm,heightMm}=!f?makeSectionSheet(section,denominator,format):
          profession?professionSheet(f,profession,denominator,format,section):
            makePrintSheet(f,!allFloors && view==='3d',denominator,format,true);
        function* sheetPages() {
          yield canvas;
          yield* appendix;
        }
        for(const page of sheetPages()) {
          const jpeg=await new Promise(resolve=>page.toBlob(resolve,'image/jpeg',.96));
          if(!jpeg) throw new Error('Chybí obrázek výkresu.');
          pages.push({jpeg,pixelWidth:page.width,pixelHeight:page.height,widthMm,heightMm});
          page.width=page.height=0;
        }
      }
      downloadFile(pdfFromJpegs(pages),name);
    } catch(error) {
      toast('PDF se nepodařilo uložit. '+error.message);
    } finally {
      pdfButton.disabled=floorsButton.disabled=professionButton.disabled=completeButton.disabled=false;
    }
  }
  function exportOptions(allFloors,byProfession=false,complete=false) {
    setMenu(false);
    const scaleField=byProfession || allFloors || view==='2d'
      ?'<label class="field wide">Měřítko<select name="scale"><option value="0">Přizpůsobit listu</option>'+
        [25,50,75,100,150,200,250,500,1000].map(value=>'<option value="'+value+'">1 : '+value+'</option>').join('')+
        '</select></label>':'';
    const formatField='<label class="field wide">Formát listu<select name="format"><option value="auto">Automaticky podle výkresu</option>'+
      Object.entries(paperSizes).map(([key,[w,h]])=>'<option value="'+key+'">'+key+' ('+w+' × '+h+' mm)</option>').join('')+
      '</select></label>';
    const professionFields=byProfession?Object.entries(professionNames).map(([key,label])=>
      '<label class="toolbar-check"><input type="checkbox" name="profession" value="'+key+'" checked> '+label+'</label>').join('')+
      '<label class="toolbar-check"><input type="checkbox" name="allFloors" checked> Všechna podlaží</label>':'';
    const sectionFields=complete?'<div class="field-grid"><label class="field">Směr řezu A–A<select name="sectionAxis">'+
      '<option value="auto">Příčně přes kratší rozměr</option><option value="x">Podél osy X</option>'+
      '<option value="y">Podél osy Y</option></select></label>'+
      '<label class="field">Poloha řezu (%)<input type="number" name="sectionOffset" min="1" max="99" placeholder="Automaticky"></label></div>'+
      '<p class="form-note">Prázdná poloha zvolí střed společné části podlaží, pokud se překrývají. Ruční poloha se měří od nejnižší souřadnice v půdorysu. Výkresy respektují fázi rekonstrukce.</p>':'';
    openDialog(complete?'Kompletní výkresy a řez':byProfession?'Výkresy po profesích':'Export výkresu do PDF',
      formatField+scaleField+professionFields+sectionFields+
      (scaleField?'<p class="form-note">Pro dodržení zvoleného měřítka tiskni ve skutečné velikosti.</p>':''),
      'Stáhnout PDF',data=>{
        const professions=byProfession?data.getAll('profession'):null;
        if(professions?.length===0) return 'Vyber alespoň jednu profesi.';
        const offset=data.get('sectionOffset');
        const section=complete?paperSectionLine(data.get('sectionAxis'),offset?Number(offset):null):null;
        exportPdf(byProfession?data.has('allFloors'):allFloors,professions,Number(data.get('scale')),data.get('format'),section);
      });
  }
  pdfButton.onclick=()=>exportOptions(false);
  floorsButton.onclick=()=>exportOptions(true);
  professionButton.onclick=()=>exportOptions(false,true);
  completeButton.onclick=()=>exportOptions(true,false,true);
}
