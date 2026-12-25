'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const Profiles=require('../profiles');
const Battle=require('../encounters');
const Prep=require('../prep');
const spellblade=require('../spellblade');
const example=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'../AGENTS.md'),'utf8').split('```json')[1].split('```')[0]);
test('the agent example creates two independent casters and two features',()=>{
  const {profiles,encounters:[e]}=Prep.plan(example());
  assert.equal(profiles.length,1);assert.equal(e.actors.length,2);
  assert.deepEqual(e.features.map(f=>f.kind),['environ','other']);
  Battle.hp(e.actors[0],profiles[0],'damage',4);
  assert.equal(Battle.current(e.actors[1],profiles[0]),44);
  assert.equal(e.focus,e.actors[0].id);
});
test('reuse an exact match or an existing reference without altering existing data',()=>{
  const {profiles,encounters}=Prep.plan(example());
  const book={...Battle.blank(),encounters};
  const saved=structuredClone({book,profiles});
  const next=example();next.encounters[0].name='A different yard';
  const plan=Prep.plan(next,profiles,book);
  assert.equal(plan.reused,1);assert.equal(plan.profiles.length,0);
  delete next.profiles;
  Object.assign(next.encounters[0].groups[0],{folder:'TESTING PROFILES',count:1,alias:'Scout',hp:11,temp:4,conditions:[{name:'Prone'}]});
  const unit=Prep.plan(next,profiles,book).encounters[0].actors[0];
  assert.equal(unit.profile,0);
  assert.deepEqual([unit.hp,unit.temp,unit.conditions[0].name],[11,4,'Prone']);
  assert.deepEqual({book,profiles},saved);
});
test('deferred errors, conflicts and duplicate encounters cannot partially apply a file',()=>{
  const {profiles,encounters}=Prep.plan(example());
  const book={...Battle.blank(),encounters};
  const before=structuredClone({profiles,book});
  assert.throws(()=>Prep.plan(example(),profiles,book),/already exists/);
  assert.throws(()=>Prep.plan(example(),[...profiles,...profiles]),/Multiple profiles/);
  for(const edit of [x=>x.profiles[0].hp++,x=>x.profiles[0].armor=2,x=>x.encounters[0].groups[0].hp=400,
    x=>x.encounters[0].groups[0].name='Missing',x=>x.encounters[0].groups[0].count=0,
    x=>x.encounters[0].features[0].formula='1d0',x=>x.profiles.push(x.profiles[0])]) {
    const data=example();data.encounters[0].name='New';edit(data);
    assert.throws(()=>Prep.plan(data,profiles,book));
    assert.deepEqual({profiles,book},before);
  }
});
test('profiles alone, features alone and shared profile references are accepted',()=>{
  const data=example();
  const p=Prep.plan({format:Prep.format,profiles:data.profiles});
  assert.equal(p.profiles.length,1);
  const features=Prep.plan({format:Prep.format,encounters:[{name:'Bridge',features:data.encounters[0].features}]});
  assert.equal(features.profiles.length,0);
  data.encounters.push({...data.encounters[0],name:'Training 2'});
  assert.equal(Prep.plan(data).profiles.length,1);
});
test('only pristine, unfiled starter templates move to Testing Profiles',()=>{
  const original=[Profiles.validate(Profiles.starter()),Profiles.validate(Profiles.example()),spellblade()];
  assert.ok(original.every(p=>p.folder==='Testing Profiles'));
  const unfiled=original.map(p=>({...p,folder:''}));
  const edited={...unfiled[1],hp:13},named={...unfiled[2],folder:'Already filed'};
  const legacy={...unfiled[2],slots:Array(9).fill(0)};
  Profiles.fileExamples([...unfiled,edited,named,legacy],spellblade());
  assert.deepEqual(unfiled,original);
  assert.equal(edited.folder,'');assert.equal(named.folder,'Already filed');
  assert.equal(legacy.folder,'Testing Profiles');assert.equal(legacy.slots[0],0);
});
