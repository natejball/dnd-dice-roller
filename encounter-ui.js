'use strict';

const undoLog=new Map(),selections=new Set();
const fight=()=>book.encounters.find(e=>e.id===book.open);
const focusNPC=()=>fight()?.actors.find(u=>u.id===fight().focus);
const npcName=u=>Battle.title(u,profiles[u.profile]);
const chosen=()=>fight().actors.filter(u=>u.profile===focusNPC().profile&&(u.id===fight().focus||selections.has(u.id)));
const trackable=u=>Battle.current(u,profiles[u.profile])!==0;
function uniqueFightName(name) {
  const used=new Set(book.encounters.map(e=>Battle.lower(e.name)));
  let n=1,next=name;
  while(used.has(Battle.lower(next))) next=name.slice(0,70)+' ('+(++n)+')';
  return next;
}
function checkpoint(e,reason) {
  const log=undoLog.get(e.id)||[];
  log.push({reason,state:structuredClone(e)});
  if(log.length>20) log.shift();
  undoLog.set(e.id,log);
}
function commitFight() {
  if(focusNPC()&&!trackable(focusNPC())) selections.clear();
  save(true);refresh();
}
function enterFight(id) {
  book.open=id;
  selections.clear();currentTab='actions';
  $('actorQuery').value='';
  document.body.classList.remove('trayOpen');
  modal.close();commitFight();
}
function addActors(index,n) {
  const e=fight();
  if(e.actors.length+n>500) throw Error('An encounter can hold up to 500 NPCs.');
  checkpoint(e,'add NPCs');
  Battle.add(e,index,n);
  enterFight(e.id);
  showFocus();
}
function showFocus() {
  $('actors').querySelector('.isFocus')?.scrollIntoView({block:'nearest'});
}
function initEncounters() {
  $('encounters').onclick=encounterList;
  $('quickTrack').onclick=()=>{
    if(!$('units').reportValidity()) return;
    const e=Battle.create(uniqueFightName(profiles[active].name+' encounter'));
    Battle.add(e,active,$('units').valueAsNumber);
    book.encounters.push(e);enterFight(e.id);
  };
  $('addNPC').onclick=()=>switcher();
  $('actorQuery').oninput=drawRoster;
  $('actors').onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b) return;
    const e=fight(),u=e.actors.find(x=>x.id===b.dataset.id);
    if(!u) return;
    if(b.dataset.task==='tracker') return tracker(u.id);
    if(b.dataset.task==='select') {
      if(!selections.delete(u.id)) {
        if(chosen().length>=100) return notify('Roll up to 100 NPCs at once.');
        selections.add(u.id);
      }
    } else {selections.clear();e.focus=u.id;currentTab='actions';save(true);}
    refresh();
  };
}
function encounterList() {
  openPanel('Encounters','<div class="line"><label class="search">'+icon('search')+'<input id="findFight" aria-label="Search encounters" placeholder="Search encounters or NPCs" type="search" autofocus></label>'+
    '<button class="gold" id="createFight">'+icon('plus')+'New</button></div><div id="fightList"></div>'+
    '<button id="sampleFight" class="ghost">'+icon('swords')+'Try sample encounter</button>'+
    '<p class="hint">The sample uses Testing Profiles. Use Import for a prep file or backup. Prep files reuse matching NPCs. Backups add separate copies of all profiles and encounters.</p>'+
    '<div class="line footer"><button class="ghost" id="importFight">'+icon('upload')+'Import</button><button class="ghost" id="backup">'+icon('download')+'Backup</button></div>'+
    '<input id="backupFile" type="file" accept=".json,application/json" hidden><p role="alert" id="error"></p>','wide');
  function list() {
    const q=Battle.lower($('findFight').value);
    $('fightList').innerHTML=book.encounters.map((e,i)=>{
      if(q&&![e.name,...e.actors.map(npcName),...e.features.map(f=>f.name)].some(s=>Battle.lower(s).includes(q))) return '';
      return '<div class="line person"><button class="choose" data-open="'+i+'"><span class="avatar">'+icon('swords')+'</span>'+
        '<span class="identity"><b>'+esc(e.name)+'</b><small>Round '+e.round+' · '+e.actors.length+' NPCs · '+e.features.length+' features</small></span>'+
        (e===fight()?icon('check'):'')+'</button><button class="square" data-copy="'+i+'" title="Copy with fresh resources" aria-label="Copy '+esc(e.name)+'">'+icon('copy')+'</button>'+
        '<button class="square" data-config="'+i+'" aria-label="Edit '+esc(e.name)+'">'+icon('pencil')+'</button></div>';
    }).join('')||'<p>'+(q?'No matches.':'Create an encounter to start tracking individual NPCs.')+'</p>';
  }
  $('findFight').oninput=list;list();
  $('fightList').onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b) return;
    if(b.dataset.open!=null) enterFight(book.encounters[+b.dataset.open].id);
    else if(b.dataset.copy!=null) editFight(book.encounters[+b.dataset.copy],true);
    else editFight(book.encounters[+b.dataset.config]);
  };
  $('createFight').onclick=()=>editFight();
  $('sampleFight').onclick=()=>{
    const demo=[Profiles.validate(Profiles.example()),spellblade()];
    const indices=demo.map(p=>profiles.findIndex(item=>Profiles.sameTemplate(p,item)));
    if(profiles.length+indices.filter(i=>i<0).length>500) return $('error').textContent='Not enough room for sample profiles.';
    const e=Battle.create(uniqueFightName('The Burning Bridge'));
    demo.forEach((p,i)=>Battle.add(e,indices[i]>=0?indices[i]:profiles.push(p)-1,i?1:3));
    e.features=[
      {id:Battle.id(),kind:'environ',name:'Burning bridge',notes:'Any creature ending its turn on the bridge makes a Dexterity save.',effect:'save',formula:'3d6',type:'Fire',save:'DEX',dc:15,onSave:'half',used:false},
      {id:Battle.id(),kind:'other',name:'Alarm bell',notes:'On round 3, reinforcements arrive. Roll for the number of scouts.',effect:'roll',formula:'1d4',type:'',used:false}];
    book.encounters.push(e);enterFight(e.id);
  };
  $('backup').onclick=()=>downloadJSON({version:3,profiles,book},'realm-dice-encounters.json');
  $('importFight').onclick=()=>$('backupFile').click();
  $('backupFile').onchange=async ev=>{
    const input=ev.target,file=input.files[0],error=$('error');
    if(!file) return;
    try {
      const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
      if(!input.isConnected||!modal.open) return;
      if(data?.format===Prep.format) return importPrep(data);
      if(data.version!==3) throw Error('Use Profiles → Import for profile-only files.');
      const incoming=Battle.merge(book,profiles,data);
      save(true);list();
      error.textContent='Imported '+incoming.length+' encounters and '+data.profiles.length+' profiles.';
    } catch(err) {error.textContent=err instanceof SyntaxError?'Select a JSON backup.':err.message;}
    input.value='';
  };
}
function editFight(original,copy=false) {
  const edit=!!original&&!copy;
  openPanel(copy?'Copy encounter':edit?'Edit encounter':'New encounter',
    '<form id="fightForm"><label>Encounter name<input id="fightName" required maxlength="80" autofocus value="'+
    esc(((original?.name||'')+(copy?' (copy)':'')).slice(0,80))+'" placeholder="e.g. The east gate"></label>'+
    (copy?'<p>Start a separate copy at round 1 with full HP, fresh slots and no conditions.</p>':'')+
    '<div class="line footer">'+(edit?'<button type="button" id="deleteFight" class="square" aria-label="Delete encounter">'+icon('trash')+'</button>':'<button id="backList" class="subtle" type="button">Back</button>')+
    '<button type="submit" class="gold">'+(edit?'Save':'Create encounter')+'</button></div></form>');
  $('fightForm').onsubmit=ev=>{
    ev.preventDefault();
    const name=$('fightName').value.trim();
    if(!name) return $('fightName').focus();
    if(edit) {original.name=name;commitFight();modal.close();return;}
    const e=copy?Battle.fresh(original,name):Battle.create(name);
    book.encounters.push(e);enterFight(e.id);
    if(!copy) switcher();
  };
  if(!edit) $('backList').onclick=encounterList;
  else $('deleteFight').onclick=()=>question('Delete encounter?','Delete '+original.name+' and its combat progress? Your profiles will stay saved.','Delete',()=>{
    const open=original===fight();
    book.encounters.splice(book.encounters.indexOf(original),1);undoLog.delete(original.id);
    if(open) enterFight(null);else save(true);
    encounterList();
  },()=>editFight(original));
}

