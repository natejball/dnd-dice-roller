'use strict';

// An additive DM prep file can reference profiles by folder and name.
// Build and validate all additions before changing anything in the workspace.
const Prep=((templates,battle,combat)=>{
  const format='realm-dice-prep-v1';
  function check(ok,message) {if(!ok) throw Error(message);}
  function keys(value,allowed,where) {
    check(value&&typeof value==='object'&&!Array.isArray(value),'Expected an object in '+where+'.');
    for(const k of Object.keys(value)) check(allowed.includes(k),'Unknown field “'+k+'” in '+where+'.');
  }
  function nameOf(s) {
    check(typeof s==='string'&&s.trim(),'Enter a name for each profile, encounter and group.');
    return s.trim();
  }
  function location(p) {
    check(p.folder==null||typeof p.folder==='string','Folder must be text.');
    return JSON.stringify([battle.lower(p.folder||''),battle.lower(nameOf(p.name))]);
  }
  function normalize(raw) {
    const p=templates.validate(raw);
    keys(raw,Object.keys(p),'profile '+p.name);
    for(const [i,a] of p.rolls.entries()) {
      const item=raw.rolls?.[i]||a;
      keys(item,Object.keys(a).concat(['half']),p.name+' / '+(a.name||a.key));
      if(a.key) continue;
      if(a.kind==='combo') {
        item.steps.forEach(s=>keys(s,['name','count'],a.name));
        continue;
      }
      if(a.kind==='roll') check(!a.extra.length,'Use a damage action for extra components.');
      item.extra?.forEach((d,j)=>keys(d,Object.keys(a.extra[j]),a.name));
      for(const slot of a.level?[a.level,9]:[undefined]) combat.compile(a,{profile:p,slot});
    }
    return p;
  }
  function plan(data,profiles=[],book=battle.blank()) {
    check(data?.format===format,'Choose a Realm Dice prep file.');
    keys(data,['format','profiles','encounters'],'prep file');
    const list=data.profiles??[],encounters=data.encounters??[];
    check(Array.isArray(list)&&Array.isArray(encounters)&&(list.length||encounters.length),'Include profiles or encounters.');
    const all=profiles.slice(),fresh=[],declared=new Set(),referenced=new Set(),lookup=new Map();
    function remember(p,i) {
      const key=location(p);
      lookup.set(key,lookup.has(key)?-1:i);
    }
    all.forEach(remember);
    function find(ref) {
      const i=lookup.get(location(ref));
      check(i!==-1,'Multiple profiles match “'+ref.name+'”. Give them distinct folders or names.');
      return i;
    }
    for(const raw of list) {
      const p=normalize(raw),key=location(p),i=find(p);
      check(!declared.has(key),'Duplicate profile in file · '+p.name);
      declared.add(key);
      if(i==null) {
        remember(p,all.length);all.push(p);
      } else {
        check(templates.sameTemplate(all[i],p),'Different stats already exist for “'+p.name+'”. Use a new name or folder, or reference the saved profile.');
        referenced.add(i);
      }
    }
    check(all.length<=500,'This would exceed 500 profiles.');
    const used=new Set(book.encounters.map(e=>battle.lower(e.name)));
    for(const entry of encounters) {
      keys(entry,['name','groups','features'],'encounter');
      const name=nameOf(entry.name);
      check(name.length<=80,'Shorten the encounter name.');
      check(!used.has(battle.lower(name)),'Encounter “'+name+'” already exists. Rename the new encounter to keep both.');
      used.add(battle.lower(name));
      const e=battle.create(name),groups=entry.groups??[],features=entry.features??[];
      check(Array.isArray(groups)&&Array.isArray(features)&&(groups.length||features.length),'Include groups or features in '+name+'.');
      for(const group of groups) {
        keys(group,['folder','name','count','alias','hp','max','temp','conditions','notes'],'group');
        const i=find(group);
        check(i!=null,'Missing profile “'+group.name+'”. Check its folder or include the profile.');
        if(i<profiles.length) referenced.add(i);
        const count=group.count??1;
        check(Number.isInteger(count)&&count>=1&&count<=100,'Use 1–100 copies per group.');
        check(!group.alias||count===1,'Give individual aliases to groups of one.');
        for(const u of battle.add(e,i,count)) {
          for(const field of ['alias','hp','max','temp','notes']) if(group[field]!=null) u[field]=group[field];
          check(group.conditions==null||Array.isArray(group.conditions),'Conditions must be a list.');
          for(const c of group.conditions||[]) {
            keys(c,['name','rounds'],'condition');
            battle.condition(u,c.name,c.rounds??null);
          }
        }
      }
      for(const f of features) {
        keys(f,['kind','name','notes','effect','formula','type','save','dc','onSave'],'feature');
        check(!f.formula||f.effect,'Specify roll, auto or save for each rollable feature.');
        check(f.effect==='save'||!(f.save||f.dc!=null||f.onSave),'Use the save effect for a target save.');
        const feature=battle.feature({notes:'',formula:'',type:'',effect:'roll',...f,id:battle.id()});
        check(feature.effect==='roll'||feature.formula,'Enter a damage amount for '+feature.name+'.');
        e.features.push(feature);
      }
      e.focus=e.actors[0]?.id??null;
      fresh.push(e);
    }
    const verified=battle.unpack({version:3,profiles:all.length?all:[templates.starter()],book:{folders:[],encounters:fresh,open:null}});
    return {profiles:verified.profiles.slice(profiles.length,all.length),encounters:verified.book.encounters,reused:referenced.size};
  }
  return {format,plan};
})(typeof module==='object'?require('./profiles'):Profiles,typeof module==='object'?require('./encounters'):Battle,typeof module==='object'?require('./combat'):Combat);
if(typeof module==='object') module.exports=Prep;
