'use strict';

const paperSizes={A4:[297,210],A3:[420,297],A2:[594,420],A1:[841,594],A0:[1189,841]};
const pixelsPerMm=96/25.4;
const margin=42;
let paperAnnotations=null;
function paperLayout(format,entries,isModel) {
  const [widthMm,heightMm]=paperSizes[format];
  const width=widthMm*pixelsPerMm,height=heightMm*pixelsPerMm;
  const artW=width-2*margin,artTop=margin+59;
  const legendInset=isModel?0:150;
  const columns=Math.max(1,Math.floor((artW-legendInset)/230));
  const legendHeight=Math.max(isModel?0:30,entries.length?Math.ceil(entries.length/columns)*44+5:0);
  const density=Math.min(3,6500/Math.max(width,height),Math.sqrt(18_000_000/(width*height)));
  return {format,widthMm,heightMm,width,height,artW,artTop,artH:height-artTop-margin-legendHeight,legendInset,columns,density};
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
const professionNames={building:'Stavba',electricity:'Elektroinstalace',water:'Voda',drain:'Kanalizace',heating:'Vytápění'};
function professionSheet(f,profession,denominator,format) {
  printProfession=profession;
  try {return makePrintSheet(f,false,denominator,format);}
  finally {printProfession=null;}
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
function queuePaperLabel(text,anchor,color,kind='network') {
  if(!paperAnnotations) return false;
  paperAnnotations.labels.push({text,anchor,color,kind});
  return true;
}
function drawPaperLabels(context,w,h,{labels,occupied}) {
  const overlap=(a,b)=>Math.max(0,Math.min(a.x+a.w+3,b.x+b.w+3)-Math.max(a.x,b.x))*
    Math.max(0,Math.min(a.y+a.h+3,b.y+b.h+3)-Math.max(a.y,b.y));
  context.save();
  context.textAlign='left';
  context.textBaseline='middle';
  for(const {text,anchor,color,kind} of labels) {
    const font=kind==='room'?'600 15px system-ui':'600 13px system-ui';
    context.font=font;
    const lines=splitPaperText(context,text,Math.min(w*.30,285));
    if(!lines.length) continue;
    const bw=Math.max(...lines.map(line=>context.measureText(line).width))+14,bh=lines.length*16+10;
    const candidate=(x,y)=>({x:clamp(x,4,w-bw-4),y:clamp(y,4,h-bh-4),w:bw,h:bh});
    const scored=box=>occupied.reduce((sum,other)=>sum+overlap(box,other),0);
    let box=kind==='room'?candidate(anchor.x-bw/2,anchor.y-bh/2):candidate(anchor.x+14,anchor.y-bh-8);
    let best=scored(box);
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
    context.fillStyle=color;
    lines.forEach((label,i)=>context.fillText(label,box.x+7,box.y+13+i*16));
  }
  context.restore();
}
function makePrintSheet(f=getFloor(),isModel=view==='3d',denominator=0,format='A4') {
  const modelScene=isModel?visibleModel():null;
  const floorLabel=isModel && $('showAllFloors').checked?'Všechna podlaží':f.name+' · '+elevation(f.z);
  const viewLabel=printProfession!==null?professionNames[printProfession]:isModel?'3D model':'2D půdorys';
  const installations=(isModel?modelScene.installations:installationOn(f)).filter(e=>networkVisible(e.system) && phaseVisible(e));
  const present=new Set(installations.map(e=>e.system+'.'+e.type));
  const legend=installationLegendEntries().filter(e=>present.has(e.system+'.'+e.type));
  const bounds=isModel?null:bounds2(f,{doorSwing:true});
  const layout=selectPaper(format,bounds,legend,isModel,denominator,networkLabelsVisible()?installations.length:0);
  const {width,height,density,artW,artTop,artH,legendInset,columns}=layout;
  if(bounds && denominator && !planFits(bounds,layout,denominator)) {
    throw new Error('Výkres „'+f.name+' · '+viewLabel+'“ se v měřítku 1 : '+denominator+' na list '+layout.format+' nevejde.');
  }
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*density);
  canvas.height=Math.round(height*density);
  const context=canvas.getContext('2d',{alpha:false});
  context.scale(canvas.width/width,canvas.height/height);
  context.fillStyle='#fff';
  context.fillRect(0,0,width,height);
  context.fillStyle='#172f2c';
  context.font='700 27px system-ui';
  context.fillText(project.name,margin,margin+20,width-2*margin);
  context.fillStyle='#526c66';
  context.font='14px system-ui';
  const annotationLabel=modelScene?.annotations.length?' · Kóty promítnuté na úroveň podlaží':'';
  context.fillText(viewLabel+' · '+floorLabel+annotationLabel+(denominator?' · 1 : '+denominator:'')+' · '+layout.format,margin,margin+44,width-2*margin);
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
    paperAnnotations={labels:[],occupied:[]};
    try {
      drawPlanArtwork(artW,artH,tx,f);
      drawPaperLabels(context,artW,artH,paperAnnotations);
    } finally {
      ctx=screenContext;
      paperAnnotations=null;
    }
  }
  context.restore();
  context.strokeStyle='#cddbd5';
  context.strokeRect(margin,artTop,artW,artH);
  if(!isModel) drawPaperScale(context,margin,artTop+artH+14,scale);
  drawPaperLegend(context,legend,margin+legendInset,artTop+artH+16,artW-legendInset,columns);
  return {canvas,widthMm:layout.widthMm,heightMm:layout.heightMm};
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
  async function exportPdf(allFloors,professions,denominator,format) {
    setMenu(false);
    pdfButton.disabled=floorsButton.disabled=professionButton.disabled=true;
    try {
      const viewName=view==='3d' && $('showAllFloors').checked?'všechna podlaží':getFloor().name;
      const suffix=professions?'výkresy profesí':allFloors?'všechna podlaží - 2D':viewName+' - '+view.toUpperCase();
      const name=projectFilename(project.name+' - '+suffix)+'.pdf';
      const floors=allFloors?orderedFloors(project.floors):[getFloor()];
      const pages=[],source=project,revision=meshRevision;
      const renderState=()=>JSON.stringify([drawingLayers,phaseView,view]);
      const settings=renderState();
      const sheets=floors.flatMap(f=>professions?professions.map(profession=>({f,profession})):[{f}]);
      for(const {f,profession} of sheets) {
        if(source!==project || revision!==meshRevision || settings!==renderState()) {
          throw new Error('Výkres byl během exportu změněn.');
        }
        const {canvas,widthMm,heightMm}=profession?professionSheet(f,profession,denominator,format):
          makePrintSheet(f,!allFloors && view==='3d',denominator,format);
        const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96));
        if(!jpeg) throw new Error('Chybí obrázek výkresu.');
        pages.push({jpeg,pixelWidth:canvas.width,pixelHeight:canvas.height,widthMm,heightMm});
        canvas.width=canvas.height=0;
      }
      downloadFile(pdfFromJpegs(pages),name);
    } catch(error) {
      toast('PDF se nepodařilo uložit. '+error.message);
    } finally {
      pdfButton.disabled=floorsButton.disabled=professionButton.disabled=false;
    }
  }
  function exportOptions(allFloors,byProfession=false) {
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
    openDialog(byProfession?'Výkresy po profesích':'Export výkresu do PDF',formatField+scaleField+professionFields+
      (scaleField?'<p class="form-note">Pro dodržení zvoleného měřítka tiskni ve skutečné velikosti.</p>':''),
      'Stáhnout PDF',data=>{
        const professions=byProfession?data.getAll('profession'):null;
        if(professions?.length===0) return 'Vyber alespoň jednu profesi.';
        exportPdf(byProfession?data.has('allFloors'):allFloors,professions,Number(data.get('scale')),data.get('format'));
      });
  }
  pdfButton.onclick=()=>exportOptions(false);
  floorsButton.onclick=()=>exportOptions(true);
  professionButton.onclick=()=>exportOptions(false,true);
}
