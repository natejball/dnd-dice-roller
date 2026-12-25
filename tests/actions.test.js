'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Profiles=require('../profiles');
const Combat=require('../combat');
const Stage=require('../stage');
const spellblade=require('../spellblade');

const npc=spellblade();
function act(name,opts={}) {
  const profile=opts.profile||npc;
  return Combat.resolve(profile.rolls.find(a=>a.name===name),{profile,draw:()=>2,...opts});
}
function draws(...values) {
  return ()=>{assert.ok(values.length,'Too many dice');return values.shift()-1;};
}
const byType=r=>Object.fromEntries(r.types.map(x=>[x.type,[x.amount,x.saved]]));

test('v1 profiles and the full example round-trip through version 2',()=>{
  const old={name:'Legacy',rolls:[
    {name:'Smash',hit:0,formula:'d12-1',type:'Cold',repeat:2,detail:'Reach 10 feet'},
    {name:'Burst',formula:'2d6',half:true},{key:'initiative'}]};
  const [migrated]=Profiles.unpack({version:1,profiles:[old]});
  assert.equal(migrated.rolls[0].kind,'attack');
  assert.equal(migrated.rolls[0].repeat,2);
  assert.equal(migrated.rolls[1].half,true);
  assert.equal(migrated.rolls[1].kind,'roll');
  const profiles=[migrated,npc];
  assert.deepEqual(Profiles.unpack(JSON.parse(JSON.stringify({version:2,profiles}))),profiles);
});

test('ability, proficiency, equipment and temporary bonuses are separate',()=>{
  const r=act('Stormbow',{mode:'advantage',hitMod:'-2',damageMod:'+1d4',draw:draws(1,12,4,7,2,5,3),ac:25});
  assert.equal(r.rows[0].hit.total,25);
  assert.equal(r.hits,1);
  assert.deepEqual(byType(r),{Piercing:[14,14],Lightning:[8,8]});
  const profile=structuredClone(npc);
  profile.scores[1]=8;
  profile.rolls[2].proficient=false;
  assert.equal(act('Stormbow',{profile}).rows[0].hit.total,6);
  assert.equal(act('Stormbow').rows[0].hit.total,17);
  assert.equal(Profiles.hitBonus(npc,npc.rolls[1]),14);
  assert.equal(Profiles.hitBonus(npc,npc.rolls[4]),12);
});

