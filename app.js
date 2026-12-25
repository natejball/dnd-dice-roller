'use strict';

const $ = id => document.getElementById(id);
$('damageTypes').innerHTML=Profiles.types.map(s=>'<option value="'+s+'"></option>').join('');
const esc = str => String(str??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const show = DiceStage.attach(document.querySelector('canvas'));
const modal = $('dialog');
const storageKey='realm-dice.v1';
// Read legacy profiles once. Older open copies of the roller cannot overwrite a battle.
const profileKey='realm-dice.workspace.v3';
const history=[];
const formation=new WeakMap();
const standardDice=[4,6,8,10,12,20,100];
const customSize=n=>Number.isInteger(n)&&n>=2&&n<=1000000&&!standardDice.includes(n);
let customDice=[];
let currentTab='actions', mode='normal', sides=20, noticeTimer;
let profiles=[Profiles.validate(Profiles.starter()),Profiles.validate(Profiles.example())];
let active=0, speed=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'full';
let persist=true,pairedPercentile=false,book=Battle.blank(),storedVersion=null;
function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent=message;
  $('notice').hidden=false;
  noticeTimer=setTimeout(()=>$('notice').hidden=true,4800);
}
try {
  storedVersion=localStorage.getItem(profileKey);
  const stored=storedVersion??localStorage.getItem('realm-dice.profiles.v1');
  if(stored) {
    const data=JSON.parse(stored);
    ({profiles,book}=Battle.unpack(data));
    if(data.testingFiled!==true) Profiles.fileExamples(profiles,spellblade());
  }
  const prefs=JSON.parse(localStorage.getItem(storageKey)||'{}');
  if(Array.isArray(prefs.customDice)) customDice=[...new Set(prefs.customDice.filter(customSize))];
  if(['full','fast','instant'].includes(prefs.speed)) speed=prefs.speed;
  pairedPercentile=prefs.pairedPercentile===true;
  if(Number.isInteger(prefs.active)&&profiles[prefs.active]) active=prefs.active;
} catch {
  persist=false;
  notify('Could not load local data. Changes are temporary. Export profiles to save them.');
}
function save(changed=false) {
  try {
    if(!persist) throw Error();
    if(changed) {
      if(localStorage.getItem(profileKey)!==storedVersion) {
        notify('Another tab changed your data. Export a combat backup before reloading this tab.');
        return;
      }
      const version=JSON.stringify({version:3,testingFiled:true,profiles,book});
      localStorage.setItem(profileKey,version);
      storedVersion=version;
    }
    localStorage.setItem(storageKey,JSON.stringify({active,speed,customDice,pairedPercentile}));
  } catch { notify('Storage unavailable. Use Encounters → Backup before closing.'); }
}
function openPanel(title,html,cls='') {
  modal.className=cls;
  modal.innerHTML='<div class="line modalTitle"><h2 id="dialogTitle">'+esc(title)+'</h2><button class="square" id="close" aria-label="Close">'+icon('close')+'</button></div>'+html;
  $('close').onclick=()=>modal.close();
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
  (modal.querySelector('[autofocus]')||$('close')).focus({preventScroll:true});
}
function question(title,msg,confirm,done,back) {
  openPanel(title,'<p>'+esc(msg)+'</p><div class="end"><button id="cancel" class="ghost" autofocus>Cancel</button><button id="confirm" class="danger">'+esc(confirm)+'</button></div>');
  $('cancel').onclick=back||(()=>modal.close());
  $('confirm').onclick=()=>{modal.close();done();};
}
function setPressed(selector,predicate) {
  document.querySelectorAll(selector).forEach(b=>b.setAttribute('aria-pressed',predicate(b)));
}
function setMode(value) {
  mode=value;
  setPressed('[data-mode]',b=>b.dataset.mode===value);
  setPressed('[data-attack-mode]',b=>b.dataset.attackMode===value);
}
function updateFormula() {
  const count=$('quantity').valueAsNumber, mod=$('modifier').valueAsNumber;
  if(!Number.isInteger(count)||!Number.isInteger(mod)) {
    $('formula').value='';
    return;
  }
  $('formula').value=count+'d'+sides+(mod?(mod<0?' - ':' + ')+Math.abs(mod):'');
  setPressed('[data-die]',b=>+b.dataset.die===sides);
}
function syncFormula() {
  let terms;
  try {terms=Dice.parse($('formula').value);} catch {terms=[];}
  const [d,bonus]=terms;
  const simple=d?.sides && d.sign===1 && !d.pick && terms.length<=2 && !bonus?.sides;
  setPressed('[data-die]',b=>!!simple && +b.dataset.die===d.sides);
  if(simple) {
    sides=d.sides;
    $('quantity').value=d.n;
    $('modifier').value=bonus?bonus.value*bonus.sign:0;
  }
}
$('dice').innerHTML=standardDice.map(n=>'<button data-die="'+n+'">'+icon(n)+'d'+n+'</button>').join('');
function renderSaved() {
  $('savedDice').hidden=customDice.length===0;
  $('savedDice').innerHTML=customDice.map(n=>'<div><button data-die="'+n+'">d'+n+'</button><button data-forget="'+n+'" title="Remove d'+n+'" aria-label="Remove d'+n+'">'+icon('close')+'</button></div>').join('');
}
renderSaved();
$('choices').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  if(b.dataset.forget) {
    const n=Number(b.dataset.forget);
    const selected=$('savedDice').querySelector('[aria-pressed=true]')?.dataset.die===String(n);
    customDice=customDice.filter(size=>size!==n);
    save();renderSaved();
    if(selected) {sides=20;updateFormula();} else syncFormula();
    return;
  }
  sides=+b.dataset.die;
  updateFormula();
};
$('customDie').onclick=()=>{
  const seed=customSize(sides)&&!customDice.includes(sides)?sides:'';
  openPanel('Add a custom die','<form id="dieForm"><label>Number of sides<input id="sideCount" type="number" required min="2" max="1000000" step="1" autofocus value="'+seed+'" placeholder="2 to 1,000,000"></label>'+
    '<div class="tools examples">'+[2,3,30,41].map(n=>'<button type="button" class="ghost" data-example="'+n+'">d'+n+'</button>').join('')+'</div>'+
    '<p>Choose any whole number from 2 to 1,000,000. Your custom dice stay in this browser. Adding one keeps your quantity and modifier.</p>'+
    '<div class="end"><button class="gold" type="submit">'+icon('plus')+'Add to tray</button></div></form>');
  const field=$('sideCount');
  field.select();
  modal.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{field.value=b.dataset.example;field.focus();});
  $('dieForm').onsubmit=e=>{
    e.preventDefault();
    sides=field.valueAsNumber;
    if(customSize(sides)) {
      customDice=[sides,...customDice.filter(n=>n!==sides)];
      save();renderSaved();$('savedDice').scrollLeft=0;
    }
    updateFormula();
    modal.close();
  };
};
$('quantity').oninput=$('modifier').oninput=updateFormula;
$('formula').oninput=syncFormula;
$('attackModes').onclick=$('modes').onclick=e=>{
  const b=e.target.closest('button');
  if(b) setMode(b.dataset.mode??b.dataset.attackMode);
};
document.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>{
  const input=b.parentNode.querySelector('input');
  const base=input.valueAsNumber;
  input.value=Math.max(+input.min,Math.min(+input.max,(Number.isFinite(base)?base:0)+Number(b.dataset.step)));
  input.dispatchEvent(new Event('input'));
});
$('reset').onclick=()=>{
  sides=20;
  $('quantity').value=1;
  $('modifier').value=0;
  setMode('normal');
  updateFormula();
  $('latest').hidden=true;
  show(null);
};
function rollTray() {
  try {
    if(!$('formula').value && (!$('quantity').reportValidity()||!$('modifier').reportValidity())) return;
    const terms=Dice.parse($('formula').value);
    const formula=Dice.format(terms);
    roll({name:formula,formula},{count:1,mode},'Dice tray');
  } catch(err) {notify(err.message);}
}
$('rollForm').onsubmit=e=>{e.preventDefault();rollTray();};
$('stage').onclick=rollTray;
document.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select')) return;
  if(e.code==='Space'&&!e.target.closest('button')) {e.preventDefault();if(!e.repeat) rollTray();}
  if(e.key==='/') {e.preventDefault();switcher();}
});
function avatar(p) { return '<span class="avatar">'+icon(p.avatar)+'</span>'; }
function identity(p,compact=false) {
  const stats=[p.ac!=null?'AC '+p.ac:'',p.hp!=null?p.hp+' HP':''].filter(Boolean);
  if(!compact||!stats.length) stats.unshift(p.role);
  return avatar(p)+'<span class="identity"><b>'+esc(p.name)+'</b><small>'+esc(stats.filter(Boolean).join(' · ')||'Character')+'</small></span>';
}
function refresh() {
  const e=fight(),u=focusNPC();
  drawEncounter(e,u);
  if(e&&!u) return;
  const p=profiles[u?.profile??active],all=Profiles.actions(p);
  $('switch').innerHTML=u?actorHeading(u,p):identity(p,true)+icon('arrow');
  $('switch').title=u?'Track '+Battle.title(u,p):[p.name,p.role].filter(Boolean).join(' · ');
  const spells=p.rolls.filter(a=>a.level!=null||a.origin?.toLowerCase().includes('spell'));
  $('spells').hidden=!spells.length;
  setPressed('[data-tab]',b=>b.dataset.tab===currentTab);
  const list=currentTab==='spells'?spells:currentTab==='actions'?p.rolls.map(r=>r.key?all[r.key]:r):
    Object.entries(all).filter(([key])=>currentTab==='saves'?key.startsWith('save'):!key.startsWith('save')).map(([,v])=>v);
  const casters=u&&Battle.tracked(p)?chosen():[];
  $('actions').innerHTML=list.map((a,i)=>actionRow(a,i,p,casters)).join('')||'<button class="ghost" id="first">'+icon('plus')+'Add an action</button>';
  $('actions').scrollTop=0;
  $('actions').onclick=event=>{
    const b=event.target.closest('button');
    if(!b) return;
    if(b.id==='first') return editProfile(u?.profile??active,true);
    const action=list[b.dataset.roll??b.dataset.options];
    const target=$('ac'),attack=['attack','combo'].includes(Profiles.kindOf(action));
    if((!u&&!$('units').reportValidity())||(attack&&!target.reportValidity())) return;
    const units=u?chosen():[];
    const opts={mode,profile:p,count:u?units.length:$('units').valueAsNumber,ac:attack&&target.value!==''?target.valueAsNumber:null};
    if(u) Object.assign(opts,{encounter:e.id,actors:units.map(x=>x.id),names:units.map(x=>Battle.title(x,p))});
    const source=u?(units.length===1?opts.names[0]:units.length+' × '+p.name):p.name;
    if(b.hasAttribute('data-options')||u&&action.level&&Battle.tracked(p)&&units.some(x=>!Battle.remaining(x,p,action.level-1))) rollOptions(action,opts,source);
    else roll(action,opts,source);
  };
}
$('tabs').onclick=e=>{
  const b=e.target.closest('[data-tab]');
  if(b) {currentTab=b.dataset.tab;refresh();}
};
function select(index,changed=false) {
  $('units').value=formation.get(profiles[index])??1;
  active=index; currentTab='actions';
  save(changed);refresh();modal.close();
}
$('units').addEventListener('input',()=>{
  if($('units').validity.valid) formation.set(profiles[active],$('units').valueAsNumber);
});
$('edit').onclick=()=>editProfile(focusNPC()?.profile??active);
$('addAction').onclick=()=>editProfile(focusNPC()?.profile??active,true);
$('profiles').onclick=()=>switcher();
$('switch').onclick=()=>focusNPC()?tracker(focusNPC().id):switcher();
const statusOf=row=>row.crit?'Critical hit':row.lands===false?(row.hit.natural===1?'Natural 1 · Miss':'Miss'):row.lands?'Hit':'To hit';
function summary(r) {
  const row=r.rows[0];
  if(r.kind==='save') return '<span>'+r.save+' DC '+r.dc+'</span> '+(r.pending?'<b>'+r.total+'</b> / <b>'+r.savedTotal+'</b>':'<b>'+r.total+'</b> <span>'+(r.rows.length>1?'damage':row.passed?'Saved':'Failed')+'</span>');
  if(r.attack&&r.rows.length===1) {
    const damage=row.lands===false&&!row.total?'<b class="missed">'+row.value.total+'</b>':'<b>'+row.total+(row.pending?' / '+row.savedTotal:'')+'</b>';
    return '<span>'+statusOf(row)+'</span> <b>'+row.hit.total+'</b> <em>·</em> <span>'+(row.lands===false&&!row.total?'Rolled':'Damage')+'</span> '+damage;
  }
  if(r.attack) return '<span>'+(r.unresolved?r.rows.length+' attacks':r.hits+'/'+r.rows.length+' hits')+'</span> <em>·</em> <b>'+r.total+(r.pending?' / '+r.savedTotal:'')+'</b> <span>'+(r.unresolved?'potential':'damage')+'</span>';
  return '<span>'+(r.rows.length>1?r.rows.length+' rolls · Total':esc(r.name))+'</span> <b>'+r.total+'</b>';
}
function roll(action,options,source,reroll=false) {
  try {
    const spend=reroll?null:prepareCast(action,options);
    const r=Combat.resolve(action,options);
    if(spend) spend();
    if(options.names) for(const row of r.rows) row.actor=options.names[row.unit-1];
    r.slotNote=reroll&&options.actors&&action.level?'Reroll · no slot spent':spend?'Slots deducted':options.freeCast?'Free cast':'';
    const entry={action,options,source,r,time:new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})};
    history.unshift(entry);
    if(history.length>80) history.pop();
    // Keep very large combats from retaining unbounded numbers of face objects.
    let cost=0;
    for(let i=0;i<history.length;i++) {
      const result=history[i].r;
      cost+=result.cost;
      if(cost>50000&&i>0) {history.splice(i);break;}
    }
    show(r,speed,pairedPercentile);
    $('latest').innerHTML=summary(r)+icon('chevron');
    $('latest').hidden=false;
    $('announcement').textContent=source+' '+action.name+' '+$('latest').textContent;
    renderHistory();
    if(innerWidth<900 && $('latest').getBoundingClientRect().top<0) window.scrollTo({top:0,behavior:speed==='instant'?'instant':'smooth'});
  } catch(err) {notify(err.message);}
}
$('latest').onclick=()=>details(history[0]);
function renderHistory() {
  $('clear').disabled=!history.length;
  $('history').innerHTML=history.map(({action,source,r,time},i)=>{
    const tag=r.mode==='normal'?'':r.mode==='advantage'?' · Adv':' · Dis';
    const label=r.rows.length>1?' ×'+r.rows.length:'';
    const score=historyScore(r);
    return '<div class="entry"><button data-view="'+i+'"><span><small>'+esc(source)+tag+' · '+esc(time)+'</small><b>'+esc(action.name)+label+'</b></span><strong class="'+(r.kind!=='roll'?'attackScore':'')+'">'+score+'</strong></button><button class="square" data-again="'+i+'" title="Roll again" aria-label="Reroll '+esc(action.name)+'">'+icon('replay')+'</button></div>';
  }).join('')||'<div class="empty"><div class="quill">'+icon('scroll')+icon('spark')+'</div><h3>No rolls yet</h3><p>Roll a die or choose an action<br>to see your results here.</p></div>';
  $('history').scrollTop=0;
}
$('history').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  if(b.hasAttribute('data-view')) details(history[b.dataset.view]);
  else {const {action,options,source}=history[b.dataset.again];roll(action,options,source,true);}
};
$('clear').onclick=()=>question('Clear roll history?','This removes all rolls from this session. Your profiles will stay saved.','Clear history',()=>{
  history.length=0;renderHistory();$('latest').hidden=true;show(null);
});
function breakdown(value) {
  return value.groups.map((g,i)=>(g.sign<0?' − ':i?' + ':'')+(g.faces?
    '<span class="faces">d'+g.sides+' ['+g.faces.map(f=>f.kept?f.value:'<s>'+f.value+'</s>').join(', ')+']</span>':g.value)).join('');
}
function details(entry) {
  const {action,source,r,options}=entry;
  openPanel(r.name,resultHeader(r,source,options)+
    applyBar(entry)+'<div id="rowList"></div><div class="line footer"><span id="pages"></span><button id="again" class="gold">'+icon('replay')+(options.actors&&action.level?'Reroll · no slot':'Roll again')+'</button></div>','wide');
  function page(index) {
    const from=index*25;
    const canNext=from+25<r.rows.length;
    $('rowList').innerHTML=r.rows.slice(from,from+25).map(row=>resultRow(row,r)).join('');
    $('pages').innerHTML=r.rows.length<=25?'':'<button id="prev" aria-label="Previous page" '+(!index?'disabled':'')+'>'+icon('back')+'</button>'+(index+1)+' / '+Math.ceil(r.rows.length/25)+'<button id="next" aria-label="Next page" '+(!canNext?'disabled':'')+'>'+icon('chevron')+'</button>';
    if($('prev')) { $('prev').onclick=()=>page(index-1); $('next').onclick=()=>page(index+1); }
    modal.scrollTop=0;
  }
  page(0);
  if($('applyResult')) $('applyResult').onclick=()=>applyEntry(entry);
  $('again').onclick=()=>{modal.close();roll(action,options,source,true);};
}

