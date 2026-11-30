'use strict';

const beamLimit=300,lintelLimit=12;
const lintelCouplingGroups=Array.from({length:lintelLimit/2},(_,i)=>i+1);
const lintelPositionTolerance=.00001;
const preferredLintelGap=.01;
const beamsOn=f=>f.beams??[];
const lintelsOn=o=>o.lintels??[];
const lintelMaterials={steel:'Ocelový I nosník',concrete:'Betonový překlad'};
const structuresVisible=()=>printProfession===null?$('showStructure').checked:['building','structure'].includes(printProfession);

function validBeam(e) {
  return e && validPhase(e) && finite(e.width,.01,5) && finite(e.height,.01,5) && finite(e.level,-10,10) &&
    (e.verticalReference===undefined || e.verticalReference==='ceiling' || e.verticalReference==='upperFloor') &&
    (e.roomAnchor==null?validPoint(e.a) && validPoint(e.b) && distance(e.a,e.b)>=.09999:
      validPoint(e.roomAnchor) && finite(e.angle,0,180) && finite(e.spacing,e.width,20));
}
function validLintel(e) {
  return e && validPhase(e) && Object.hasOwn(lintelMaterials,e.material) &&
    finite(e.width,.01,5) && finite(e.height,.01,5) &&
    finite(e.bearingStart,0,10) && finite(e.bearingEnd,0,10) && finite(e.transverse,-5,5) &&
    (e.material==='concrete' || typeof e.profile==='string' && !!e.profile.trim() && e.profile.length<=40) &&
    (e.coupling===undefined || e.coupling===0 || lintelCouplingGroups.includes(e.coupling));
}
function lintelCouplingProblem(groups) {
  for(const group of lintelCouplingGroups) {
    if(groups.filter(value=>value===group).length===1) return 'Skupina S'+group+' musí mít alespoň dva překlady.';
  }
  return '';
}
function lintelCouplingLabel(e) {
  if(e.coupling===0) return 'Nespřažený';
  return e.coupling?'Spřažený · S'+e.coupling:'Spřažení nezaznamenáno';
}
function lintelSpan(o,e) {
  return [o.offset-o.width/2-e.bearingStart,o.offset+o.width/2+e.bearingEnd];
}
function lintelGeometryProblem(o,e,w,f) {
  const [start,end]=lintelSpan(o,e),eps=lintelPositionTolerance;
  if(start<-eps || end>distance(w.a,w.b)+eps) return 'Překlad přesahuje konec zdi.';
  if(Math.abs(e.transverse)+e.width/2>w.thickness/2+eps) return 'Překlad přesahuje líc zdi. Uprav šířku nebo příčné odsazení.';
  if(o.sill+o.height+e.height>wallHeight(w,f)+eps) return 'Překlad přesahuje horní hranu zdi.';
  return '';
}
function lintelsShareWallSpace(a,b) {
  const first=phaseOf(a),second=phaseOf(b);
  return first===second || first==='existing' || second==='existing';
}
function lintelsOverlap(a,b) {
  return lintelsShareWallSpace(a,b) &&
    Math.abs(a.transverse-b.transverse)<(a.width+b.width)/2-lintelPositionTolerance;
}
function lintelSidePosition(source,entries,thickness) {
  const half=source.width/2,limit=thickness/2;
  const neighbors=entries.filter(e=>lintelsShareWallSpace(source,e));
  for(const gap of [preferredLintelGap,0]) {
    const candidates=neighbors.flatMap(e=>[-1,1].map(sign=>e.transverse+sign*(e.width/2+half+gap)));
    const fits=transverse=>Math.abs(transverse)+half<=limit+lintelPositionTolerance &&
      neighbors.every(e=>Math.abs(e.transverse-transverse)>=(e.width/2+half+gap)-lintelPositionTolerance);
    const found=candidates.filter(fits).sort((a,b)=>Math.abs(a-source.transverse)-Math.abs(b-source.transverse))[0];
    if(found!==undefined) return found;
  }
  return null;
}
function packedLintelPositions(entries,thickness) {
  const width=entries.reduce((sum,e)=>sum+e.width,0);
  if(width>thickness+lintelPositionTolerance) return null;
  const gap=entries.length<2?0:Math.min(preferredLintelGap,Math.max(0,thickness-width)/(entries.length-1));
  let edge=-(width+gap*(entries.length-1))/2;
  const positions=[];
  for(const {entry,i} of entries.map((entry,i)=>({entry,i})).sort((a,b)=>a.entry.transverse-b.entry.transverse)) {
    positions[i]=edge+entry.width/2;
    edge+=entry.width+gap;
  }
  return positions;
}
function duplicateLintel(o,w,f,source) {
  const entries=lintelsOn(o);
  if(entries.length>=lintelLimit) {toast('Otvor už má 12 překladů.');return;}
  const {id,coupling,...copy}=source;
  const transverse=lintelSidePosition(source,entries,w.thickness);
  const positions=transverse===null?packedLintelPositions([...entries,copy],w.thickness):null;
  if(transverse===null && !positions) {toast('V tloušťce zdi není místo pro kopii tohoto překladu.');return;}
  copy.transverse=transverse??positions.at(-1);
  const error=lintelGeometryProblem(o,copy,w,f);
  if(error) {toast(error);return;}
  commit(()=>{
    if(positions) entries.forEach((e,i)=>{e.transverse=positions[i];});
    entries.push({...copy,id:uid()});
  });
  if(positions) toast('Kopie je vložená. Překlady byly rozloženy vedle sebe v tloušťce zdi.');
}
function lintelCrossSection(entries,w,selected=-1) {
  const half=w.thickness/2;
  const scale=240/w.thickness;
  const x=value=>120+Math.round(value*scale*100)/100;
  const memberShapes=entries.map((e,i)=>{
    const start=Math.max(-half,e.transverse-e.width/2),end=Math.min(half,e.transverse+e.width/2);
    if(end<=start || !Number.isFinite(start+end)) return '';
    const overlap=entries.some(other=>other!==e && lintelsOverlap(e,other));
    const classes=[overlap?'lintel-overlap':'',selected===i?'lintel-selected':''].join(' ');
    return '<g class="'+classes+'" data-lintel-position="'+i+'"><title>Překlad '+(i+1)+' · odsazení '+
      lintelPositionMillimeters(e.transverse)+' mm</title><rect x="'+x(start)+'" y="7" width="'+(x(end)-x(start))+
      '" height="26" rx="1"/><text x="'+x((start+end)/2)+'" y="24">'+(i+1)+'</text></g>';
  }).join('');
  return '<svg class="lintel-cross-section" viewBox="-1 0 242 42" role="img" aria-label="Rozmístění překladů v tloušťce zdi">'+
    '<rect class="lintel-wall-strip" x="0" y="4" width="240" height="32" rx="2"/>'+memberShapes+
    '<path d="M120 0v41"/></svg><div class="lintel-cross-scale"><span>−'+lintelPositionMillimeters(half)+
    ' mm</span><span>Osa zdi</span><span>+'+lintelPositionMillimeters(half)+' mm</span></div>';
}
function lintelFaceLimit(entry,thickness) {
  return Math.max(0,(thickness-entry.width)/2);
}
function lintelPointerPosition(entry,thickness,target,snapDistance) {
  const limit=lintelFaceLimit(entry,thickness);
  if(Math.abs(target)>=Math.max(0,limit-snapDistance)) return (target<0?-1:1)*limit;
  return clamp(Math.round(target*1000)/1000,-limit,limit);
}
function lintelLayoutDialog(o,w,f) {
  const entries=lintelsOn(o);
  const fields=entries.map((e,i)=>numberField('position'+i,'Překlad '+(i+1)+' · odsazení (mm)',
    lintelPositionMillimeters(e.transverse),-5000,5000,false,'any')).join('');
  openDialog('Rozmístění překladů',
    '<p class="form-note">Přetáhni překlad v náhledu. U kraje se přichytí k líci zdi. Přesnou polohu můžeš zadat jako odsazení od osy zdi.</p>'+
    '<div id="lintelLayoutPreview"></div>'+
    '<div class="lintel-face-actions"><strong id="lintelPositionSelected"></strong>'+
    '<button class="secondary" type="button" id="lintelAtLeftFace">K levému líci</button>'+
    '<button class="secondary" type="button" id="lintelAtRightFace">K pravému líci</button></div>'+grid(fields)+
    (entries.length>1?'<div class="form-actions"><button class="secondary" type="button" id="packLintels">Rozložit vedle sebe</button></div>':''),
    'Uložit',data=>{
      const shown=entries.map((e,i)=>({...e,transverse:Number(data.get('position'+i))/1000}));
      for(const [i,e] of shown.entries()) {
        const error=lintelGeometryProblem(o,e,w,f);
        if(error) return 'Překlad '+(i+1)+'. '+error;
        if(shown.slice(0,i).some(other=>lintelsOverlap(e,other))) return 'Překlad '+(i+1)+' se překrývá s jiným překladem.';
      }
      commit(()=>entries.forEach((e,i)=>{e.transverse=shown[i].transverse;}));
    });
  const fieldsByEntry=[...$('dialogFields').querySelectorAll('[name^="position"]')];
  const current=()=>entries.map((e,i)=>({...e,transverse:fieldsByEntry[i].valueAsNumber/1000}));
  const previewElement=$('lintelLayoutPreview');
  const leftFace=$('lintelAtLeftFace'),rightFace=$('lintelAtRightFace');
  let selected=0,drag=null;
  const preview=()=>{
    previewElement.innerHTML=lintelCrossSection(current(),w,selected);
    $('lintelPositionSelected').textContent='Překlad '+(selected+1);
    leftFace.disabled=rightFace.disabled=entries[selected].width>w.thickness+lintelPositionTolerance;
  };
  const setPosition=(index,position)=>{
    fieldsByEntry[index].value=lintelPositionMillimeters(position);
    $('dialogError').textContent='';
    preview();
  };
  fieldsByEntry.forEach((field,i)=>{
    field.onfocus=()=>{selected=i;preview();};
    field.oninput=()=>{$('dialogError').textContent='';preview();};
  });
  leftFace.onclick=()=>setPosition(selected,-lintelFaceLimit(entries[selected],w.thickness));
  rightFace.onclick=()=>setPosition(selected,lintelFaceLimit(entries[selected],w.thickness));
  const wallCoordinate=event=>{
    const matrix=previewElement.querySelector('svg').getScreenCTM();
    if(!matrix) return null;
    const {x}=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    return {position:(x-120)*w.thickness/240,snapDistance:8*w.thickness/(240*Math.hypot(matrix.a,matrix.b))};
  };
  previewElement.onpointerdown=event=>{
    const member=event.target.closest('[data-lintel-position]');
    if(!member || event.button!==0 || drag) return;
    const coordinate=wallCoordinate(event);
    if(!coordinate) return;
    selected=Number(member.dataset.lintelPosition);
    const initial=current()[selected].transverse;
    if(entries[selected].width>w.thickness+lintelPositionTolerance) {preview();return;}
    event.preventDefault();
    previewElement.setPointerCapture(event.pointerId);
    drag={pointerId:event.pointerId,index:selected,initial,grabOffset:coordinate.position-initial};
    preview();
  };
  previewElement.onpointermove=event=>{
    if(drag?.pointerId!==event.pointerId) return;
    const coordinate=wallCoordinate(event);
    if(!coordinate) return;
    setPosition(drag.index,lintelPointerPosition(entries[drag.index],w.thickness,
      coordinate.position-drag.grabOffset,coordinate.snapDistance));
  };
  previewElement.onpointerup=event=>{if(drag?.pointerId===event.pointerId) drag=null;};
  const cancelDrag=event=>{
    if(drag?.pointerId!==event.pointerId) return;
    setPosition(drag.index,drag.initial);
    drag=null;
  };
  previewElement.onpointercancel=cancelDrag;
  previewElement.onlostpointercapture=cancelDrag;
  if(entries.length>1) $('packLintels').onclick=()=>{
    const shown=current().map((e,i)=>({...e,transverse:Number.isFinite(e.transverse)?e.transverse:entries[i].transverse}));
    const positions=packedLintelPositions(shown,w.thickness);
    $('dialogError').textContent=positions?'':'Vedle sebe se do tloušťky zdi nevejdou.';
    if(!positions) return;
    positions.forEach((value,i)=>{fieldsByEntry[i].value=lintelPositionMillimeters(value);});
    preview();
  };
  preview();
}
function openingStructureProblem(o,w,f) {
  return lintelsOn(o).map(e=>lintelGeometryProblem(o,e,w,f)).find(Boolean)??'';
}
function openingSpanWithLintels(o) {
  return [Math.min(o.offset-o.width/2,...lintelsOn(o).map(e=>lintelSpan(o,e)[0])),
    Math.max(o.offset+o.width/2,...lintelsOn(o).map(e=>lintelSpan(o,e)[1]))];
}
function lintelTitle(e) {
  return e.material==='steel'?e.profile:lintelMaterials.concrete;
}
const structureMillimeters=n=>Math.round(n*1000);
const lintelPositionMillimeters=n=>Math.round(n*1e6)/1000;
function lintelSizing(e,length) {
  return [length,e.width,e.height].map(structureMillimeters).join(' × ')+' mm';
}
function lintelBearingSides(w) {
  const {x,y}=delta2(w.a,w.b),horizontal=Math.abs(x)>=Math.abs(y);
  const forward=(horizontal?x:y)>=0;
  const keys=forward?['bearingStart','bearingEnd']:['bearingEnd','bearingStart'];
  const sides=horizontal?['vlevo','vpravo']:['nahoře','dole'];
  return keys.map((key,i)=>({key,label:'Přesah '+sides[i]+' od otvoru'}));
}
function lintelDialog(o,w,f,existing=null) {
  if(!existing && lintelsOn(o).length>=lintelLimit) {toast('Otvor už má 12 překladů.');return;}
  const original=existing??{material:'steel',width:null,height:null,bearingStart:0,bearingEnd:0,transverse:0,phase:phaseOf(o)};
  const material='<label class="field wide">Materiál<select name="material">'+
    Object.entries(lintelMaterials).map(([key,label])=>'<option value="'+key+'"'+(key===original.material?' selected':'')+'>'+label+'</option>').join('')+
    '</select></label>';
  const profile='<label class="field wide">Typ I profilu<input name="profile" maxlength="40" placeholder="např. IPE 160" value="'+escapeHtml(original.profile??'')+'"></label>';
  const mmField=(key,label,min,max,wide=false)=>numberField(key,label+' (mm)',
    original[key]==null?null:structureMillimeters(original[key]),min,max,wide,1).replace('placeholder="Dle podlaží"','required');
  const bearingSides=lintelBearingSides(w);
  const fields=material+profile+mmField('width','Šířka překladu',10,5000)+mmField('height','Výška překladu',10,5000)+
    bearingSides.map(({key,label})=>mmField(key,label,0,10000)).join('')+
    numberField('transverse','Příčné odsazení od osy zdi (mm)',lintelPositionMillimeters(original.transverse),-5000,5000,true,'any')+
    phaseFields(original);
  const remove=existing?'<div class="form-actions"><button class="danger" type="button" id="removeLintel">Smazat překlad</button></div>':'';
  openDialog(existing?'Upravit překlad':'Přidat překlad nad otvor',grid(fields)+
    '<p class="form-note" id="lintelLength"></p><p class="form-note">Přesahy se měří od krajů stavebního otvoru podle stran v půdorysu. Příčné odsazení mění polohu překladu v tloušťce zdi. Při 0 mm je překlad uprostřed zdi.</p>'+
    remove,'Uložit',data=>{
      const n=key=>Number(data.get(key))/1000;
      const e={material:data.get('material'),width:n('width'),height:n('height'),
        bearingStart:n('bearingStart'),bearingEnd:n('bearingEnd'),transverse:n('transverse'),phase:data.get('phase')};
      if(e.material==='steel') e.profile=data.get('profile')?.trim()??'';
      if(!validLintel(e)) return 'Zkontroluj rozměry a typ ocelového profilu.';
      const error=lintelGeometryProblem(o,e,w,f);
      if(error) return error;
      const changed=!existing || existing.width!==e.width || existing.transverse!==e.transverse || phaseOf(existing)!==e.phase;
      if(changed && lintelsOn(o).some(other=>other!==existing && lintelsOverlap(e,other))) {
        return 'Překlady se překrývají. Uprav příčné odsazení.';
      }
      commit(()=>{
        if(existing) {
          delete existing.profile;
          Object.assign(existing,e);
        } else (o.lintels??=[]).push({id:uid(),...e});
      });
    });
  const materialField=$('dialogFields').querySelector('[name="material"]');
  const profileField=$('dialogFields').querySelector('[name="profile"]');
  const update=()=>{
    const steel=materialField.value==='steel';
    profileField.closest('label').hidden=!steel;
    profileField.required=steel;
    const openingWidth=structureMillimeters(o.width);
    const [first,second]=bearingSides.map(({key})=>Number($('dialogFields').querySelector('[name="'+key+'"]').value));
    $('lintelLength').textContent='Celková délka '+(first+openingWidth+second)+' mm ('+
      first+' + '+openingWidth+' + '+second+' mm).';
  };
  materialField.onchange=update;
  for(const field of $('dialogFields').querySelectorAll('[name^="bearing"]')) field.oninput=update;
  update();
  if(existing) $('removeLintel').onclick=()=>{
    $('dialog').close();
    commit(()=>{
      o.lintels=o.lintels.filter(e=>e!==existing);
      if(!existing.coupling) return;
      const remaining=o.lintels.filter(e=>e.coupling===existing.coupling);
      if(remaining.length===1) delete remaining[0].coupling;
    });
  };
}
function lintelCouplingDialog(o) {
  const entries=lintelsOn(o);
  const options=[['','Nezaznamenáno'],['0','Nespřažený'],...lintelCouplingGroups.map(group=>[String(group),'Skupina S'+group])];
  const fields=entries.map((e,i)=>
    '<label class="field">Překlad '+(i+1)+' · '+escapeHtml(lintelTitle(e))+
    '<select name="coupling">'+options.map(([value,label])=>'<option value="'+value+'"'+
      (String(e.coupling??'')===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>').join('');
  openDialog('Spřažení překladů','<p class="form-note">Překladům, které jsou spolu spřažené, nastav stejnou skupinu.</p>'+grid(fields),
    'Uložit',data=>{
      const groups=data.getAll('coupling').map(value=>value===''?undefined:Number(value));
      const error=lintelCouplingProblem(groups);
      if(error) return error;
      commit(()=>entries.forEach((e,i)=>{
        if(groups[i]===undefined) delete e.coupling;
        else e.coupling=groups[i];
      }));
    });
}
function renderLintelControls(o,w,f) {
  const entries=lintelsOn(o);
  $('properties').insertAdjacentHTML('beforeend','<div class="opening-lintels"><h3>Překlady nad otvorem'+
    (entries.length?' ('+entries.length+')':'')+'</h3>'+
    (entries.length?lintelCrossSection(entries,w):'')+
    entries.map((e,i)=>'<div class="lintel-row"><button class="secondary" type="button" data-lintel="'+i+'"><strong>'+ (i+1)+'. '+
      escapeHtml(lintelTitle(e))+'</strong><small>'+lintelSizing(e,o.width+e.bearingStart+e.bearingEnd)+
      ' · odsazení '+lintelPositionMillimeters(e.transverse)+' mm</small><small>'+lintelCouplingLabel(e)+'</small></button>'+
      '<button class="secondary" type="button" data-duplicate-lintel="'+i+'" aria-label="Duplikovat překlad '+(i+1)+'"'+
      (entries.length>=lintelLimit?' disabled':'')+'>Duplikovat</button></div>').join('')+
    (entries.length?'<button class="secondary" type="button" id="editLintelLayout">Rozmístění ve zdi</button>':'')+
    '<button class="secondary" type="button" id="addLintel"'+(entries.length>=lintelLimit?' disabled':'')+'>'+
    (entries.length?'Přidat další překlad':'Přidat překlad nad otvor')+'</button>'+
    (entries.length?'<button class="secondary" type="button" id="editLintelCoupling">Upravit spřažení</button>':'')+'</div>');
  $('addLintel').onclick=()=>lintelDialog(o,w,f);
  if(entries.length) $('editLintelLayout').onclick=()=>lintelLayoutDialog(o,w,f);
  if(entries.length) $('editLintelCoupling').onclick=()=>lintelCouplingDialog(o);
  for(const button of $('properties').querySelectorAll('[data-lintel]')) {
    button.onclick=()=>lintelDialog(o,w,f,entries[Number(button.dataset.lintel)]);
  }
  for(const button of $('properties').querySelectorAll('[data-duplicate-lintel]')) {
    button.onclick=()=>duplicateLintel(o,w,f,entries[Number(button.dataset.duplicateLintel)]);
  }
}
const beamLayoutCache=new WeakMap();
function beamLayout(e,f) {
  if(!e.roomAnchor) return {segments:[{a:e.a,b:e.b}]};
  const room=roomAt(f,e.roomAnchor);
  if(!room) return {segments:[],error:'Trámy nemají uzavřenou místnost. Uprav bod uvnitř místnosti.'};
  const cached=beamLayoutCache.get(e);
  if(cached?.room===room && cached.width===e.width && cached.spacing===e.spacing && cached.angle===e.angle) return cached.result;
  const result=layoutRoomBeams(e,room.pieces);
  beamLayoutCache.set(e,{room,width:e.width,spacing:e.spacing,angle:e.angle,result});
  return result;
}
function layoutRoomBeams(e,pieces) {
  const angle=e.angle*Math.PI/180,axis=point(Math.cos(angle),Math.sin(angle)),normal=point(-axis.y,axis.x);
  const dot=(p,u)=>p.x*u.x+p.y*u.y;
  const vertices=pieces.flat();
  const along=vertices.map(p=>dot(p,axis)),across=vertices.map(p=>dot(p,normal));
  const start=Math.min(...along)-1,end=Math.max(...along)+1;
  const low=Math.min(...across),high=Math.max(...across),span=high-low;
  if(span<e.width-1e-8) return {segments:[],error:'Do místnosti se v tomto směru nevejde šířka trámu.'};
  const count=Math.floor((span-e.width+1e-8)/e.spacing)+1;
  if(count>beamLimit) return {segments:[],error:'Zvětši rozteč. Rozložení může mít nejvýše 300 trámů.'};
  const first=(low+high-(count-1)*e.spacing)/2,segments=[];
  const world=(x,y)=>point(axis.x*x+normal.x*y,axis.y*x+normal.y*y);
  for(let i=0;i<count;i++) {
    const y=first+i*e.spacing;
    for(const [lo,hi] of lineInPieces(world(start,y),world(end,y),pieces)) {
      const a=world(start+lo*(end-start),y),b=world(start+hi*(end-start),y);
      if(distance(a,b)>=.09999) segments.push({a,b});
    }
  }
  if(segments.length>beamLimit) return {segments:[],error:'Zvětši rozteč. Rozložení může mít nejvýše 300 trámů.'};
  return segments.length?{segments}:{segments,error:'V tomto směru nevznikl žádný úsek trámu.'};
}
function beamElevations(e,f) {
  if(e.verticalReference==='upperFloor') {
    const top=(nextFloor(f)?.z??assemblyTop(f))+e.level;
    return {bottom:top-e.height,top};
  }
  const bottom=ceilingLevel(f)+e.level;
  return {bottom,top:bottom+e.height};
}
function beamFields(e,f) {
  const requiredMm=(key,label,min,max)=>numberField(key,label,e[key]==null?null:structureMillimeters(e[key]),min,max,false,1)
    .replace('placeholder="Dle podlaží"','required');
  const alignTop=e.verticalReference==='upperFloor';
  const topReference=nextFloor(f)?'Horní hrana k podlaze podlaží nad':'Horní hrana k hornímu líci skladby stropu';
  const reference='<label class="field wide">Výškové zarovnání<select name="verticalReference">'+
    '<option value="ceiling"'+(alignTop?'':' selected')+'>Spodní hrana ke spodnímu líci stropu</option>'+
    '<option value="upperFloor"'+(alignTop?' selected':'')+'>'+topReference+'</option></select></label>';
  return requiredMm('width','Šířka trámu (mm)',10,5000)+requiredMm('height','Výška trámu (mm)',10,5000)+
    (e.roomAnchor?requiredMm('spacing','Osová rozteč (mm)',10,20000)+numberField('angle','Směr vůči ose X (°)',e.angle,0,180,false,.1):'')+
    reference+numberField('level','Svislé odsazení od zvolené roviny (mm)',structureMillimeters(e.level),-10000,10000,true,1)+phaseFields(e);
}
function readBeamFields(data,room) {
  const n=key=>Number(data.get(key));
  return {width:n('width')/1000,height:n('height')/1000,level:n('level')/1000,verticalReference:data.get('verticalReference'),phase:data.get('phase'),
    ...(room?{spacing:n('spacing')/1000,angle:n('angle')}:{})};
}
function beamInputProblem(room) {
  return room?'Zkontroluj rozměry a směr. Osová rozteč musí být alespoň stejně velká jako šířka trámu.':
    'Zkontroluj polohu a rozměry trámu.';
}
function beamDialog(f,placement) {
  if(beamsOn(f).length>=beamLimit) {toast('Podlaží už má 300 položek trámů.');return;}
  const beam={...placement,level:0,verticalReference:nextFloor(f)?'upperFloor':'ceiling',
    phase:phaseView==='all'?'existing':phaseView==='after'?'new':phaseView==='before'?'existing':phaseView};
  const room=!!beam.roomAnchor;
  openDialog(room?'Trámy v místnosti':'Stropní trám',grid(beamFields(beam,f))+
    (room?'<p class="form-note">0° vede podél osy X, 90° podél osy Y. Délky určí vnitřní líce stěn.</p>':
      '<p class="form-note">Délka podle zakreslené osy '+meters(distance(beam.a,beam.b))+'.</p>'),'Přidat',data=>{
      const e={id:uid(),...beam,...readBeamFields(data,room)};
      if(!validBeam(e)) return beamInputProblem(room);
      const {error}=beamLayout(e,f);
      if(error) return error;
      commit(()=>{
        (f.beams??=[]).push(e);
        selection=phaseVisible(e)?{type:'beam',id:e.id}:null;
        tool='select';
        cancelDraft();
      });
    });
}
function roomBeamDialog(f,p) {
  if(!roomAt(f,p)) {toast('Klikni dovnitř uzavřené místnosti.');return;}
  beamDialog(f,{roomAnchor:p,angle:0});
}
function renderBeamProperties(e,f) {
  const room=!!e.roomAnchor;
  const placement=room?installationCoordinates('room',e.roomAnchor,'bodu v místnosti'):fieldPoint('a',e.a,.001)+fieldPoint('b',e.b,.001);
  const layout=beamLayout(e,f);
  let summary;
  if(layout.error) summary='<p class="form-note">'+layout.error+'</p>';
  else if(room) {
    const lengths=layout.segments.map(s=>distance(s.a,s.b));
    const shortest=Math.min(...lengths),longest=Math.max(...lengths);
    const lengthRange=longest-shortest<.001?meters(longest):meters(shortest)+' až '+meters(longest);
    summary=levelList([['Zakreslené trámy',String(lengths.length)],['Délka mezi líci stěn',lengthRange]]);
  } else {
    const angle=normalAngle(Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x)*180/Math.PI);
    summary=levelList([['Délka',meters(distance(e.a,e.b))],['Směr od osy X',digits.format(angle)+'°']]);
  }
  const {bottom,top}=beamElevations(e,f);
  summary+=levelList([['Výška spodní hrany',elevation(bottom)],['Výška horní hrany',elevation(top)]]);
  $('properties').innerHTML=installationMarkup(room?'Trámy v místnosti':'Stropní trám',grid(placement+beamFields(e,f)),summary);
  $('deleteInstallation').onclick=deleteSelection;
  $('installationForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const position=(key,old)=>{
      const next=readPoint(data,key);
      return next.x===round(old.x,.001) && next.y===round(old.y,.001)?old:next;
    };
    const changes={...(room?{roomAnchor:position('room',e.roomAnchor)}:{a:position('a',e.a),b:position('b',e.b)}),
      ...readBeamFields(data,room)};
    const next={...e,...changes};
    const error=validBeam(next)?beamLayout(next,f).error:beamInputProblem(room);
    if(error) {$('installationError').textContent=error;return;}
    commit(()=>{Object.assign(e,changes);if(!phaseVisible(e)) selection=null;});
  };
}
function beamSection(e) {
  return structureMillimeters(e.width)+' × '+structureMillimeters(e.height)+' mm';
}
function drawBeamLayout(e,f,tx,active) {
  const {segments}=beamLayout(e,f);
  for(const {a,b} of segments) drawStructure(e,a,b,tx,'beam',active);
  if(e.roomAnchor) {
    const anchor=tx.p(e.roomAnchor);
    if(!segments.length) {
      ctx.save();
      ctx.fillStyle='#9a3d36';
      ctx.fillRect(anchor.x-3,anchor.y-3,6,6);
      ctx.restore();
    }
    queuePlanLabel('Trámy · '+beamSection(e)+' · osově '+structureMillimeters(e.spacing)+' mm',anchor,active?'#087059':'#805c3e');
  }
}
function lintelEnds(o,e,w) {
  const axis=unit(w.a,w.b),origin=offsetPoint(w.a,point(-axis.y,axis.x),e.transverse);
  return lintelSpan(o,e).map(at=>offsetPoint(origin,axis,at));
}
function lintelRecesses(w) {
  return w.openings.flatMap(o=>lintelsOn(o).filter(phaseVisible).map(e=>{
    const [a,b]=lintelEnds(o,e,w),bottom=o.sill+o.height;
    return {bottom,top:bottom+e.height,polygon:stairCorners({a,b,width:e.width})};
  }));
}
function drawStructure(e,a,b,tx,kind,active=false,preview=false,lintelNumber=null) {
  const start=tx.p(a),end=tx.p(b),length=distance(start,end),axis=unit(start,end),normal=point(-axis.y,axis.x);
  const isBeam=kind==='beam',color=active?'#087059':phaseOf(e)==='removed'?'#a04c47':
    isBeam?'#805c3e':kind==='steel'?'#315874':'#596769';
  ctx.save();
  ctx.strokeStyle=color;
  ctx.lineWidth=Math.max(2,e.width*tx.s);
  ctx.globalAlpha=preview ? .45 : .25;
  line(start,end);
  ctx.globalAlpha=1;
  ctx.lineWidth=active?2:1.3;
  ctx.setLineDash(isBeam?[7,4]:[3,3]);
  line(start,end);
  ctx.setLineDash([]);
  if(isBeam && length>14) {
    const tip=offsetPoint(start,axis,length*.72),back=offsetPoint(tip,axis,-7);
    line(offsetPoint(back,normal,4),tip);
    line(offsetPoint(back,normal,-4),tip);
  }
  const middle=offsetPoint(start,axis,length/2);
  if(!preview && !e.roomAnchor) {
    const label=isBeam?'Trám · '+beamSection(e):(lintelNumber?lintelNumber+'. ':'')+lintelTitle(e)+' · '+lintelSizing(e,distance(a,b))+
      (e.coupling===undefined?'':' · '+lintelCouplingLabel(e));
    queuePlanLabel(label,middle,color);
  }
  ctx.restore();
}
function hitBeam(p,scale,f) {
  const beam=beamsOn(f).filter(phaseVisible).findLast(e=>
    e.roomAnchor && distance(p,e.roomAnchor)<=6/scale ||
    beamLayout(e,f).segments.some(({a,b})=>nearest(p,a,b).d<=Math.max(e.width/2,5/scale)));
  return beam?{type:'beam',id:beam.id}:null;
}
function structureMesh(faces,e,a,b,bottom,kind) {
  const axis=unit(a,b),length=distance(a,b),half=e.width/2;
  const color=kind==='beam'?[.68,.49,.31]:kind==='steel'?[.30,.46,.59]:[.51,.58,.58];
  const toWorld=(x,y,z)=>vertex(a.x+axis.x*x-axis.y*y,a.y+axis.y*x+axis.x*y,z);
  box(faces,toWorld,0,length,-half,half,bottom,bottom+e.height,color);
}
