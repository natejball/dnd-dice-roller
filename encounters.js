'use strict';

// Profiles are templates. Only actors own mutable combat resources.
// Profile indices refer to the saved array, never to sorted or filtered views.
const Battle=((templates,dice)=>{
  const blank=()=>({folders:[],encounters:[],open:null});
  const id=()=>Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(16).padStart(8,'0')).join('');
  const create=name=>({id:id(),name,round:1,actors:[],features:[],focus:null});
  const maximum=(u,p)=>u.max??p.hp;
  const title=(u,p)=>u.alias||p.name+' #'+u.num;
  const current=(u,p)=>u.hp??maximum(u,p);
  const remaining=(u,p,i)=>Math.max(0,p.slots[i]-u.spent[i]);
  const tracked=p=>p.slots.some(Boolean);
  const lower=s=>s.trim().toLowerCase();
  const matches=(p,q)=>!q||[p.name,p.role,p.folder,...p.rolls.map(a=>a.name||'')].some(s=>lower(s).includes(lower(q)));
  function check(ok,msg='Invalid encounter backup. Check the file and try again.') {
    if(!ok) throw Error(msg);
  }
  function integer(n,min,max) {check(Number.isInteger(n)&&n>=min&&n<=max);return n;}
  function label(s,max,empty=false) {
    check(typeof s==='string'&&s.length<=max&&(empty||!!s.trim()));
    return s.trim();
  }
  function folders(book,profiles) {
    const unique=new Map();
    for(const name of [...book.folders,...profiles.map(p=>p.folder)]) if(name&&!unique.has(lower(name))) unique.set(lower(name),name);
    return [...unique.values()].sort((a,b)=>a.localeCompare(b));
  }
  function add(e,profile,n=1) {
    integer(n,1,100);
    check(e.actors.length+n<=500,'An encounter can hold up to 500 NPCs.');
    let num=e.actors.reduce((last,u)=>u.profile===profile?Math.max(last,u.num):last,0);
    const units=Array.from({length:n},()=>({id:id(),profile,num:++num,alias:'',max:null,hp:null,temp:0,
      spent:Array(9).fill(0),conditions:[],notes:''}));
    e.actors.push(...units);
    e.focus=units[0].id;
    return units;
  }
  function hp(u,p,kind,n) {
    integer(n,0,9999999);
    const max=maximum(u,p),now=current(u,p);
    if(kind==='temp') {u.temp=n;return;}
    check(max!=null,'Set max HP in the NPC tracker first.');
    if(kind==='damage') {
      const absorbed=Math.min(u.temp,n);
      u.temp-=absorbed;
      u.hp=Math.max(0,now-n+absorbed);
    } else if(kind==='heal') u.hp=Math.min(max,now+n);
    else if(kind==='set') u.hp=Math.min(n,max);
    else throw Error('Choose an HP adjustment.');
  }
  function condition(u,name,rounds=null) {
    name=label(name,60);
    if(rounds!==null) integer(rounds,1,9999);
    const i=u.conditions.findIndex(c=>lower(c.name)===lower(name));
    if(i>=0) u.conditions[i]={name,rounds};
    else {
      check(u.conditions.length<50,'Remove a condition before adding another.');
      u.conditions.push({name,rounds});
    }
  }
  function advance(e) {
    e.round++;
    const expired=[];
    for(const u of e.actors) u.conditions=u.conditions.filter(c=>{
      if(c.rounds==null||--c.rounds>0) return true;
      expired.push({id:u.id,name:c.name});
      return false;
    });
    return expired;
  }
  function slotCost(a,p,level) {
    const costs=Array(9).fill(0);
    if(!tracked(p)) return costs;
    if(a.kind==='combo') {
      for(const step of a.steps) {
        const attack=p.rolls.find(x=>x.kind==='attack'&&x.name===step.name);
        if(attack?.level) costs[attack.level-1]+=step.count;
      }
    } else if(a.level>0) costs[(level??a.level)-1]++;
    return costs;
  }
  // Preflight the entire selection. One empty caster must not spend allies' slots.
  function checkCast(units,p,costs) {
    for(const u of units) for(let i=0;i<9;i++) if(costs[i]>remaining(u,p,i))
      throw Error(title(u,p)+' needs '+costs[i]+' level '+(i+1)+' slot(s). Use ••• for casting options.');
  }
  function spend(units,p,costs) {
    checkCast(units,p,costs);
    for(const u of units) u.spent=u.spent.map((n,i)=>n+costs[i]);
  }
  function restore(u) {
    u.hp=null;u.temp=0;u.conditions=[];u.spent.fill(0);
  }
  function fresh(e,name) {
    const other=structuredClone(e);
    other.id=id();other.name=name;other.round=1;
    for(const u of other.actors) {u.id=id();restore(u);}
    other.focus=other.actors[0]?.id??null;
    for(const f of other.features) {f.id=id();f.used=false;}
    return other;
  }
  function updateProfile(book,index,p,previous) {
    for(const e of book.encounters) for(const u of e.actors) if(u.profile===index) {
      const max=maximum(u,p);
      if(max==null) u.max=previous?.hp??u.hp;
      else if(u.hp!=null) u.hp=Math.min(u.hp,max);
      u.spent=u.spent.map((n,i)=>Math.min(n,p.slots[i]));
    }
  }
  function removeProfile(book,index) {
    const linked=book.encounters.find(e=>e.actors.some(u=>u.profile===index));
    check(!linked,'This NPC is in “'+(linked?.name||'')+'”. Remove its units there before deleting the profile.');
    for(const e of book.encounters) for(const u of e.actors) if(u.profile>index) u.profile--;
  }
  function feature(raw) {
    check(['environ','other'].includes(raw.kind)&&['roll','auto','save'].includes(raw.effect));
    const f={id:raw.id,kind:raw.kind,name:label(raw.name,80),notes:label(raw.notes,1500,true),used:!!raw.used,
      formula:label(raw.formula,160,true),type:label(raw.type,32,true),effect:raw.effect};
    if(f.formula) dice.parse(f.formula,f.effect!=='roll');
    if(f.effect==='save') {
      check(templates.stats.includes(raw.save)&&['half','none','full'].includes(raw.onSave));
      Object.assign(f,{save:raw.save,dc:integer(raw.dc,0,999),onSave:raw.onSave});
    }
    return f;
  }
  function unpack(payload) {
    const profiles=templates.unpack(payload),book=blank();
    if(payload?.version!==3) return {profiles,book};
    const b=payload.book,seen=new Set();
    const identity=v=>{
      check(typeof v==='string'&&/^[a-f0-9]{24}$/.test(v)&&!seen.has(v));
      seen.add(v);return v;
    };
    const optional=n=>n===null?null:integer(n,0,9999999);
    check(b&&Array.isArray(b.folders)&&Array.isArray(b.encounters));
    book.folders=b.folders.map(s=>label(s,60));
    book.encounters=b.encounters.map(input=>{
      check(Array.isArray(input.actors)&&input.actors.length<=500&&Array.isArray(input.features));
      const e={id:identity(input.id),name:label(input.name,80),round:integer(input.round,1,Number.MAX_SAFE_INTEGER)};
      e.actors=input.actors.map(a=>{
        check(Array.isArray(a.spent)&&a.spent.length===9&&Array.isArray(a.conditions)&&a.conditions.length<=50);
        const profile=integer(a.profile,0,profiles.length-1),p=profiles[profile];
        const u={profile,id:identity(a.id),num:integer(a.num,1,Number.MAX_SAFE_INTEGER),alias:label(a.alias,60,true),
          max:optional(a.max),hp:optional(a.hp),temp:integer(a.temp,0,9999999),notes:label(a.notes,800,true),
          spent:a.spent.map((s,i)=>integer(s,0,p.slots[i])),conditions:[]};
        check(u.hp==null||maximum(u,p)!=null&&u.hp<=maximum(u,p));
        for(const c of a.conditions) condition(u,c.name,c.rounds);
        return u;
      });
      e.features=input.features.map(f=>({...feature(f),id:identity(f.id)}));
      e.focus=e.actors.some(u=>u.id===input.focus)?input.focus:e.actors[0]?.id??null;
      return e;
    });
    book.open=book.encounters.some(e=>e.id===b.open)?b.open:null;
    return {profiles,book};
  }
  function merge(book,profiles,backup) {
    const other=unpack(backup);
    check(profiles.length+other.profiles.length<=500,'This would exceed 500 profiles.');
    const incoming=other.book.encounters;
    for(const e of incoming) {
      e.id=id();
      for(const u of e.actors) {
        const focus=u.id===e.focus;
        u.id=id();u.profile+=profiles.length;
        if(focus) e.focus=u.id;
      }
      for(const f of e.features) f.id=id();
    }
    profiles.push(...other.profiles);
    book.encounters.push(...incoming);
    book.folders=folders({folders:book.folders.concat(other.book.folders)},profiles);
    return incoming;
  }
  return {blank,id,create,maximum,title,current,remaining,tracked,lower,matches,folders,add,hp,condition,advance,
    slotCost,checkCast,spend,restore,fresh,updateProfile,removeProfile,feature,unpack,merge};
})(typeof module==='object'?require('./profiles'):Profiles,typeof module==='object'?require('./dice'):Dice);
if(typeof module==='object') module.exports=Battle;