function hpRead(u,p) {
  const max=Battle.maximum(u,p);
  return (max==null?'Set HP':Battle.current(u,p)+' / '+max+' HP')+(u.temp?' +'+u.temp+' temp':'');
}
function actorHeading(u,p) {
  return avatar(p)+'<span class="identity"><b>'+esc(npcName(u))+'</b><small>'+
    esc((p.ac==null?'':'AC '+p.ac+' · ')+hpRead(u,p))+'</small></span>'+icon('arrow');
}
const statusLine=u=>u.conditions.map(c=>c.name+(c.rounds?' ('+c.rounds+')':'')).join(' · ');
function drawRoster() {
  const e=fight(),focus=focusNPC(),q=Battle.lower($('actorQuery').value);
  $('actorCount').textContent=e.actors.length;
  $('actors').innerHTML=e.actors.map(u=>{
    const p=profiles[u.profile],name=npcName(u),status=statusLine(u),max=Battle.maximum(u,p),hp=Battle.current(u,p);
    if(q&&![name,p.name,p.role,status].some(s=>Battle.lower(s).includes(q))) return '';
    const picked=u===focus||selections.has(u.id);
    return '<div class="actorRow '+(u===focus?'isFocus ':'')+(picked?'picked ':'')+(hp===0?'downed':'')+'">'+
      '<button data-task="focus" data-id="'+u.id+'" aria-label="Select '+esc(name)+'"><span class="identity"><b>'+esc(name)+'</b>'+
      '<small>'+esc(hpRead(u,p))+'</small>'+(status?'<small class="status" title="'+esc(status)+'">'+esc(status)+'</small>':'')+
      '</span><span class="healthLine"><i style="width:'+(max?Math.round(100*hp/max):0)+'%"></i></span></button>'+
      (focus&&trackable(focus)&&trackable(u)&&u.profile===focus.profile&&u!==focus?'<button class="square include" data-task="select" data-id="'+u.id+'" aria-label="Include '+esc(name)+'" aria-pressed="'+picked+'">'+icon(picked?'check':'plus')+'</button>':'')+
      '<button class="square" data-task="tracker" data-id="'+u.id+'" title="HP, slots and conditions" aria-label="Track '+esc(name)+'">'+icon('heart')+'</button></div>';
  }).join('')||'<p class="hint">'+(q?'No matching NPCs.':'Use Add NPCs to choose profiles and quantities.')+'</p>';
}
function drawEncounter(e,u) {
  document.body.classList.toggle('inFight',!!e);
  $('battleBar').hidden=$('combatants').hidden=$('attackModes').hidden=$('vitals').hidden=!e;
  $('quickTrack').hidden=$('unitsLabel').hidden=!!e;
  document.querySelector('.left').classList.toggle('noActors',!!e&&!u);
  if(!e) return;
  const last=undoLog.get(e.id)?.at(-1);
  const tray=document.body.classList.contains('trayOpen');
  $('battleBar').innerHTML='<button id="editFight" title="Edit encounter">'+icon('swords')+'<b>'+esc(e.name)+'</b>'+icon('pencil')+'</button>'+
    '<div class="tools"><button class="ghost" id="nextRound" title="Advance round and tick conditions">Round '+e.round+icon('chevron')+'</button>'+
    '<button class="square" id="undo" '+(last?'':'disabled')+' title="Undo '+esc(last?.reason||'last change')+'" aria-label="Undo last change">'+icon('reset')+'</button>'+
    '<button id="toggleTray" class="ghost">'+icon(tray?'history':'die')+(tray?'History':'Dice tray')+'</button>'+
    '<button class="square" id="leaveFight" title="Save and leave encounter" aria-label="Leave encounter">'+icon('close')+'</button></div>';
  $('editFight').onclick=()=>editFight(e);
  $('leaveFight').onclick=()=>enterFight(null);
  $('toggleTray').onclick=()=>{document.body.classList.toggle('trayOpen');drawEncounter(e,u);};
  $('nextRound').onclick=()=>{
    checkpoint(e,'next round');
    const expired=Battle.advance(e);
    commitFight();
    if(expired.length) notify('Expired · '+expired.slice(0,3).map(c=>npcName(e.actors.find(x=>x.id===c.id))+' — '+c.name).join(', ')+(expired.length>3?' and '+(expired.length-3)+' more':''));
  };
  $('undo').onclick=()=>{
    if(!last) return;
    undoLog.get(e.id).pop();
    book.encounters[book.encounters.indexOf(e)]=last.state;
    selections.clear();currentTab='actions';
    commitFight();notify('Undid '+last.reason+'.');
  };
  drawRoster();drawFeatures(e);
  if(!u) {
    $('actions').innerHTML='<button class="ghost" id="startAdding">'+icon('plus')+'Add NPCs to start rolling</button>';
    $('startAdding').onclick=()=>switcher();
    $('actions').onclick=null;return;
  }
  const p=profiles[u.profile],n=chosen().length,others=trackable(u)?e.actors.filter(x=>x!==u&&x.profile===u.profile&&trackable(x)):[];
  const slots=p.slots.reduce((sum,max,i)=>sum+Battle.remaining(u,p,i),0);
  $('vitals').innerHTML='<button class="subtle" id="trackActor">'+icon('heart')+'HP & effects'+(Battle.tracked(p)?' · '+slots+' slots':'')+'</button>'+
    (n>1||others.length?'<button class="subtle" id="group">'+icon('users')+(n>1?n+' selected':'Group')+'</button>':'')+
    (u.conditions.length?'<button class="conditionLine" id="statuses">'+esc(statusLine(u))+'</button>':'');
  $('trackActor').onclick=()=>tracker(u.id);
  if($('statuses')) $('statuses').onclick=$('trackActor').onclick;
  if($('group')) $('group').onclick=()=>{
    selections.clear();
    if(n===1) {
      for(const x of others.slice(0,99)) selections.add(x.id);
      if(others.length>99) notify('Selected the first 100 NPCs.');
    }
    const scroll=$('actions').scrollTop;
    refresh();$('actions').scrollTop=scroll;
  };
}

