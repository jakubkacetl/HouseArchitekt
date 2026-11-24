'use strict';

const paper={width:1122,height:793,density:3,margin:42};
const a4={width:297*72/25.4,height:210*72/25.4};
let printingModelCanvas, printingGl, printingProgram;
const professionNames={building:'Stavba',electricity:'Elektroinstalace',water:'Voda',drain:'Kanalizace',heating:'Vytápění'};
function professionSheet(f,profession,denominator) {
  printProfession=profession;
  try {return makePrintSheet(f,false,denominator);}
  finally {printProfession=null;}
}

function drawPaperModel(context,w,h,{faces,networkFaces,bounds,annotations}) {
  const lines=gridLines(bounds),tx=projection(w,h,bounds,1.16);
  if(!printingModelCanvas) {
    printingModelCanvas=document.createElement('canvas');
    printingGl=printingModelCanvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
    printingModelCanvas.addEventListener('webglcontextrestored',()=>{printingProgram=null;});
  }
  if(printingGl && !printingGl.isContextLost()) {
    printingProgram=drawGl(printingGl,w,h,faces,lines,tx,printingProgram,paper.density,networkFaces);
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
function drawPaperLegend(context,entries,left,y,width) {
  const columnWidth=width/4;
  context.font='12px system-ui';
  context.textBaseline='middle';
  entries.forEach((entry,i)=>{
    const x=left+(i%4)*columnWidth, lineY=y+Math.floor(i/4)*27;
    context.save();
    context.translate(x+15,lineY-1);
    drawInstallationGlyph(context,entry);
    context.restore();
    context.fillStyle='#334e46';
    context.fillText(entry.label,x+35,lineY,columnWidth-40);
  });
}
function makePrintSheet(f=getFloor(),isModel=view==='3d',denominator=0) {
  const canvas=document.createElement('canvas');
  const {width,height,density,margin}=paper;
  canvas.width=width*density;
  canvas.height=height*density;
  const context=canvas.getContext('2d',{alpha:false});
  context.scale(density,density);
  context.fillStyle='#fff';
  context.fillRect(0,0,width,height);
  const floorLabel=isModel && $('showAllFloors').checked?'Všechna podlaží':f.name+' · '+elevation(f.z);
  const viewLabel=printProfession!==null?professionNames[printProfession]:isModel?'3D model':'2D půdorys';
  context.fillStyle='#172f2c';
  context.font='700 27px system-ui';
  context.fillText(project.name,margin,margin+20,width-2*margin);
  context.fillStyle='#526c66';
  context.font='14px system-ui';
  const scene=isModel?visibleModel():null;
  const annotationLabel=scene?.annotations.length?' · Kóty promítnuté na úroveň podlaží':'';
  context.fillText(viewLabel+' · '+floorLabel+annotationLabel+(denominator?' · 1 : '+denominator:''),margin,margin+44,width-2*margin);

  const installations=isModel?scene.installations:installationOn(f);
  const present=new Set(installations.map(e=>e.system+'.'+e.type));
  const legend=installationLegendEntries().filter(e=>networkVisible(e.system) && present.has(e.system+'.'+e.type));
  const legendHeight=Math.max(isModel?0:30,legend.length?Math.ceil(legend.length/4)*27+5:0);
  const artTop=margin+59, artW=width-2*margin, artH=height-artTop-margin-legendHeight;
  context.save();
  context.translate(margin,artTop);
  context.beginPath();
  context.rect(0,0,artW,artH);
  context.clip();
  let scale;
  if (isModel) drawPaperModel(context,artW,artH,scene);
  else {
    const bounds=bounds2(f,{doorSwing:true}),fixedScale=denominator?width/297*1000/denominator:null;
    if(fixedScale && ((bounds.maxX-bounds.minX)*fixedScale>artW-48 || (bounds.maxY-bounds.minY)*fixedScale>artH-48)) {
      throw new Error('Výkres „'+f.name+' · '+viewLabel+'“ se v měřítku 1 : '+denominator+' na papír nevejde.');
    }
    const tx=fittedPlanTransform(artW,artH,bounds,{maxScale:Infinity,fixedScale});
    scale=tx.s;
    const screenContext=ctx;
    ctx=context;
    try {
      drawPlanArtwork(artW,artH,tx,f);
    } finally {
      ctx=screenContext;
    }
  }
  context.restore();
  context.strokeStyle='#cddbd5';
  context.strokeRect(margin,artTop,artW,artH);
  if (!isModel) {
    drawPaperScale(context,margin,artTop+artH+14,scale);
  }
  const legendInset=isModel?0:150;
  drawPaperLegend(context,legend,margin+legendInset,artTop+artH+16,artW-legendInset);
  return canvas;
}
function pdfFromJpegs(pages) {
  const {width,height}=a4;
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
  for(const [i,{jpeg,pixelWidth,pixelHeight}] of pages.entries()) {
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
  function preparePrint() {sheet.replaceChildren(makePrintSheet());}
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
  async function exportPdf(allFloors,professions=null,denominator=0) {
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
        const canvas=profession?professionSheet(f,profession,denominator):makePrintSheet(f,!allFloors && view==='3d');
        const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.96));
        if(!jpeg) throw new Error('Chybí obrázek výkresu.');
        pages.push({jpeg,pixelWidth:canvas.width,pixelHeight:canvas.height});
        canvas.width=canvas.height=0;
      }
      downloadFile(pdfFromJpegs(pages),name);
    } catch(error) {
      toast(professions?'PDF po profesích se nepodařilo uložit. '+error.message:'Výkres se nepodařilo uložit jako PDF.');
    } finally {
      pdfButton.disabled=floorsButton.disabled=professionButton.disabled=false;
    }
  }
  pdfButton.onclick=()=>exportPdf(false);
  floorsButton.onclick=()=>exportPdf(true);
  professionButton.onclick=()=>{
    setMenu(false);
    openDialog('Výkresy po profesích',Object.entries(professionNames).map(([key,label])=>
      '<label class="toolbar-check"><input type="checkbox" name="profession" value="'+key+'" checked> '+label+'</label>').join('')+
      '<label class="field wide">Měřítko<select name="scale"><option value="0">Přizpůsobit listu</option>'+
      [25,50,75,100,150,200,250,500,1000].map(value=>'<option value="'+value+'">1 : '+value+'</option>').join('')+
      '</select></label><p class="form-note">Jeden list pro každé vybrané podlaží a profesi. Pro dodržení měřítka tiskni ve skutečné velikosti.</p>'+
      '<label class="toolbar-check"><input type="checkbox" name="allFloors" checked> Všechna podlaží</label>',
      'Stáhnout PDF',data=>{
        const professions=data.getAll('profession');
        if(!professions.length) return 'Vyber alespoň jednu profesi.';
        exportPdf(data.has('allFloors'),professions,Number(data.get('scale')));
      });
  };
}
