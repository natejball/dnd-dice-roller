'use strict';

const $ = id => document.getElementById(id);
const esc = str => String(str??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const show = DiceStage.attach(document.querySelector('canvas'));
const modal = $('dialog');
const storageKey='realm-dice.v1';
const profileKey='realm-dice.profiles.v1';
const history=[];
const formation=new WeakMap();
const standardDice=[4,6,8,10,12,20,100];
const customSize=n=>Number.isInteger(n)&&n>=2&&n<=1000000&&!standardDice.includes(n);
let customDice=[];
let currentTab='actions', mode='normal', sides=20, noticeTimer;
let profiles=[Profiles.validate(Profiles.starter()),Profiles.validate(Profiles.example())];
let active=0, speed=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'full';
let persist=true,pairedPercentile=false;
function notify(message) {
  clearTimeout(noticeTimer);
  $('notice').textContent=message;
  $('notice').hidden=false;
  noticeTimer=setTimeout(()=>$('notice').hidden=true,4800);
}
try {
  const stored=localStorage.getItem(profileKey);
  if(stored) profiles=Profiles.unpack(JSON.parse(stored));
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
    if(changed) localStorage.setItem(profileKey,JSON.stringify({version:1,profiles}));
    localStorage.setItem(storageKey,JSON.stringify({active,speed,customDice,pairedPercentile}));
  } catch { notify('Local storage unavailable. Export your profiles before closing.'); }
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
$('modes').onclick=e=>{
  const b=e.target.closest('button');
  if(b) setMode(b.dataset.mode);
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
function identity(p) {
  return avatar(p)+'<span class="identity"><b>'+esc(p.name)+'</b><small>'+esc([p.role,p.ac!=null?'AC '+p.ac:'',p.hp!=null?p.hp+' HP':''].filter(Boolean).join(' · ')||'Character')+'</small></span>';
}
function refresh() {
  const p=profiles[active], all=Profiles.actions(p);
  $('switch').innerHTML=identity(p)+icon('arrow');
  setPressed('[data-tab]',b=>b.dataset.tab===currentTab);
  const list=currentTab==='actions'?p.rolls.map(r=>r.key?all[r.key]:r):
    Object.entries(all).filter(([key])=>currentTab==='saves'?key.startsWith('save'):!key.startsWith('save')).map(([,v])=>v);
  $('actions').innerHTML=list.map((a,i)=>{
    const hit=a.hit!=null ? '<strong>'+Profiles.signed(a.hit)+'</strong>'+(a.repeat>1?' ×'+a.repeat:'')+' <span>·</span> ' : '';
    return '<button class="action" data-roll="'+i+'" title="'+esc([a.name,a.detail,a.type].filter(Boolean).join(' • '))+'"><span class="symbol '+a.icon+'">'+icon(a.icon)+'</span><span>'+esc(a.name)+'</span><small>'+hit+(a.bonus!=null?Profiles.signed(a.bonus):esc(a.formula))+'</small></button>';
  }).join('')||'<button class="ghost" id="first">'+icon('plus')+'Add an action</button>';
  $('actions').scrollTop=0;
  $('actions').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.id==='first') return editProfile(active,true);
    const action=list[b.dataset.roll];
    const target=$('ac');
    if(!$('units').reportValidity() || (action.hit!=null && !target.reportValidity())) return;
    roll(action,{mode,count:$('units').valueAsNumber,ac:action.hit!=null&&target.value!==''?target.valueAsNumber:null},p.name);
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
$('edit').onclick=()=>editProfile(active);
$('addAction').onclick=()=>editProfile(active,true);
$('profiles').onclick=$('switch').onclick=()=>switcher();
const statusOf=row=>row.crit?'Critical hit':row.lands===false?(row.hit.natural===1?'Natural 1 · Miss':'Miss'):row.lands?'Hit':'To hit';
const totalLabel=r=>r.attack && r.ac===null && r.rows.some(row=>row.lands==null)?'potential damage':'damage';
function summary(r) {
  const row=r.rows[0];
  if(r.attack && r.rows.length===1) {
    return '<span>'+statusOf(row)+'</span> <b>'+row.hit.total+'</b> <em>·</em> <span>'+ (row.lands===false?'Rolled':'Damage')+'</span> <b class="'+(row.lands===false?'missed':'')+'">'+row.value.total+'</b>';
  }
  if(r.attack) return '<span>'+(r.ac===null?r.rows.length+' attacks':r.hits+'/'+r.rows.length+' hits')+'</span> <em>·</em> <b>'+r.total+'</b> <span>'+totalLabel(r)+'</span>';
  return '<span>'+(r.count>1?r.count+' rolls · Total':esc(r.name))+'</span> <b>'+r.total+'</b>';
}
function roll(action,options,source) {
  try {
    const r=Combat.resolve(action,options);
    const entry={action,options,source,r,time:new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})};
    history.unshift(entry);
    if(history.length>80) history.pop();
    // Keep very large combats from retaining unbounded numbers of face objects.
    let cost=0;
    for(let i=0;i<history.length;i++) {
      const result=history[i].r;
      cost+=result.rows.length*(result.rows[0].value.groups.reduce((n,g)=>n+(g.faces?.length||1),0)+2);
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
    let score=r.total;
    if(r.attack) {
      const first=r.rows[0];
      const damage=first.lands===false?'<s>'+first.value.total+' dmg</s>':first.value.total+' dmg';
      score=r.rows.length>1 ? (r.ac===null?'Up to '+r.total+' dmg':r.hits+(r.hits===1?' hit · ':' hits · ')+r.total+' dmg')
        : statusOf(first)+' '+first.hit.total+' · '+damage;
    }
    return '<div class="entry"><button data-view="'+i+'"><span><small>'+esc(source)+tag+' · '+esc(time)+'</small><b>'+esc(action.name)+label+'</b></span><strong class="'+(r.attack?'attackScore':'')+'">'+score+'</strong></button><button class="square" data-again="'+i+'" title="Roll again" aria-label="Reroll '+esc(action.name)+'">'+icon('replay')+'</button></div>';
  }).join('')||'<div class="empty"><div class="quill">'+icon('scroll')+icon('spark')+'</div><h3>No rolls yet</h3><p>Roll a die or choose an action<br>to see your results here.</p></div>';
  $('history').scrollTop=0;
}
$('history').onclick=e=>{
  const b=e.target.closest('button');
  if(!b) return;
  if(b.hasAttribute('data-view')) details(history[b.dataset.view]);
  else {const {action,options,source}=history[b.dataset.again];roll(action,options,source);}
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
  const sub=[source,r.mode,r.attack&&r.ac!=null?'AC '+r.ac:'',r.type,r.detail].filter(Boolean).map(esc).join(' · ');
  openPanel(r.name,'<p>'+sub+'</p><div class="summary">'+summary(r)+'</div>'+
    (r.attack&&r.ac===null?'<p>Without a target AC, only natural 1s and 20s resolve automatically. Misses are excluded from totals.</p>':'')+
    (r.crits?'<p>'+r.crits+' critical hit'+(r.crits>1?'s':'')+' · Damage dice doubled.</p>':'')+
    '<div id="rowList"></div><div class="line footer"><span id="pages"></span><button id="again" class="gold">'+icon('replay')+'Roll again</button></div>','wide');
  function page(index) {
    const from=index*25;
    const canNext=from+25<r.rows.length;
    $('rowList').innerHTML=r.rows.slice(from,from+25).map(row=>{
      const title='#'+row.unit+(r.repeat>1?'.'+row.swing:'');
      const dmg=r.attack?(row.lands===false?'<s>'+row.value.total+'</s>':row.value.total)+' dmg':row.value.total;
      const half=r.half?' · Half '+Math.floor(row.value.total/2):'';
      return '<div class="resultRow"><b>'+title+'</b><div>'+(r.attack?'<div><strong>'+statusOf(row)+' '+row.hit.total+'</strong> '+breakdown(row.hit)+'</div>':'')+'<div><strong>'+dmg+half+'</strong> '+breakdown(row.value)+'</div></div></div>';
    }).join('');
    $('pages').innerHTML=r.rows.length<=25?'':'<button id="prev" aria-label="Previous page" '+(!index?'disabled':'')+'>'+icon('back')+'</button>'+(index+1)+' / '+Math.ceil(r.rows.length/25)+'<button id="next" aria-label="Next page" '+(!canNext?'disabled':'')+'>'+icon('chevron')+'</button>';
    if($('prev')) { $('prev').onclick=()=>page(index-1); $('next').onclick=()=>page(index+1); }
    modal.scrollTop=0;
  }
  page(0);
  $('again').onclick=()=>{modal.close();roll(action,options,source);};
}