function tracker(id) {
  const e=fight(),original=e.actors.find(x=>x.id===id),p=profiles[original.profile];
  const u=structuredClone(original);
  const names=['Blinded','Charmed','Deafened','Exhaustion','Frightened','Grappled','Incapacitated','Invisible','Paralyzed',
    'Petrified','Poisoned','Prone','Restrained','Stunned','Unconscious','Concentrating','Burning','Marked'];
  const field=(key,label,n,placeholder='')=>'<label>'+label+'<input id="'+key+'" type="number" min="0" max="9999999" value="'+(n??'')+'" placeholder="'+placeholder+'"></label>';
  openPanel(npcName(u),'<form id="tracker">'+
    '<div class="line"><label class="grow">NPC name<input id="alias" value="'+esc(u.alias)+'" maxlength="60" placeholder="'+esc(p.name+' #'+u.num)+'"></label>'+
    '<button type="button" id="restore" class="ghost" title="Restore HP, clear effects and refill slots">'+icon('reset')+'Reset NPC</button></div>'+
    '<div class="hpGrid">'+field('hpNow','Current HP',Battle.current(u,p),'—')+field('hpMax','Max HP',u.max,p.hp??'Set max')+field('temporary','Temp HP',u.temp)+'</div>'+
    '<div class="line adjust"><label class="grow">Amount<input type="number" min="0" max="9999999" id="delta" placeholder="0" autofocus></label>'+
    '<button type="button" class="ghost harm" id="damage">Damage</button><button type="button" class="ghost heal" id="heal">Heal</button></div>'+
    '<p class="hint" id="hpHint">Damage uses temporary HP first. Max HP defaults to the profile.</p>'+
    '<h4>Conditions</h4><div id="badges"></div><div class="line adjust"><label class="grow">Condition<input id="condition" list="conditionList" maxlength="60" placeholder="Choose or type"></label>'+
    '<datalist id="conditionList">'+names.map(n=>'<option value="'+n+'"></option>').join('')+'</datalist>'+
    '<label class="rounds">Rounds<input id="rounds" type="number" min="1" max="9999" placeholder="∞"></label>'+
    '<button type="button" id="give" class="ghost">'+icon('plus')+'Add</button></div>'+
    '<p class="hint">A duration counts down on each round advance. Blank lasts until removed. Select a condition to remove it.</p>'+
    '<h4>Spell slots remaining</h4><div id="slots"></div>'+
    '<label>NPC notes<textarea id="actorNotes" rows="2" maxlength="800">'+esc(u.notes)+'</textarea></label>'+
    (p.notes?'<details><summary>Profile notes</summary><p>'+esc(p.notes)+'</p></details>':'')+
    '<div class="line footer"><button type="button" id="dismiss" class="square" title="Remove this NPC" aria-label="Remove NPC">'+icon('trash')+'</button>'+
    '<span id="trackError" role="alert"></span><button type="submit" class="gold">Save changes</button></div></form>','wide');
  const val=k=>$(k).value===''?null:$(k).valueAsNumber;
  function syncHP() {
    for(const k of ['hpMax','hpNow','temporary']) if(!$(k).reportValidity()) throw Error('Enter a valid HP amount.');
    u.max=val('hpMax');u.temp=val('temporary')??0;
    const max=Battle.maximum(u,p),now=val('hpNow');
    if(now!=null&&max==null) u.max=now;
    u.hp=now==null?null:Math.min(now,Battle.maximum(u,p));
  }
  function display() {
    $('hpNow').value=Battle.current(u,p)??'';
    $('hpMax').value=u.max??'';
    $('temporary').value=u.temp;
    $('badges').innerHTML=u.conditions.map((c,i)=>'<button type="button" class="conditionTag" data-remove="'+i+'">'+esc(c.name)+(c.rounds?' · '+c.rounds+'r':'')+icon('close')+'</button>').join('');
    $('slots').innerHTML=p.slots.map((max,i)=>{
      if(!max) return '';
      const n=Battle.remaining(u,p,i);
      return '<div class="slotRow"><b>L'+(i+1)+'</b><span class="slotMeter" style="--left:'+100*n/max+'%"></span>'+
        '<button class="square" type="button" aria-label="Spend level '+(i+1)+' slot" data-spend="'+i+'" '+(n?'':'disabled')+'>−</button>'+
        '<span>'+n+' / '+max+'</span><button class="square" type="button" aria-label="Restore level '+(i+1)+' slot" data-refill="'+i+'" '+(n===max?'disabled':'')+'>+</button></div>';
    }).join('')||'<p class="hint">Slots are untracked. Use the profile pencil to set spell slot limits.</p>';
  }
  function run(fn) {
    try {$('trackError').textContent='';syncHP();fn();display();}
    catch(err) {$('trackError').textContent=err.message;}
  }
  display();
  for(const k of ['damage','heal']) $(k).onclick=()=>run(()=>{
    if(!$('delta').reportValidity()||val('delta')==null) throw Error('Enter an amount.');
    Battle.hp(u,p,k,val('delta'));$('delta').value='';
    $('hpHint').textContent=hpRead(u,p)+' · Save changes to confirm.';
  });
  $('badges').onclick=ev=>{
    const b=ev.target.closest('button');
    if(b) run(()=>u.conditions.splice(+b.dataset.remove,1));
  };
  $('slots').onclick=ev=>{
    const b=ev.target.closest('button');
    if(b) run(()=>{if(b.dataset.spend!=null) u.spent[+b.dataset.spend]++;else u.spent[+b.dataset.refill]--;});
  };
  function give() {
    if(!$('condition').value.trim()) throw Error('Enter a condition.');
    Battle.condition(u,$('condition').value,val('rounds'));
    $('condition').value=$('rounds').value='';
  }
  $('give').onclick=()=>run(give);
  $('condition').onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();run(give);}};
  $('restore').onclick=()=>{
    Battle.restore(u);$('delta').value=$('condition').value=$('rounds').value='';
    $('hpHint').textContent='HP and slots restored. Conditions cleared. Save changes to confirm.';
    display();
  };
  $('dismiss').onclick=()=>question('Remove NPC?', 'Remove '+npcName(original)+' from this encounter?','Remove',()=>{
    checkpoint(e,'remove NPC');
    e.actors.splice(e.actors.indexOf(original),1);
    selections.delete(id);
    if(e.focus===id) {e.focus=e.actors[0]?.id??null;currentTab='actions';selections.clear();}
    commitFight();
  },()=>tracker(id));
  $('tracker').onsubmit=ev=>{
    ev.preventDefault();
    run(()=>{
      if(val('delta')) throw Error('Choose Damage or Heal first.');
      if(val('rounds')&&!$('condition').value.trim()) throw Error('Enter a condition or clear the duration.');
      if($('condition').value.trim()) give();
      u.alias=$('alias').value.trim();u.notes=$('actorNotes').value.trim();
      checkpoint(e,'NPC changes');Object.assign(original,u);
      if(!trackable(u)) selections.delete(u.id);
      modal.close();commitFight();
    });
  };
}

