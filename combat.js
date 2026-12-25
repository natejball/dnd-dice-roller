'use strict';

// Compile once per click. Each unit, attack, spell ray and save draws new dice.
const Combat = ((dice, profiles) => {
  const kindOf=profiles.kindOf;
  const keyOf=type=>(type||'Untyped').trim().toLowerCase();
  const components=a=>[a,...(a.extra||[])];
  const modifierTerms=s=>s?dice.parse(String(s),true):[];
  const flat=n=>n?[{value:Math.abs(n),sign:Math.sign(n)}]:[];
  const limit=(v,min,max,msg)=>{
    if(!Number.isInteger(v)||v<min||v>max) throw Error(msg);
    return v;
  };
  function sequence(action,p) {
    if(kindOf(action)!=='combo') return [action];
    return action.steps.flatMap(step=>{
      const item=p.rolls.find(a=>a.kind==='attack'&&a.name===step.name);
      if(!item) throw Error('Missing attack in multiattack.');
      return Array(step.count).fill(item);
    });
  }
  function compile(a,o,combo=false) {
    const p=o.profile||profiles.blank(),kind=kindOf(a),attack=kind==='attack';
    const level=combo?a.level:o.slot??a.level;
    const up=a.level>0?limit(level,a.level,9,'Choose a valid spell slot.')-a.level:0;
    const base=limit(a.repeat??1,1,10,'Use 1 to 10 base strikes per unit.');
    const repeat=combo?1:base+up*(a.upRepeat||0);
    let strike=null;
    if(attack) {
      const hit=profiles.hitBonus(p,a);
      limit(hit,-9999,9999,'Enter a to-hit bonus.');
      strike=[...dice.parse(profiles.check(hit)),...modifierTerms(a.hitExtra),...modifierTerms(o.hitMod)];
      if(!dice.eligible(strike)) throw Error('Use a bonus like +2 or −1d4 without another d20.');
    }
    const parts=components(a).filter((part,i)=>!i||!o.excluded?.has(part)).map((part,index)=>{
      const terms=dice.parse(part.formula,kind!=='roll');
      terms.push(...flat(profiles.modifier(p,part.stat)));
      if(up&&part.scale) {
        const scale=modifierTerms(part.scale);
        for(let i=0;i<up;i++) terms.push(...scale);
      }
      if(!index) terms.push(...modifierTerms(o.damageMod));
      return {...part,terms,trigger:part.trigger||'normal',onSave:part.onSave||'full'};
    });
    const damage=parts.flatMap(d=>d.terms);
    const numDice=terms=>terms.reduce((sum,t)=>sum+(t.n||0),0);
    if(numDice(damage)>200||numDice(strike||[])>200||damage.length+(strike?.length||0)>300)
      throw Error('Use at most 200 damage dice, 200 attack dice and 300 terms per strike.');
    return {a,kind,attack,parts,repeat,strike,level,dc:a.save?profiles.saveDC(p,a):null};
  }

  // Group by type before applying resistance. A saving throw only changes
  // the components marked half or none. A passed save can leave a weapon hit intact.
  function amounts(parts,passed,defenses) {
    const items=new Map();
    for(const part of parts) {
      const key=keyOf(part.type);
      if(!items.has(key)) items.set(key,{key,type:part.type||'Untyped',full:0,half:0});
      const x=items.get(key);
      if(passed&&part.onSave==='none') continue;
      if(passed&&part.onSave==='half') x.half+=part.roll.total;
      else x.full+=part.roll.total;
    }
    return Array.from(items.values(),item=>{
      const raw=Math.max(0,item.full+Math.floor(item.half/2));
      const defense=Object.hasOwn(defenses,item.key)?defenses[item.key]:'normal';
      const amount=defense==='immune'?0:defense==='resist'?Math.floor(raw/2):defense==='vulnerable'?raw*2:raw;
      return {type:item.type,defense,raw,amount};
    });
  }
  const sum=list=>list.reduce((n,x)=>n+x.amount,0);
  function resolve(action,options={}) {
    const {count=1,ac=null,mode='normal',draw,defenses={},saveBonus=null,saveTotal=null,saveMode='normal'}=options;
    limit(count,1,100,'Choose 1 to 100 units.');
    if(ac!=null) limit(ac,0,999,'Enter a target AC from 0 to 999 or leave it blank.');
    if(saveBonus!=null) limit(saveBonus,-999,999,'Enter a valid saving throw bonus.');
    if(saveTotal!=null) limit(saveTotal,-999,999,'Enter a valid saving throw total.');
    const kind=kindOf(action),combo=kind==='combo';
    const cache=new Map();
    const plan=sequence(action,options.profile).map(a=>{
      if(!cache.has(a)) cache.set(a,compile(a,options,combo));
      return cache.get(a);
    });
    const first=plan[0],attack=first.attack;
    const repeat=plan.reduce((n,item)=>n+item.repeat,0);
    limit(repeat,1,combo?10:100,'Too many strikes per unit.');
    limit(count*repeat,1,1000,'Reduce the unit count to roll up to 1,000 strikes at once.');
    const activeMode=attack||(kind==='roll'&&dice.eligible(first.parts[0].terms))?mode:'normal';
    const r={name:action.name,kind,detail:action.detail,half:action.half,origin:action.origin,
      mode:activeMode,attack,count,repeat,ac:attack?ac:null,rows:[],hits:0,crits:0,total:0,
      save:combo?null:first.a.save,dc:combo?null:first.dc,level:combo?null:first.level,savedTotal:0,pending:false,
      unresolved:false,types:new Map(),cost:0};
    for(let unit=1;unit<=count;unit++) {
      const used=new Set();
      let swing=0;
      for(const item of plan) for(let i=0;i<item.repeat;i++) {
        const {a,strike,parts,dc}=item;
        const hit=attack?dice.evaluate(strike,activeMode,draw):null;
        const miss=hit?.natural===1;
        const naturalCrit=!!hit&&!miss&&hit.natural>=(a.critAt??20);
        const lands=!hit?null:naturalCrit?true:miss?false:ac==null?null:hit.total>=ac;
        const crit=options.critMode!=='never'&&(naturalCrit||options.critMode==='onHit'&&lands===true);
        const row={unit,swing:++swing,hit,crit,lands,name:a.name,detail:a.detail,save:a.save,dc,parts:[]};
        const applySave=!!a.save&&lands!==false;
        for(const part of parts) {
          if(part.trigger==='crit'&&!crit) continue;
          if(part.trigger==='miss'&&lands!==false) continue;
          if(part.trigger==='once') {
            if(lands===false||used.has(part)) continue;
            used.add(part);
          }
          const double=crit&&part.double!==false&&part.trigger!=='crit';
          const roll=dice.evaluate(part.terms,kind==='roll'?activeMode:'normal',draw,double);
          const included=lands!==false||part.trigger==='miss';
          row.parts.push({roll,type:part.type,trigger:part.trigger,onSave:part.onSave,included});
          r.cost+=roll.groups.reduce((n,g)=>n+(g.faces?.length||1),0);
        }
        if(applySave&&saveBonus!=null) row.saveRoll=dice.roll(profiles.check(saveBonus),saveMode,draw);
        const rolledSave=row.saveRoll?.total??saveTotal;
        row.passed=applySave&&rolledSave!=null?rolledSave>=dc:null;
        row.saveTotal=applySave?rolledSave:null;
        row.pending=applySave&&row.passed===null;
        const included=row.parts.filter(part=>part.included);
        const adjusted=kind==='heal'||kind==='temp'||kind==='roll'?{}:defenses;
        row.amounts=amounts(included,row.passed===true,adjusted);
        row.saved=row.pending?amounts(included,true,adjusted):row.amounts;
        const base=row.parts[0].roll;
        const rolled=row.parts.reduce((n,part)=>n+(part.trigger==='miss'?0:part.roll.total),0);
        row.total=kind==='roll'?rolled:sum(row.amounts);
        row.savedTotal=kind==='roll'?rolled:sum(row.saved);
        row.value={...base,total:lands===false?Math.max(0,rolled):row.total,groups:row.parts.flatMap(d=>d.roll.groups)};
        if(crit) r.crits++;
        if(lands) r.hits++;
        if(row.pending) r.pending=true;
        if(attack&&lands===null) r.unresolved=true;
        r.total+=row.total;
        r.savedTotal+=row.savedTotal;
        r.cost+=2;
        for(const x of row.amounts) {
          const k=keyOf(x.type),t=r.types.get(k)||{type:x.type,amount:0,saved:0};
          t.amount+=x.amount;
          t.saved+=row.saved.find(v=>keyOf(v.type)===k)?.amount??0;
          r.types.set(k,t);
        }
        r.rows.push(row);
      }
    }
    r.types=Array.from(r.types.values());
    return r;
  }
  return {resolve,compile,sequence,components,keyOf};
})(typeof module==='object'?require('./dice.js'):Dice,typeof module==='object'?require('./profiles.js'):Profiles);
if(typeof module==='object') module.exports=Combat;