function download(list) {downloadJSON({version:2,profiles:list},'realm-dice-profiles.json');}
function editProfile(index,add=false,copy=null,folder='') {
  const existing=index>=0;
  const p=copy|| (existing?structuredClone(profiles[index]):{...Profiles.blank(),folder});
  const field=(label,id,value,limit,required=false)=>'<label>'+label+'<input name="'+id+'" maxlength="'+limit+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
  const num=(label,id,v,min,max,optional=false)=>'<label>'+label+'<input type="number" name="'+id+'" value="'+esc(v)+'" min="'+min+'" max="'+max+'" '+(optional?'placeholder="—"':'required')+'></label>';
  const toggle=(label,id,on)=>'<label class="flag"><input type="checkbox" name="'+id+'" '+(on?'checked':'')+'>'+label+'</label>';
  const options=(values,v)=>values.map((s,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+esc(s)+'</option>').join('');
  const available=Profiles.actions(p);
  openPanel(existing?'Edit profile':'New profile',
    '<form id="editor"><div class="grid">'+field('Name','name',p.name,60,true)+field('Role','role',p.role,60)+'</div>'+
    '<label>Folder<input name="folder" list="profileFolders" maxlength="60" placeholder="Unfiled · choose or type a folder" value="'+esc(p.folder)+'"></label>'+
    '<datalist id="profileFolders">'+Battle.folders(book,profiles).map(f=>'<option value="'+esc(f)+'"></option>').join('')+'</datalist>'+
    '<div class="avatars">'+Profiles.avatars.map(a=>'<label title="'+a+'"><input type="radio" name="avatar" aria-label="'+a+'" value="'+a+'" '+(p.avatar===a?'checked':'')+'>'+icon(a)+'</label>').join('')+'</div>'+
    '<div class="grid four">'+num('AC','ac',p.ac,0,999,true)+num('HP','hp',p.hp,0,9999999,true)+num('Proficiency','proficiency',p.proficiency,0,99)+num('Initiative','initiative',p.initiative,-999,999,true)+'</div>'+
    '<details id="slotLimits"><summary>Spell slots · '+(p.slots.reduce((s,n)=>s+n,0)||'Untracked')+'</summary><p class="hint">Maximum slots per NPC. Leave all levels at zero for unlimited casting. Encounters track each NPC separately.</p>'+
    '<div class="slotGrid">'+p.slots.map((n,i)=>num('L'+(i+1),'slots'+i,n,0,99)).join('')+'</div></details>'+
    '<details><summary>Abilities &amp; saving throws</summary><p>Enter scores and check proficient saves. Blank initiative uses Dexterity.</p><div class="grid six">'+Profiles.stats.map((s,i)=>'<div>'+num(s,'score'+i,p.scores[i],1,99)+toggle('Save','save'+i,p.saves[i])+'</div>').join('')+'</div></details>'+
    '<details><summary>Skill proficiencies</summary><div class="grid skills">'+Profiles.skills.map(([s],i)=>'<label>'+s+'<select name="skill'+i+'">'+options(['None','Proficient','Expertise'],p.skills[i])+'</select></label>').join('')+'</div></details>'+
    '<div class="line editHead"><h3>Actions</h3><button type="button" class="ghost" id="more">'+icon('plus')+'Add action</button></div><div id="custom"></div>'+
    '<label>Notes<textarea name="notes" rows="2" maxlength="800">'+esc(p.notes)+'</textarea></label><p role="alert" id="error"></p>'+
    '<div class="line footer"><div class="tools">'+(existing?'<button id="remove" type="button" class="square" aria-label="Delete profile" title="Delete profile">'+icon('trash')+'</button><button type="button" id="clone" class="square" aria-label="Duplicate profile" title="Duplicate profile">'+icon('copy')+'</button><button type="button" id="one" class="square" title="Export profile" aria-label="Export profile">'+icon('download')+'</button>':'')+'</div><button class="gold" type="submit">'+icon('check')+'Save profile</button></div></form>','wide');
  const form=$('editor'), el=key=>form.elements.namedItem(key);
  const number=key=>el(key).value===''?null:el(key).valueAsNumber;
  const items=new Map();
  let seq=0;
  function addRow(r={name:'',formula:'1d8 + 3',hit:5,repeat:1,icon:'swords'},expand=false) {
    const id='r'+seq++;
    const box=document.createElement('details');
    $('custom').append(box);
    const item=actionEditor(box,id,r,available,form,()=>{box.remove();items.delete(id);listAttacks();});
    items.set(id,item);
    let previous=item.name();
    el(id+'name').onchange=()=>{
      const rename=item.name();
      if(item.kind()==='attack'&&previous&&rename&&
        ![...items.values()].some(other=>other.kind()==='attack'&&other.name()===previous)) {
        for(const target of items.values()) target.renameStep(previous,rename);
      }
      if(rename) previous=rename;
    };
    if(expand) {
      box.open=true;
      el(id+'name').focus();
      box.scrollIntoView({block:'center'});
    }
  }
  function listAttacks() {
    $('attackList').innerHTML=[...items.values()].filter(i=>i.kind()==='attack'&&i.name()).map(i=>'<option value="'+esc(i.name())+'"></option>').join('');
  }
  form.insertAdjacentHTML('beforeend','<datalist id="attackList"></datalist>');
  p.rolls.forEach(r=>addRow(r));
  listAttacks();
  $('custom').addEventListener('change',listAttacks);
  $('more').onclick=()=>addRow(undefined,true);
  if(add) addRow(undefined,true);
  else if(!existing) el('name').focus();
  function read() {
    const rolls=[];
    for(const {box,read} of items.values()) {
      try {rolls.push(read());} catch(err) {box.open=true;throw err;}
    }
    return Profiles.validate({name:el('name').value,role:el('role').value,folder:el('folder').value,
      slots:p.slots.map((_,i)=>number('slots'+i)),avatar:el('avatar').value,
      ac:number('ac'),hp:number('hp'),proficiency:number('proficiency'),initiative:number('initiative'),
      scores:Profiles.stats.map((_,i)=>number('score'+i)), saves:Profiles.stats.map((_,i)=>el('save'+i).checked),
      skills:Profiles.skills.map((_,i)=>+el('skill'+i).value),notes:el('notes').value,rolls});
  }
  form.addEventListener('invalid',e=>{const d=e.target.closest('details');if(d) d.open=true;},true);
  function submit(task) {
    if(!form.reportValidity()) return;
    try {task(read());} catch(err) {
      $('error').textContent=err.message;
      $('error').scrollIntoView({block:'nearest'});
    }
  }
  form.onsubmit=e=>{
    e.preventDefault();
    submit(data=>{
      if(!existing&&profiles.length>=500) throw Error('You can save up to 500 profiles.');
      const i=existing?index:profiles.length;
      if(existing && formation.has(profiles[i])) formation.set(data,formation.get(profiles[i]));
      if(existing) {
        Battle.updateProfile(book,i,data,p);
        undoLog.clear();
      }
      profiles[i]=data;
      if(fight()&&existing) {
        currentTab='actions';save(true);refresh();modal.close();
      } else if(fight()) {save(true);switcher();}
      else select(i,true);
    });
  };
  if(existing) {
    $('remove').onclick=()=>question('Delete profile?','Remove '+p.name+' from this browser?','Delete',()=>{
      try {Battle.removeProfile(book,index);} catch(err) {notify(err.message);return;}
      undoLog.clear();
      profiles.splice(index,1);
      if(!profiles.length) profiles.push(Profiles.validate(Profiles.starter()));
      select(active===index?0:active-(index<active?1:0),true);
    },()=>editProfile(index));
    $('clone').onclick=()=>submit(data=>editProfile(-1,false,{...data,name:data.name.slice(0,53)+' (copy)'}));
    $('one').onclick=()=>submit(data=>download([data]));
  }
}
$('settings').onclick=()=>{
  openPanel('Settings','<label>3D dice animation<select id="speed"><option value="full">Full</option><option value="fast">Fast</option><option value="instant">Instant</option></select></label>'+
    '<label class="flag"><input id="pairedPercentile" type="checkbox">Show percentile rolls as two d10s instead of one d100</label>'+
    '<h3>Rolling dice</h3><p>Choose a die or type a formula like <b>2d6 + 1d4 − 1</b>. Try <b>4d6kh3</b> to keep the highest three, or <b>2d20kl1</b> to keep the lowest. Advantage and disadvantage apply to single d20 rolls and attacks.</p>'+
    '<p>Press <kbd>Space</kbd> from the page to roll the tray. Press <kbd>/</kbd> to find a profile. Units and target AC apply to profile actions. The tray shows up to six dice. Select a result for every roll.</p>'+
    '<h3>Profile actions</h3><p>Open Profiles and choose Try NPC to add an example spellblade. Use the pencil to edit attacks, spells and effects. Click an action to roll immediately or use <b>•••</b> for temporary modifiers, spell slots and target defenses. Two damage totals show a failed save first and a successful save second.</p>'+
    '<h3>Running encounters</h3><p>Choose Track by Units, or open Encounters to add NPCs and features. Select an NPC to roll. Use Group for matching units or the + beside a unit to include it. The heart opens HP, conditions and slots. Use the pencil to edit the shared profile.</p>'+
    '<p>Advance the round to count down timed conditions. Apply other effects manually. Leveled spells use a slot per caster if the profile has slot limits. Rerolls use no slots. Use Encounters → Backup to transfer your progress.</p>'+
    '<h3>Data &amp; randomness</h3><p>Results use Web Crypto with rejection sampling. Animation never changes the outcome. Profiles stay in this browser. History clears when you reload.</p>'+
    '<a class="auditLink" href="fairness.html?v=d100" target="_blank" rel="noopener">Run roll fairness checks in a new tab ↗</a>');
  $('speed').value=speed;
  $('speed').onchange=e=>{speed=e.target.value;save();};
  $('pairedPercentile').checked=pairedPercentile;
  $('pairedPercentile').onchange=e=>{
    pairedPercentile=e.target.checked;
    save();
    if(!$('latest').hidden && history.length) show(history[0].r,'instant',pairedPercentile);
  };
};
initEncounters();updateFormula();refresh();renderHistory();