function castingControls(a,o) {
  if(!o.actors||!Battle.slotCost(a,o.profile).some(Boolean)) return '';
  return '<div class="casting"><p class="hint" id="slotHelp"></p><label class="flag"><input id="freeCast" type="checkbox">Free cast · keep spell slots</label></div>';
}
function castingHint(a,o) {
  if(!$('slotHelp')) return;
  const p=o.profile,costs=Battle.slotCost(a,p,Number($('slot')?.value)||undefined);
  const group=chosen();
  $('slotHelp').textContent=costs.map((n,i)=>n?'L'+(i+1)+' · '+n+' per caster · '+Math.min(...group.map(u=>Battle.remaining(u,p,i)))+
    ' left'+(group.length>1?' on the lowest caster':''):'').filter(Boolean).join(' / ');
}
function prepareCast(action,options) {
  if(!options.actors||options.freeCast) return null;
  const p=options.profile,costs=Battle.slotCost(action,p,options.slot);
  if(!costs.some(Boolean)) return null;
  const e=fight();
  if(e?.id!==options.encounter) throw Error('Return to the encounter before casting.');
  const units=options.actors.map(id=>e.actors.find(u=>u.id===id));
  Battle.checkCast(units,p,costs);
  return ()=>{
    checkpoint(e,'spell use');Battle.spend(units,p,costs);
    const scroll=$('actions').scrollTop;
    commitFight();$('actions').scrollTop=scroll;
  };
}
function applyBar(entry) {
  const e=fight(),kind=entry.r.kind;
  if(!e?.actors.length||entry.options.encounter!==e.id||kind==='roll') return '';
  return '<button class="ghost" id="applyResult">'+icon('heart')+'Apply '+(kind==='heal'?'healing':kind==='temp'?'temporary HP':'damage')+' to an NPC</button>';
}
function applyEntry(entry) {
  const e=fight(),r=entry.r;
  const kind=r.kind==='heal'?'heal':r.kind==='temp'?'temp':'damage';
  const defaults=kind==='damage'?'':entry.options.actors?.[0];
  openPanel('Apply result','<form id="applyForm"><p>'+esc(r.name)+' · '+esc(entry.source)+'</p>'+
    '<label>Target NPC<select id="recipient" required><option value="">Choose an NPC</option>'+e.actors.map(u=>'<option value="'+u.id+'" '+(defaults===u.id?'selected':'')+'>'+esc(npcName(u)+' · '+hpRead(u,profiles[u.profile]))+'</option>').join('')+'</select></label>'+
    '<div class="grid"><label>Amount<input id="applyValue" type="number" required min="0" max="9999999" value="'+Math.max(0,r.total)+'"></label>'+
    (r.pending?'<label>Save outcome<select id="outcome"><option value="'+r.total+'">Failed save</option><option value="'+r.savedTotal+'">Successful save</option></select></label>':'')+'</div>'+
    '<p class="hint">'+(r.unresolved?'Potential damage assumes unresolved attacks hit. ':'')+(kind==='temp'?'This replaces current temporary HP.':'Adjust the total for this target if needed.')+'</p>'+
    '<p id="error" role="alert"></p><div class="end"><button type="button" id="backResult" class="subtle">Back</button><button class="gold" type="submit">Apply</button></div></form>');
  if($('outcome')) $('outcome').onchange=()=>$('applyValue').value=$('outcome').value;
  $('backResult').onclick=()=>details(entry);
  $('applyForm').onsubmit=ev=>{
    ev.preventDefault();
    const u=e.actors.find(x=>x.id===$('recipient').value),p=profiles[u.profile],draft=structuredClone(u);
    try {Battle.hp(draft,p,kind,$('applyValue').valueAsNumber);}
    catch(err) {$('error').textContent=err.message;return;}
    checkpoint(e,'apply result');Object.assign(u,draft);
    if(!trackable(u)) selections.delete(u.id);
    modal.close();commitFight();notify(npcName(u)+' · '+hpRead(u,p));
  };
}

