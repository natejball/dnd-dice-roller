'use strict';

// Shared presentation for one-click actions, temporary changes and past rolls.
function actionSummary(a,p) {
  const kind=Profiles.kindOf(a);
  if(kind==='combo') return a.steps.map(s=>s.count+'× '+s.name).join(' · ');
  const bits=[];
  if(a.level!=null) bits.push(a.level?'L'+a.level:'Cantrip');
  if(a.repeat>1) bits.push('×'+a.repeat);
  if(kind==='attack') bits.push(Profiles.signed(Profiles.hitBonus(p,a))+(a.hitExtra?' '+signedFormula(a.hitExtra):'')+' hit');
  if(a.save) bits.push(a.save+' DC '+Profiles.saveDC(p,a));
  if(kind==='auto') bits.push('Auto');
  const terms=Dice.parse(a.formula,true);
  const mod=terms.reduce((sum,t)=>sum+t.sign*(t.value||0),Profiles.modifier(p,a.stat));
  const base=Dice.format(terms.filter(t=>t.sides));
  const quantity=base?base+(mod?Profiles.signed(mod):''):String(mod);
  bits.push(quantity+(a.type?' '+a.type:kind==='heal'?' healing':kind==='temp'?' temp HP':''));
  if(a.extra?.length) bits.push([...new Set(a.extra.map(d=>d.type||d.formula))].join(' + '));
  return bits.join(' · ');
}
function signedFormula(f) {return /^[+−-]/.test(f)?f:'+'+f;}
function actionRow(a,i,p,casters) {
  const name=esc(a.name),symbol='<span class="symbol '+a.icon+'">'+icon(a.icon)+'</span>';
  if(a.bonus!=null) return '<button class="action" data-roll="'+i+'">'+symbol+'<span>'+name+'</span><small>'+Profiles.signed(a.bonus)+'</small></button>';
  const left=casters.length&&a.level>0?Math.min(...casters.map(u=>Battle.remaining(u,p,a.level-1))):null;
  const slot=left==null?'':'<span class="levelLeft '+(!left?'depleted':'')+'">'+left+' left</span>';
  const sub=esc(actionSummary(a,p));
  return '<div class="actionLine"><button class="action rich" data-roll="'+i+'" title="'+name+' · '+sub+' '+esc(a.detail)+'">'+symbol+
    '<span class="actionText"><b>'+slot+name+'</b><small>'+sub+'</small></span></button>'+
    '<button class="square optionButton" data-options="'+i+'" title="Roll options" aria-label="Roll options for '+name+'">•••</button></div>';
}
function effectUnit(r) {
  if(r.kind==='temp') return 'temp HP';
  if(r.kind==='heal') return 'healing';
  if(r.kind==='roll') return '';
  return 'dmg';
}
function rowAmounts(r) {return r.total+(r.pending?' / '+r.savedTotal:'');}
function historyScore(r) {
  if(r.kind==='roll') return r.total+(r.half?' · Half '+Math.floor(r.total/2):'');
  const first=r.rows[0];
  let head='';
  if(r.attack) {
    if(r.rows.length>1) head=r.unresolved?'Potential':r.hits+'/'+r.rows.length+' hits';
    else head=statusOf(first)+' '+first.hit.total;
  }
  if(r.kind==='save') head=r.save+' DC '+r.dc;
  if(r.pending) head+=(head?' · ':'')+'Fail / save';
  if(!r.pending&&first.save&&r.rows.length===1&&first.passed!=null) head+=(head?' · ':'')+(first.passed?'Saved':'Failed');
  const count=rowAmounts(r)+' '+effectUnit(r);
  const tags=r.types.filter(t=>t.type!=='Untyped').map(x=>
    (r.types.length>1?x.amount+(r.pending&&x.amount!==x.saved?'/'+x.saved:'')+' ':'')+x.type);
  return (head?esc(head)+' · ':'')+count+(tags.length?'<small>'+esc(tags.join(' · '))+'</small>':'');
}
function rollOptions(a,opts,source) {
  const p=opts.profile,kind=Profiles.kindOf(a),combo=kind==='combo',attack=combo||kind==='attack';
  const list=Combat.sequence(a,p),damage=attack||kind==='auto'||kind==='save';
  const types=new Map(),saves=new Set();
  for(const item of list) {
    for(const d of Combat.components(item)) types.set(Combat.keyOf(d.type),d.type||'Untyped');
    if(item.save) saves.add(item.save+' DC '+Profiles.saveDC(p,item));
  }
  const levels=[];
  if(a.level>0) for(let i=a.level;i<=9;i++) {
    const strikes=a.repeat+(i-a.level)*a.upRepeat;
    levels.push('<option value="'+i+'">Level '+i+(strikes>1?' · '+strikes+' rolls':'')+'</option>');
  }
  const extras=[...new Set(list.flatMap(item=>item.extra||[]))],excluded=new Set();
  const modifiers=()=>({profile:p,slot:$('slot')?Number($('slot').value):undefined,
    hitMod:$('hitMod')?.value.trim(),damageMod:$('damageMod').value.trim()});
  const preview=()=>list.map((item,i)=>{
    if(list.indexOf(item)!==i) return '';
    const cast=Combat.compile(item,modifiers(),combo);
    const count=combo?list.filter(x=>x===item).length:cast.repeat;
    const header=[count>1?count+'×':'',item.name,item.origin,cast.strike?Dice.format(cast.strike)+' to hit':'',item.save?item.save+' DC '+cast.dc:''].filter(Boolean);
    return '<div class="planBlock"><b>'+esc(header.join(' · '))+'</b>'+
      cast.parts.map((part,j)=>{
        const label=esc(Dice.format(part.terms))+' '+esc(part.type||effectUnit({kind:item.kind}))+
          (part.trigger==='crit'?' · critical only':part.trigger==='once'?' · first hit':part.trigger==='miss'?' · miss only':'')+
          (item.save&&part.onSave!=='full'?' · '+(part.onSave==='half'?'half':'none')+' on save':'')+
          (cast.attack&&part.double===false&&part.trigger!=='crit'?' · never doubled':'');
        if(!j) return '<div>'+label+'</div>';
        const original=item.extra[j-1];
        return '<label class="flag"><input type="checkbox" data-extra="'+extras.indexOf(original)+'" '+
          (excluded.has(original)?'':'checked')+'><span>'+label+'</span></label>';
      }).join('')+
      (item.detail?'<p>'+esc(item.detail)+'</p>':'')+'</div>';
  }).join('');
  const defenseRows=[...types.values()].map((type,i)=>'<label>'+esc(type)+'<select id="def'+i+'"><option value="normal">Normal</option><option value="resist">Resistant · ½</option><option value="immune">Immune · 0</option><option value="vulnerable">Vulnerable · ×2</option></select></label>').join('');
  openPanel(a.name,'<form id="tuning"><div id="previewAction"></div>'+
    '<div class="grid">'+(levels.length?'<label>Cast at<select id="slot">'+levels.join('')+'</select></label>':'')+
    (attack?'<label>Temporary to hit<input id="hitMod" placeholder="+2 or -1d4" maxlength="160"></label>'+
      '<label>Critical hits<select id="critMode"><option value="default">As written</option>'+
      '<option value="onHit" '+(opts.ac==null?'disabled':'')+'>Every hit'+(opts.ac==null?' (set AC)':'')+'</option>'+
      '<option value="never">Treat as normal hits</option></select></label>':'')+
    '<label>'+(damage?'Extra base damage':'Temporary modifier')+'<input id="damageMod" placeholder="+3 or +1d6" maxlength="160"></label></div>'+
    (saves.size?'<h4>Target save · '+esc([...saves].join(', '))+'</h4><div class="grid">'+
      '<label>Resolution<select id="saveMethod"><option value="both">Show both outcomes</option><option value="roll">Roll with a bonus</option><option value="manual">Use a rolled total</option></select></label>'+
      '<label id="saveNumber" hidden><span>Save bonus</span><input type="number" id="saveInput" min="-999" max="999" value="0"></label>'+
      '<label id="saveModeField" hidden>Save mode<select id="saveMode"><option value="normal">Normal</option><option value="advantage">Advantage</option><option value="disadvantage">Disadvantage</option></select></label></div>':'')+
    (damage?'<h4>Target defenses</h4><div class="grid">'+defenseRows+'</div>':'')+
    castingControls(a,opts)+'<p class="hint">Changes apply to this roll and its rerolls. '+(attack?'Attack bonuses apply to each strike. Extra damage uses each strike’s first damage type.':'')+'</p>'+
    '<p id="optError" role="alert"></p><div class="line footer"><span>'+opts.count+' unit'+(opts.count===1?'':'s')+(attack?' · '+opts.mode+(opts.ac!=null?' · AC '+opts.ac:''):'')+'</span><button class="gold" type="submit">'+icon('die')+'Roll</button></div></form>','wide');
  const redraw=()=>{
    try {$('previewAction').innerHTML=preview();castingHint(a,opts);$('optError').textContent='';}
    catch(err) {$('optError').textContent=err.message;}
  };
  redraw();
  if($('slot')) $('slot').onchange=redraw;
  if($('hitMod')) $('hitMod').oninput=redraw;
  $('damageMod').oninput=redraw;
  $('previewAction').onchange=e=>{
    const d=extras[e.target.dataset.extra];
    if(e.target.checked) excluded.delete(d);else excluded.add(d);
  };
  if(saves.size) $('saveMethod').onchange=()=>{
    const method=$('saveMethod').value;
    $('saveNumber').hidden=method==='both';
    $('saveInput').required=method!=='both';
    $('saveInput').disabled=method==='both';
    $('saveNumber').querySelector('span').textContent=method==='roll'?'Save bonus':'Save total';
    $('saveModeField').hidden=method!=='roll';
  };
  $('tuning').onsubmit=e=>{
    e.preventDefault();
    const options={...opts,...modifiers(),excluded,critMode:$('critMode')?.value};
    options.freeCast=$('freeCast')?.checked===true;
    if(damage) options.defenses=Object.fromEntries([...types.keys()].map((key,i)=>[key,$('def'+i).value]));
    if(saves.size&&$('saveMethod').value==='roll') {
      options.saveBonus=$('saveInput').valueAsNumber;
      options.saveMode=$('saveMode').value;
    } else if(saves.size&&$('saveMethod').value==='manual') options.saveTotal=$('saveInput').valueAsNumber;
    try {
      for(const item of list) Combat.compile(item,options,combo);
      prepareCast(a,options);
    } catch(err) {$('optError').textContent=err.message;return;}
    modal.close();
    roll(a,options,source);
  };
}
function resultHeader(r,source,options) {
  const sub=[source,r.slotNote,r.level!=null?(r.level?'Level '+r.level:'Cantrip'):'',r.origin,
    r.attack||r.kind==='roll'?r.mode:'',r.ac!=null?'AC '+r.ac:'',r.save?r.save+' DC '+r.dc:'',
    options.critMode==='never'?'Critical hits disabled':options.critMode==='onHit'?'Every hit critical':'',
    options.excluded?.size?options.excluded.size+' optional effects off':''].filter(Boolean);
  const tags=['roll','heal','temp'].includes(r.kind)?'':r.types.map(x=>'<span class="typePill">'+esc(x.type)+' <b>'+x.amount+(r.pending?' / '+x.saved:'')+'</b></span>').join('');
  return '<p class="subline">'+esc(sub.join(' · '))+'</p><div class="summary">'+summary(r)+'</div>'+
    (tags?'<div class="pills">'+tags+'</div>':'')+
    (r.pending?'<p class="hint">Amounts show failed save / successful save.</p>':'')+
    (r.unresolved?'<p class="hint">Potential damage assumes unresolved attacks hit. Enter AC to resolve them.</p>':'')+
    (r.crits?'<p class="hint">'+r.crits+' critical hit'+(r.crits>1?'s':'')+' · Eligible dice doubled.</p>':'')+
    (r.detail?'<p class="reminderText">'+esc(r.detail)+'</p>':'');
}
function resultRow(row,r) {
  const title='#'+row.unit+(r.repeat>1?'.'+row.swing:'');
  const out=[];
  if(row.actor) out.push('<b>'+esc(row.actor)+'</b>');
  if(r.kind==='combo') out.push('<b>'+esc(row.name)+'</b>');
  if(row.hit) out.push('<div><strong>'+statusOf(row)+' '+row.hit.total+'</strong> '+breakdown(row.hit)+'</div>');
  if(row.save&&row.lands!==false) out.push('<div><strong>'+row.save+' DC '+row.dc+'</strong> '+
    (row.pending?'Save pending':(row.passed?'Saved':'Failed')+' '+row.saveTotal+(row.saveRoll?' · '+breakdown(row.saveRoll):''))+'</div>');
  for(const part of row.parts) {
    const flag=part.trigger==='crit'?' · crit only':part.trigger==='once'?' · first hit':part.trigger==='miss'?' · on miss':'';
    const status=part.onSave==='half'?' · half on save':part.onSave==='none'?' · none on save':'';
    const type=part.type||effectUnit(r);
    out.push('<div class="partDetail'+(!part.included?' unused':'')+'"><strong>'+part.roll.total+' '+esc(type)+'</strong> '+breakdown(part.roll)+
      (part.roll.critical&&part.roll.groups.some(g=>g.faces)?' · doubled':'')+flag+status+'</div>');
  }
  const adjusted=row.amounts.filter(x=>x.defense!=='normal');
  if(adjusted.length) out.push('<div class="applied">'+adjusted.map(x=>esc(x.type)+' '+({resist:'resistant',immune:'immune',vulnerable:'vulnerable'})[x.defense]+' · '+x.raw+' → '+x.amount).join(' / ')+'</div>');
  if(r.kind!=='roll'&&(row.parts.length>1||adjusted.length||row.save||row.lands===false||row.total!==row.parts[0].roll.total))
    out.push('<div class="subtotal">'+(row.pending?'Fail / save':'Total')+' · '+rowAmounts(row)+' '+effectUnit(r)+'</div>');
  if(r.half) out.push('<div>Half · '+Math.floor(row.total/2)+'</div>');
  if(r.kind==='combo'&&row.detail) out.push('<small>'+esc(row.detail)+'</small>');
  return '<div class="resultRow"><b>'+title+'</b><div>'+out.join('')+'</div></div>';
}