test('expanded critical range doubles eligible dice and adds the crit rider once',()=>{
  const r=act('Sunsteel',{ac:80,draw:draws(19,1,2,3,4,5,6,7,8,3,4,10)});
  assert.equal(r.crits,1);
  assert.equal(r.hits,1);
  assert.deepEqual(byType(r),{Slashing:[18,18],Radiant:[36,36],Force:[7,7]});
  assert.equal(r.total,61);
});
test('critical overrides preserve misses and natural hits',()=>{
  assert.equal(act('Sunsteel',{ac:15,critMode:'onHit'}).crits,1);
  assert.equal(act('Sunsteel',{ac:15,critMode:'onHit',draw:()=>0}).hits,0);
  const ordinary=act('Sunsteel',{ac:80,critMode:'never',draw:draws(20,1,2,4,5,6)});
  assert.equal(ordinary.hits,1);
  assert.equal(ordinary.crits,0);
  assert.equal(ordinary.total,26);
});
test('a secondary Constitution save halves poison only and poison does not crit',()=>{
  const r=act('Venom dirk',{draw:draws(20,2,3,2,3,3,5)});
  assert.deepEqual(byType(r),{Piercing:[9,9],Poison:[13,6]});
  assert.equal(r.total,22);
  assert.equal(r.savedTotal,15);
  assert.ok(r.pending);
  const saved=act('Venom dirk',{ac:10,saveTotal:18,defenses:{poison:'resist',piercing:'vulnerable'}});
  assert.deepEqual(byType(saved),{Piercing:[14,14],Poison:[3,3]});
  assert.equal(saved.pending,false);
  assert.equal(saved.total,17);
});
test('a missed weapon skips its target save and can deal flat miss damage',()=>{
  const profile=structuredClone(npc);
  profile.rolls[3].extra.push({trigger:'miss',formula:'0',stat:'PB',type:'Piercing'});
  const r=act('Venom dirk',{profile,saveBonus:6,ac:99,draw:draws(10,3,1,1,1,1)});
  assert.equal(r.total,6);
  assert.equal(r.hits,0);
  assert.equal(r.pending,false);
  assert.equal(r.rows[0].saveRoll,undefined);
  assert.deepEqual(byType(r),{Piercing:[6,6]});
});
test('mixed multiattacks share a first-hit component per attacker, even after a miss',()=>{
  const r=act('Twinblade assault',{count:2,ac:16});
  assert.equal(r.rows.length,6);
  assert.deepEqual(r.rows.map(x=>x.name),['Sunsteel','Sunsteel','Venom dirk','Sunsteel','Sunsteel','Venom dirk']);
  assert.deepEqual(r.rows.map(x=>x.parts.length),[3,2,2,3,2,2]);
  assert.equal(r.hits,4);
  assert.equal(r.total,86);
  assert.equal(r.pending,false);
  const retry=act('Twinblade assault',{ac:16,draw:draws(1,2,2,2,2, 4,3,3,3,3,6, 3,1,2,2,2,2)});
  assert.equal(retry.hits,1);
  assert.equal(retry.total,26);
  assert.deepEqual(byType(retry).Force,[6,6]);
});
test('an optional component can be disabled for the entire roll without changing the profile',()=>{
  const excluded=new Set([npc.rolls[1].extra[1]]);
  assert.equal(byType(act('Twinblade assault',{excluded})).Force,undefined);
  assert.deepEqual(byType(act('Twinblade assault')).Force,[3,3]);
});
test('area saves, bonus dice per slot, immunity and vulnerability apply by damage type',()=>{
  const r=act('Meteor bloom',{slot:9,defenses:{fire:'immune',bludgeoning:'vulnerable'}});
  assert.equal(r.dc,20);
  assert.deepEqual(byType(r),{Fire:[0,0],Bludgeoning:[24,12]});
  assert.equal(r.total,24);
  assert.equal(r.savedTotal,12);
  assert.equal(act('Meteor bloom').total,36);
  assert.equal(act('Meteor bloom',{saveTotal:19}).total,36);
  assert.equal(act('Meteor bloom',{saveTotal:20}).total,18);
  assert.equal(act('Glacial prison',{saveTotal:20}).total,0);
});
test('each save rolls independently with its own advantage, including natural 1 or 20',()=>{
  const profile=Profiles.validate({name:'Caster',rolls:[{name:'Zap',kind:'save',save:'DEX',dc:20,formula:'11',type:'Lightning'}]});
  const r=act('Zap',{profile,count:2,saveBonus:4,saveMode:'advantage',draw:draws(1,16,12,15)});
  assert.deepEqual(r.rows.map(row=>row.saveTotal),[20,19]);
  assert.deepEqual(r.rows.map(row=>row.total),[5,11]);
  assert.deepEqual(Stage.visibleDice(r).map(d=>d.value),[1,16,12,15]);
  assert.equal(act('Zap',{profile,saveBonus:19,draw:()=>0}).total,5);
  assert.equal(act('Zap',{profile,saveBonus:-1,draw:()=>19}).total,11);
});
test('resistance rounds down after same-type amounts combine per strike',()=>{
  const r=Combat.resolve({kind:'auto',formula:'5',type:'Fire',extra:[{formula:'3',type:'fire'}],repeat:2},{defenses:{fire:'resist'}});
  assert.equal(r.total,8);
  assert.equal(r.types.length,1);
});
test('automatic hits, attacks per slot, fixed effects and healing',()=>{
  const auto=act('Arc sparks',{slot:9,ac:200,mode:'advantage'});
  assert.equal(auto.rows.length,11);
  assert.equal(auto.total,44);
  assert.equal(auto.rows[0].hit,null);
  const rays=act('Star lances',{slot:7,ac:15});
  assert.equal(rays.hits,5);
  assert.equal(rays.total,60);
  assert.equal(act('Restoring dawn',{slot:6,defenses:{untyped:'immune'}}).total,24);
  const shield=act('Aegis',{slot:9});
  assert.equal(shield.total,45);
  assert.deepEqual(Stage.visibleDice(shield),[]);
});
test('invalid modifiers, slots and oversized rolls fail before consuming dice',()=>{
  for(const [name,o] of [['Stormbow',{hitMod:'d20'}],['Meteor bloom',{slot:6}],['Meteor bloom',{slot:10}],
    ['Arc sparks',{slot:9,count:100}],['Stormbow',{damageMod:'200d6'}]]) {
    let calls=0;
    assert.throws(()=>act(name,{...o,draw:()=>++calls}));
    assert.equal(calls,0);
  }
});
test('invalid imported actions cannot reference missing or ambiguous attacks',()=>{
  for(const mutate of [p=>p.rolls.splice(1,1),p=>p.rolls.push(p.rolls[1]),p=>p.rolls[3].extra[0].onSave='double',
    p=>p.rolls[1].hitExtra='1d20',p=>p.rolls[5].dcStat='PP',p=>p.rolls[2].critAt=1,p=>p.rolls[0].steps[0].count=10]) {
    const p=structuredClone(npc);
    mutate(p);
    assert.throws(()=>Profiles.unpack([npc,p]));
  }
});