function download(list) {
  const blob=new Blob([JSON.stringify({version:1,profiles:list},null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='realm-dice-profiles.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function switcher() {
  openPanel('Profiles','<div class="line"><label class="search">'+icon('search')+'<input type="search" aria-label="Search profiles" id="query" autofocus placeholder="Find a character or NPC"></label><button id="create" class="gold">'+icon('plus')+'New</button></div>'+
    '<div id="roster"></div><div class="line footer"><button id="import" class="ghost">'+icon('upload')+'Import</button><button id="export" class="ghost">'+icon('download')+'Export all</button></div><input type="file" hidden accept=".json,application/json" id="file"><p class="hint">Profiles are stored in this browser. Export a backup to transfer them to another device. Imports add profiles.</p><p role="alert" id="error"></p>');
  function filter() {
    const q=$('query').value.trim().toLowerCase();
    $('roster').innerHTML=profiles.map((p,i)=>(p.name+' '+p.role).toLowerCase().includes(q)?
      '<div class="line person"><button class="choose" data-index="'+i+'">'+identity(p)+(i===active?icon('check'):'')+'</button><button class="square" data-edit="'+i+'" aria-label="Edit '+esc(p.name)+'">'+icon('pencil')+'</button></div>':'').join('')||'<p>No matching profiles.</p>';
  }
  filter();
  $('query').oninput=filter;
  $('query').onkeydown=e=>{
    if(e.key==='Enter') {e.preventDefault();$('roster').querySelector('[data-index]')?.click();}
  };
  $('roster').onclick=e=>{
    const b=e.target.closest('button');
    if(!b) return;
    if(b.dataset.index!=null) select(+b.dataset.index);
    else editProfile(+b.dataset.edit);
  };
  $('create').onclick=()=>editProfile(-1);
  $('export').onclick=()=>download(profiles);
  $('import').onclick=()=>$('file').click();
  $('file').onchange=async e=>{
    const input=e.target, file=input.files[0], error=$('error');
    if(!file) return;
    try {
      if(file.size>5*1024*1024) throw Error('Import a JSON file up to 5 MB.');
      const data=Profiles.unpack(JSON.parse(await file.text()));
      if(!input.isConnected||!modal.open) return;
      if(profiles.length+data.length>500) throw Error('This would exceed 500 profiles.');
      const start=profiles.length;
      profiles=profiles.concat(data);
      select(start,true);
    } catch(err) {error.textContent=err instanceof SyntaxError?'Choose a valid JSON profile file.':err.message;}
    input.value='';
  };
}
function editProfile(index,add=false,copy=null) {
  const existing=index>=0;
  const p=copy|| (existing?structuredClone(profiles[index]):Profiles.blank());
  const field=(label,id,value,limit,required=false)=>'<label>'+label+'<input name="'+id+'" maxlength="'+limit+'" value="'+esc(value)+'" '+(required?'required':'')+'></label>';
  const num=(label,id,v,min,max,optional=false)=>'<label>'+label+'<input type="number" name="'+id+'" value="'+esc(v)+'" min="'+min+'" max="'+max+'" '+(optional?'placeholder="—"':'required')+'></label>';
  const toggle=(label,id,on)=>'<label class="flag"><input type="checkbox" name="'+id+'" '+(on?'checked':'')+'>'+label+'</label>';
  const options=(values,v)=>values.map((s,i)=>'<option value="'+i+'" '+(i===v?'selected':'')+'>'+esc(s)+'</option>').join('');
  const available=Profiles.actions(p);
  openPanel(existing?'Edit profile':'New profile',
    '<form id="editor"><div class="grid">'+field('Name','name',p.name,60,true)+field('Role','role',p.role,60)+'</div>'+
    '<div class="avatars">'+Profiles.avatars.map(a=>'<label title="'+a+'"><input type="radio" name="avatar" aria-label="'+a+'" value="'+a+'" '+(p.avatar===a?'checked':'')+'>'+icon(a)+'</label>').join('')+'</div>'+
    '<div class="grid four">'+num('AC','ac',p.ac,0,999,true)+num('HP','hp',p.hp,0,9999999,true)+num('Proficiency','proficiency',p.proficiency,0,99)+num('Initiative','initiative',p.initiative,-999,999,true)+'</div>'+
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
    box.className='editRoll';
    const keys=['roll','attack',...Object.keys(available)];
    const kind=r.key||(r.hit!=null?'attack':'roll');
    box.innerHTML='<summary></summary><div class="line"><label>Type<select name="'+id+'kind">'+
      options(['Dice roll','Attack',...Object.values(available).map(a=>a.name)],keys.indexOf(kind))+'</select></label>'+
      '<button type="button" class="square" aria-label="Remove action">'+icon('trash')+'</button></div>'+
      '<div class="customFields"><div class="grid">'+field('Action name',id+'name',r.name,60,true)+'<label>Icon<select name="'+id+'icon">'+options(Profiles.symbols,Profiles.symbols.indexOf(r.icon||'die'))+'</select></label></div>'+
      '<div class="grid combatFields">'+num('To hit bonus',id+'hit',r.hit??0,-999,999)+num('Attacks per unit',id+'repeat',r.repeat??1,1,10)+'</div>'+
      '<div class="grid">'+field('Dice formula',id+'formula',r.formula||'1d20',160,true)+field('Damage type',id+'type',r.type,32)+'</div>'+
      field('Effect or reminder',id+'detail',r.detail,140)+toggle('Show half damage',id+'half',r.half)+'</div>';
    $('custom').append(box);
    const type=()=>keys[+el(id+'kind').value];
    items.set(id,{box,type});
    function update() {
      const action=type(), basic=!!available[action];
      box.querySelector('summary').textContent=basic?available[action].name:el(id+'name').value||'New action';
      for (const [cls,hide] of [['.customFields',basic],['.combatFields',action!=='attack']]) {
        const div=box.querySelector(cls);
        div.hidden=hide;
        div.querySelectorAll('input,select').forEach(f=>f.disabled=hide);
      }
    }
    update();
    el(id+'kind').onchange=update;
    el(id+'name').oninput=update;
    box.querySelector('button').onclick=()=>{box.remove();items.delete(id);};
    if(expand) {
      box.open=true;
      el(id+'name').focus();
      box.scrollIntoView({block:'center'});
    }
  }
  p.rolls.forEach(r=>addRow(r));
  $('more').onclick=()=>addRow(undefined,true);
  if(add) addRow(undefined,true);
  else if(!existing) el('name').focus();
  function read() {
    const rolls=[];
    for(const [id,{box,type}] of items) {
      const key=type();
      if(available[key]) {rolls.push({key});continue;}
      const val=k=>el(id+k).value;
      try {
        const formula=Dice.format(Dice.parse(val('formula')));
        if(formula.length>160) throw Error('Shorten the dice formula.');
        if(!val('name').trim()) throw Error('Give the action a name.');
        const r={name:val('name'),formula,icon:Profiles.symbols[+val('icon')],type:val('type'),detail:val('detail'),half:el(id+'half').checked};
        if(key==='attack') {r.hit=number(id+'hit');r.repeat=number(id+'repeat');}
        rolls.push(r);
      } catch(err) {box.open=true;el(id+'formula').focus();throw err;}
    }
    return Profiles.validate({name:el('name').value,role:el('role').value,avatar:el('avatar').value,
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
      profiles[i]=data; select(i,true);
    });
  };
  if(existing) {
    $('remove').onclick=()=>question('Delete profile?','Remove '+p.name+' from this browser?','Delete',()=>{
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
updateFormula();refresh();renderHistory();
