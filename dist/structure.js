'use strict';

const beamLimit=300,lintelLimit=12;
const beamsOn=f=>f.beams??[];
const lintelsOn=o=>o.lintels??[];
const lintelMaterials={steel:'Ocelový I nosník',concrete:'Betonový překlad'};
const structuresVisible=()=>printProfession===null?$('showStructure').checked:printProfession==='building';

function validBeam(e) {
  return e && validPhase(e) && validPoint(e.a) && validPoint(e.b) && distance(e.a,e.b)>=.09999 &&
    finite(e.width,.01,5) && finite(e.height,.01,5) && finite(e.level,-10,10);
}
function validLintel(e) {
  return e && validPhase(e) && Object.hasOwn(lintelMaterials,e.material) &&
    finite(e.width,.01,5) && finite(e.height,.01,5) &&
    finite(e.bearingStart,0,10) && finite(e.bearingEnd,0,10) && finite(e.transverse,-5,5) &&
    (e.material==='concrete' || typeof e.profile==='string' && !!e.profile.trim() && e.profile.length<=40);
}
function lintelSpan(o,e) {
  return [o.offset-o.width/2-e.bearingStart,o.offset+o.width/2+e.bearingEnd];
}
function lintelGeometryProblem(o,e,w,f) {
  const [start,end]=lintelSpan(o,e),eps=.00001;
  if(start<-eps || end>distance(w.a,w.b)+eps) return 'Překlad přesahuje konec zdi.';
  if(Math.abs(e.transverse)+e.width/2>w.thickness/2+eps) return 'Překlad přesahuje líc zdi. Uprav šířku nebo příčné odsazení.';
  if(o.sill+o.height+e.height>wallHeight(w,f)+eps) return 'Překlad přesahuje horní hranu zdi.';
  return '';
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
function structureSizing(e,length) {
  return [length,e.width,e.height].map(n=>levelFormat.format(n)).join(' × ')+' m';
}
function structureWidthHeight(e) {
  const field=(id,label)=>numberField(id,label,e?.[id],.01,5,false,.001).replace('placeholder="Dle podlaží"','required');
  return field('width','Šířka (m)')+field('height','Výška (m)');
}
function lintelDialog(o,w,f,existing=null) {
  if(!existing && lintelsOn(o).length>=lintelLimit) {toast('Otvor už má 12 překladů.');return;}
  const original=existing??{material:'steel',width:null,height:null,bearingStart:0,bearingEnd:0,transverse:0,phase:phaseOf(o)};
  const material='<label class="field wide">Materiál<select name="material">'+
    Object.entries(lintelMaterials).map(([key,label])=>'<option value="'+key+'"'+(key===original.material?' selected':'')+'>'+label+'</option>').join('')+
    '</select></label>';
  const profile='<label class="field wide">Typ I profilu<input name="profile" maxlength="40" placeholder="např. IPE 160" value="'+escapeHtml(original.profile??'')+'"></label>';
  const fields=material+profile+structureWidthHeight(original)+
    numberField('bearingStart','Uložení k začátku zdi (m)',original.bearingStart,0,10,false,.001)+
    numberField('bearingEnd','Uložení ke konci zdi (m)',original.bearingEnd,0,10,false,.001)+
    numberField('transverse','Příčné odsazení od osy zdi (m)',original.transverse,-5,5,true,.001)+phaseFields(original);
  const remove=existing?'<div class="form-actions"><button class="danger" type="button" id="removeLintel">Smazat překlad</button></div>':'';
  openDialog(existing?'Upravit překlad':'Přidat překlad nad otvor',grid(fields)+
    '<p class="form-note" id="lintelLength"></p>'+remove,'Uložit',data=>{
      const n=key=>Number(data.get(key));
      const e={material:data.get('material'),width:n('width'),height:n('height'),
        bearingStart:n('bearingStart'),bearingEnd:n('bearingEnd'),transverse:n('transverse'),phase:data.get('phase')};
      if(e.material==='steel') e.profile=data.get('profile')?.trim()??'';
      if(!validLintel(e)) return 'Zkontroluj rozměry a typ ocelového profilu.';
      const error=lintelGeometryProblem(o,e,w,f);
      if(error) return error;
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
    const bearing=name=>Number($('dialogFields').querySelector('[name="'+name+'"]').value);
    $('lintelLength').textContent='Délka překladu '+meters(o.width+bearing('bearingStart')+bearing('bearingEnd'))+
      '. Příčným odsazením umístíš více nosníků vedle sebe.';
  };
  materialField.onchange=update;
  for(const field of $('dialogFields').querySelectorAll('[name^="bearing"]')) field.oninput=update;
  update();
  if(existing) $('removeLintel').onclick=()=>{
    $('dialog').close();
    commit(()=>{o.lintels=o.lintels.filter(e=>e!==existing);});
  };
}
function renderLintelControls(o,w,f) {
  const entries=lintelsOn(o);
  $('properties').insertAdjacentHTML('beforeend','<div class="form-actions"><button class="secondary" type="button" id="addLintel">Přidat překlad nad otvor</button>'+
    entries.map((e,i)=>'<button class="secondary" type="button" data-lintel="'+i+'">'+escapeHtml(lintelTitle(e))+' · '+
      structureSizing(e,o.width+e.bearingStart+e.bearingEnd)+'</button>').join('')+'</div>');
  $('addLintel').onclick=()=>lintelDialog(o,w,f);
  for(const button of $('properties').querySelectorAll('[data-lintel]')) {
    button.onclick=()=>lintelDialog(o,w,f,entries[Number(button.dataset.lintel)]);
  }
}
function beamDialog(f,a,b) {
  const beam={a,b,level:0,phase:phaseView==='all'?'existing':phaseView==='after'?'new':phaseView==='before'?'existing':phaseView};
  openDialog('Stropní trám',grid(structureWidthHeight(beam)+
    numberField('level','Spodní hrana vůči spodnímu líci stropu (m)',0,-10,10,true,.001)+phaseFields(beam))+
    '<p class="form-note">Délka podle zakreslené osy '+meters(distance(a,b))+'.</p>','Přidat',data=>{
      const e={id:uid(),...beam,width:Number(data.get('width')),height:Number(data.get('height')),
        level:Number(data.get('level')),phase:data.get('phase')};
      if(!validBeam(e)) return 'Zkontroluj rozměry trámu.';
      commit(()=>{
        (f.beams??=[]).push(e);
        selection=phaseVisible(e)?{type:'beam',id:e.id}:null;
        tool='select';
        cancelDraft();
      });
    });
}
function renderBeamProperties(e) {
  const fields=fieldPoint('a',e.a,.001)+fieldPoint('b',e.b,.001)+structureWidthHeight(e)+
    numberField('level','Spodní hrana vůči spodnímu líci stropu (m)',e.level,-10,10,true,.001)+phaseFields(e);
  const direction=normalAngle(Math.atan2(e.b.y-e.a.y,e.b.x-e.a.x)*180/Math.PI);
  $('properties').innerHTML=installationMarkup('Stropní trám',grid(fields),levelList([
    ['Délka',meters(distance(e.a,e.b))],['Směr od osy X',digits.format(direction)+'°']]));
  $('deleteInstallation').onclick=deleteSelection;
  $('installationForm').onsubmit=event=>{
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const changes={a:readPoint(data,'a'),b:readPoint(data,'b'),width:Number(data.get('width')),height:Number(data.get('height')),
      level:Number(data.get('level')),phase:data.get('phase')};
    if(!validBeam({...e,...changes})) {$('installationError').textContent='Zkontroluj polohu a rozměry trámu.';return;}
    commit(()=>{Object.assign(e,changes);if(!phaseVisible(e)) selection=null;});
  };
}
function lintelEnds(o,e,w) {
  const axis=unit(w.a,w.b),origin=offsetPoint(w.a,point(-axis.y,axis.x),e.transverse);
  return lintelSpan(o,e).map(at=>offsetPoint(origin,axis,at));
}
function drawStructure(e,a,b,tx,kind,active=false,preview=false) {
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
  if(!preview) queuePlanLabel((isBeam?'Trám':lintelTitle(e))+' · '+structureSizing(e,distance(a,b)),middle,color);
  ctx.restore();
}
function hitBeam(p,scale,f) {
  const beam=beamsOn(f).filter(phaseVisible).findLast(e=>nearest(p,e.a,e.b).d<=Math.max(e.width/2,5/scale));
  return beam?{type:'beam',id:beam.id}:null;
}
function structureMesh(faces,e,a,b,bottom,kind) {
  const axis=unit(a,b),length=distance(a,b),half=e.width/2;
  const color=kind==='beam'?[.68,.49,.31]:kind==='steel'?[.30,.46,.59]:[.51,.58,.58];
  const toWorld=(x,y,z)=>vertex(a.x+axis.x*x-axis.y*y,a.y+axis.y*x+axis.x*y,z);
  box(faces,toWorld,0,length,-half,half,bottom,bottom+e.height,color);
}
