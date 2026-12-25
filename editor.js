'use strict';

// Each action owns its fields. Read the active controls only, so switching from
// an attack to a spell cannot leave a hidden to-hit bonus or critical hit rule.
function actionEditor(box,id,r,available,form,remove) {
  const el=k=>form.elements.namedItem(id+k);
  const value=k=>el(k).value.trim();
  const num=k=>value(k)===''?null:el(k).valueAsNumber;
  const checked=k=>el(k).checked;
  const text=(k,label,v='',limit=160,attrs='')=>'<label>'+label+'<input name="'+id+k+'" maxlength="'+limit+'" value="'+esc(v)+'" '+attrs+'></label>';
  const number=(k,label,v,min,max)=>'<label>'+label+'<input name="'+id+k+'" type="number" required value="'+esc(v)+'" min="'+min+'" max="'+max+'"></label>';
  const flag=(k,label,v)=>'<label class="flag"><input name="'+id+k+'" type="checkbox" '+(v?'checked':'')+'>'+label+'</label>';
  const select=(k,label,v,choices)=>'<label>'+label+'<select name="'+id+k+'">'+Object.entries(choices).map(([key,s])=>
    '<option value="'+esc(key)+'" '+(String(v)===key?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>';
  const dict=arr=>Object.fromEntries(arr.map(k=>[k,k]));
  const abilities=dict(Profiles.stats);
  const mods={'':'Fixed',...abilities};
  const keys=Object.fromEntries(Object.entries(available).map(([key,a])=>[key,a.name]));
  const levels={'':'No slot','0':'Cantrip',...Object.fromEntries(Array.from({length:9},(_,i)=>[i+1,'Level '+(i+1)]))};
  const initial=r.key||Profiles.kindOf(r);
  const kind=()=>value('kind');
  const action=()=>kind()==='attack';
  const combo=()=>kind()==='combo';
  const hasSave=()=>kind()==='save'||action()&&!!value('save');
  const slotted=()=>!combo()&&kind()!=='roll'&&Number(value('level'))>0;
  const parts=new Map(),steps=new Map();
  let partId=0,stepId=0;
  box.className='editRoll';
  box.innerHTML='<summary></summary><div class="line"><label class="kindLabel">Action type<select name="'+id+'kind">'+
    Object.entries({...Profiles.kinds,...keys}).map(([k,s])=>'<option value="'+k+'" '+(initial===k?'selected':'')+'>'+esc(s)+'</option>').join('')+
    '</select></label><button type="button" class="square removeAction" aria-label="Remove action">'+icon('trash')+'</button></div>'+
    '<div class="customFields"><div class="grid">'+text('name','Action name',r.name,60,'required')+
    select('icon','Icon',r.icon||'die',dict(Profiles.symbols))+'</div>'+
    '<div class="grid originFields">'+select('origin','Attack or effect',r.origin||'Melee weapon',dict(Profiles.origins))+
    select('level','Base spell level',r.level??'',levels)+'</div>'+
    '<div class="grid repeatFields">'+number('repeat','Rolls per unit',r.repeat??1,1,10)+
    '<div class="upRepeat">'+number('upRepeat','Extra rolls per slot level',r.upRepeat??0,0,9)+'</div></div>'+
    '<div class="attackFields"><h4>Attack roll</h4><div class="grid">'+select('hitStat','To hit',r.hitStat||'',mods)+
    number('hit','<span class="attackLabel">Total bonus</span>',r.hit??0,-999,999)+'</div>'+
    '<div class="proficient">'+flag('proficient','Add proficiency bonus',r.proficient!==false)+'</div>'+
    '<div class="grid">'+text('hitExtra','Extra to hit',r.hitExtra,160,'placeholder="e.g. +1d4 or −2"')+
    number('critAt','Critical on',r.critAt??20,2,20)+'</div></div>'+
    '<div class="saveFields"><h4>Target save</h4><div class="grid">'+select('save','Saving throw',r.save||'',{'':'No save',...abilities})+
    '<div class="dcFields">'+select('dcStat','DC calculation',r.dcStat||'',mods)+'</div></div><div class="dcFields grid">'+
    number('dc','<span class="dcLabel">Save DC</span>',r.dc??15,-999,999)+
    '<p class="hint dcHint">8 + ability modifier + proficiency + adjustment</p></div></div>'+
    '<div class="parts"></div><button type="button" class="ghost addPart">'+icon('plus')+'Add damage type or effect</button>'+
    '<div class="comboFields"><h4>Attack sequence</h4><p class="hint">Choose attacks from this profile. Each count replaces that attack’s usual number of strikes.</p>'+
    '<div class="steps"></div><button type="button" class="ghost addStep">'+icon('plus')+'Add strike</button></div>'+
    '<div class="reminder">'+text('detail','Effect, range or reminder',r.detail,400)+
    '<div class="legacyHalf">'+flag('half','Also show half of the roll',r.half)+'</div></div></div>';
  const toggle=(selector,show)=>box.querySelectorAll(selector).forEach(div=>div.hidden=!show);
  function update() {
    const basic=!!available[kind()],damage=['attack','save','auto'].includes(kind());
    const label=box.querySelector('summary');
    label.textContent=basic?available[kind()].name:value('name')||'New action';
    label.dataset.kind=basic?'Check':Profiles.kinds[kind()];
    toggle('.customFields',!basic);
    toggle('.originFields',!combo()&&kind()!=='roll');
    toggle('.repeatFields',!combo()&&kind()!=='roll');
    toggle('.upRepeat,.scaling',slotted());
    toggle('.attackFields',action());
    toggle('.proficient',!!value('hitStat'));
    box.querySelector('.attackLabel').textContent=value('hitStat')?'Additional bonus':'Total to-hit bonus';
    toggle('.saveFields',kind()==='save'||action());
    const empty=el('save').options[0];
    empty.disabled=kind()==='save';
    if(kind()==='save'&&!value('save')) el('save').value='DEX';
    toggle('.dcFields,.savePart',hasSave());
    toggle('.dcHint',!!value('dcStat'));
    box.querySelector('.dcLabel').textContent=value('dcStat')?'DC adjustment':'Save DC';
    toggle('.comboFields',combo());
    toggle('.parts',!combo());
    toggle('.addPart',damage);
    toggle('.legacyHalf',kind()==='roll'||!!r.half&&!combo());
    toggle('.extraPart',damage);
    toggle('.hitPart',action());
    toggle('.typePart',damage||kind()==='roll');
    toggle('.statPart',kind()!=='roll');
    box.querySelector('.basePart h4').textContent=damage?'Base damage':Profiles.kinds[kind()]||'Roll';
    for(const [prefix,div] of parts) {
      const trigger=prefix?value(prefix+'trigger'):'normal';
      div.querySelector('.criticalPart').hidden=!action()||trigger==='crit'||trigger==='miss';
    }
    for(const field of box.querySelectorAll('input,select')) field.disabled=!!field.closest('[hidden]');
  }
  function addPart(d={},base=false) {
    const prefix=base?'':'part'+(++partId)+'_';
    const div=document.createElement('div');
    div.className='component '+(base?'basePart':'extraPart');
    div.innerHTML='<div class="line"><h4>'+(base?'Base damage':'Additional damage')+'</h4>'+
      (base?'':'<button type="button" class="square" aria-label="Remove component">'+icon('close')+'</button>')+'</div>'+
      '<div class="grid">'+text(prefix+'formula','Dice or flat amount',d.formula??(base?'1d20':'1d6'),160,'required placeholder="2d6 + 3"')+
      '<div class="typePart">'+text(prefix+'type','Damage type',d.type,32,'list="damageTypes" placeholder="Type or choose"')+'</div></div>'+
      '<div class="grid partSettings"><div class="statPart">'+select(prefix+'stat','Add modifier',d.stat||'',{'':'None',...abilities,PB:'Proficiency'})+'</div>'+
      (!base?'<div class="hitPart">'+select(prefix+'trigger','Apply on',d.trigger||'normal',{normal:'Every hit',once:'First hit per unit',crit:'Critical only',miss:'Miss only'})+'</div>':'')+
      '<div class="savePart">'+select(prefix+'onSave','On a successful save',d.onSave||(kind()==='save'?'half':'full'),{full:'Full amount',half:'Half, round down',none:'No damage'})+'</div>'+
      '<div class="scaling">'+text(prefix+'scale','Extra per slot level',d.scale,160,'placeholder="e.g. 1d8"')+'</div></div>'+
      '<div class="criticalPart">'+flag(prefix+'double','Double dice on a critical hit',d.double!==false)+'</div>';
    if(!base) div.querySelector('button').onclick=()=>{parts.delete(prefix);div.remove();};
    box.querySelector('.parts').append(div);parts.set(prefix,div);
    return div;
  }
  function addStep(step={}) {
    const prefix='step'+(++stepId)+'_';
    const div=document.createElement('div');
    div.className='line stepRow';
    div.innerHTML=text(prefix+'name','Attack name',step.name,60,'required list="attackList"')+number(prefix+'count','Strikes',step.count??1,1,10)+
      '<button type="button" class="square" aria-label="Remove strike">'+icon('close')+'</button>';
    div.querySelector('button').onclick=()=>{steps.delete(prefix);div.remove();};
    box.querySelector('.steps').append(div);steps.set(prefix,div);
  }
  addPart(r,true);
  for(const d of r.extra||[]) addPart(d);
  for(const step of r.steps||[{}]) addStep(step);
  update();
  box.querySelector('.removeAction').onclick=remove;
  box.querySelector('.addPart').onclick=()=>{
    if(parts.size>=12) return;
    const part=addPart();update();part.querySelector('input').select();
  };
  box.querySelector('.addStep').onclick=()=>{if(steps.size<10){addStep();update();}};
  el('name').oninput=update;
  box.addEventListener('change',e=>{
    const k=e.target.name;
    if(k===id+'kind'&&kind()==='save') {
      el('onSave').value='half';el('origin').value='Spell';
    }
    if(k===id+'kind'&&['heal','temp','auto'].includes(kind())&&value('origin').includes('weapon')) el('origin').value='Ability';
    if(k===id+'hitStat') el('hit').value='0';
    if(k===id+'dcStat') el('dc').value=value('dcStat')?'0':'15';
    update();
  });
  function read() {
    if(available[kind()]) return {key:kind()};
    const out={kind:kind(),name:value('name'),icon:value('icon'),detail:value('detail')};
    if(!out.name) throw Error('Give this action a name.');
    if(combo()) {
      if(!steps.size) throw Error('Add at least one strike.');
      out.steps=[...steps.keys()].map(key=>({name:value(key+'name'),count:num(key+'count')}));
      return out;
    }
    const level=value('level');
    out.origin=value('origin');
    out.level=kind()==='roll'||!level?null:Number(level);
    out.repeat=kind()==='roll'?1:num('repeat');
    out.upRepeat=slotted()?num('upRepeat'):0;
    out.half=!el('half').disabled&&checked('half');
    if(action()) Object.assign(out,{hit:num('hit'),hitStat:value('hitStat'),proficient:checked('proficient'),hitExtra:value('hitExtra'),critAt:num('critAt')});
    if(hasSave()) Object.assign(out,{save:value('save'),dc:num('dc'),dcStat:value('dcStat')});
    out.extra=[];
    for(const prefix of parts.keys()) {
      if(el(prefix+'formula').disabled) continue;
      const part={formula:value(prefix+'formula'),type:el(prefix+'type').disabled?'':value(prefix+'type'),
        stat:kind()==='roll'?'':value(prefix+'stat'),onSave:hasSave()?value(prefix+'onSave'):'full',
        scale:slotted()?value(prefix+'scale'):'',trigger:action()&&prefix?value(prefix+'trigger'):'normal',
        double:action()?checked(prefix+'double'):true};
      for(const k of ['formula','scale']) if(part[k]) {
        try {Dice.parse(part[k],kind()!=='roll');} catch(e) {box.open=true;el(prefix+k).focus();throw e;}
      }
      if(!prefix) Object.assign(out,part); else out.extra.push(part);
    }
    return out;
  }
  function renameStep(from,to) {
    if(!combo()) return;
    for(const prefix of steps.keys()) if(value(prefix+'name')===from) el(prefix+'name').value=to;
  }
  return {box,read,kind,name:()=>value('name'),renameStep};
}