function drawFeatures(e) {
  $('features').innerHTML='<div class="line"><b>Environs & other</b><button id="addFeature" class="square" aria-label="Add encounter feature">'+icon('plus')+'</button></div>'+
    '<div id="featureList">'+e.features.map((f,i)=>'<div class="featureRow '+(f.used?'used':'')+'">'+
    '<button data-feature="'+i+'" title="'+esc(f.notes)+'">'+icon(f.kind==='environ'?'flame':'scroll')+'<span>'+esc(f.name)+'</span></button>'+
    (f.formula?'<button class="square" data-trigger="'+i+'" aria-label="Roll '+esc(f.name)+'" title="'+esc(f.formula)+'">'+icon('die')+'</button>':'')+'</div>').join('')+'</div>';
  $('addFeature').onclick=()=>editFeature(e);
  $('featureList').onclick=ev=>{
    const b=ev.target.closest('button');
    if(!b) return;
    if(b.dataset.feature!=null) editFeature(e,e.features[+b.dataset.feature]);
    else {
      const f=e.features[+b.dataset.trigger];
      const a={...f,kind:f.effect,detail:f.notes,origin:'Other'};
      roll(a,{mode:'normal',encounter:e.id,count:1},f.kind==='environ'?'Environs':'Other');
    }
  };
}
function editFeature(e,original) {
  const f=original||{name:'',kind:'environ',notes:'',formula:'',effect:'auto',type:''};
  openPanel(original?'Edit feature':'Add feature','<form id="featureForm">'+
    '<div class="grid"><label>Name<input id="fName" required maxlength="80" value="'+esc(f.name)+'" autofocus placeholder="e.g. Collapsing stairs"></label>'+
    '<label>Category<select id="fKind"><option value="environ">Environs</option><option value="other">Other</option></select></label></div>'+
    '<label>Notes or trigger<textarea id="fNotes" rows="4" maxlength="1500">'+esc(f.notes)+'</textarea></label>'+
    '<div class="grid"><label>Roll (optional)<input id="fFormula" value="'+esc(f.formula)+'" placeholder="e.g. 3d6" maxlength="160"></label>'+
    '<label>Effect<select id="fEffect"><option value="roll">Dice roll</option><option value="auto">Automatic damage</option><option value="save">Saving throw</option></select></label>'+
    '<label id="typeLabel">Damage type<input list="damageTypes" maxlength="32" value="'+esc(f.type)+'" id="fType"></label>'+
    '<label class="fSave">Target save<select id="fSave">'+Profiles.stats.map(s=>'<option>'+s+'</option>').join('')+'</select></label>'+
    '<label class="fSave">DC<input id="fDC" type="number" min="0" max="999" value="'+(f.dc??15)+'"></label>'+
    '<label class="fSave">On save<select id="fOnSave"><option value="half">Half damage</option><option value="none">No damage</option><option value="full">Full damage</option></select></label></div>'+
    '<label class="flag"><input type="checkbox" id="fUsed" '+(f.used?'checked':'')+'>Mark as used</label><p id="error" role="alert"></p>'+
    '<div class="line footer"><button type="button" class="square" id="deleteFeature" aria-label="Remove feature" '+(original?'':'hidden')+'>'+icon('trash')+'</button><button class="gold" type="submit">Save feature</button></div></form>','wide');
  $('fKind').value=f.kind;$('fEffect').value=f.effect;
  $('fSave').value=f.save||'DEX';$('fOnSave').value=f.onSave||'half';
  const change=()=>{
    $('typeLabel').hidden=$('fEffect').value==='roll';
    modal.querySelectorAll('.fSave').forEach(el=>el.hidden=$('fEffect').value!=='save');
    $('fDC').disabled=$('fEffect').value!=='save';
  };
  $('fEffect').onchange=change;change();
  $('deleteFeature').onclick=()=>{
    checkpoint(e,'remove feature');e.features.splice(e.features.indexOf(original),1);modal.close();commitFight();
  };
  $('featureForm').onsubmit=ev=>{
    ev.preventDefault();
    try {
      const item=Battle.feature({id:f.id||Battle.id(),kind:$('fKind').value,name:$('fName').value,notes:$('fNotes').value,used:$('fUsed').checked,
        formula:$('fFormula').value,effect:$('fEffect').value,type:$('fEffect').value==='roll'?'':$('fType').value,
        save:$('fSave').value,dc:$('fDC').valueAsNumber,onSave:$('fOnSave').value});
      checkpoint(e,'feature change');
      if(original) e.features[e.features.indexOf(original)]=item;
      else e.features.push(item);
      modal.close();commitFight();
    } catch(err) {$('error').textContent=err.message;}
  };
}
