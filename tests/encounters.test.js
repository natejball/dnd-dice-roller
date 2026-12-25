'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const Battle=require('../encounters');
const Profiles=require('../profiles');
const spellblade=require('../spellblade');

function fixtures() {
  const profiles=[Profiles.validate(Profiles.example()),spellblade()];
  const book=Battle.blank(),e=Battle.create('The ford');
  book.encounters.push(e);book.open=e.id;
  const soldiers=Battle.add(e,0,3),casters=Battle.add(e,1,2);
  return {version:3,book,profiles,e,soldiers,casters};
}
test('duplicate profiles create independent NPCs with unique names and untouched base stats',()=>{
  const {profiles,e,soldiers:[a,b]}=fixtures();
  const p=profiles[0];
  assert.equal(Battle.title(a,p),'Infantry #1');
  assert.equal(Battle.title(Battle.add(e,0)[0],p),'Infantry #4');
  assert.notEqual(a.id,b.id);
  Battle.hp(a,p,'temp',6);Battle.hp(a,p,'damage',4);
  assert.equal(a.temp,2);assert.equal(Battle.current(a,p),11);
  Battle.hp(a,p,'damage',7);
  assert.equal(a.temp,0);assert.equal(a.hp,6);
  Battle.hp(a,p,'damage',99);assert.equal(a.hp,0);
  Battle.hp(a,p,'heal',88);assert.equal(a.hp,11);
  assert.equal(b.hp,null);assert.equal(b.temp,0);assert.equal(p.hp,11);
});
test('custom maximum HP and restoring do not rewrite a template',()=>{
  const {profiles,soldiers:[a,b]}=fixtures();
  a.max=60;Battle.hp(a,profiles[0],'damage',13);
  assert.equal(a.hp,47);Battle.restore(a);
  assert.equal(Battle.current(a,profiles[0]),60);
  assert.equal(Battle.current(b,profiles[0]),11);
  assert.throws(()=>Battle.hp(a,profiles[0],'heal',-1));
  assert.throws(()=>Battle.hp(b,Profiles.blank(),'damage',4));
});
test('conditions refresh individually, expire on round change or remain indefinitely',()=>{
  const {e,soldiers:[a,b]}=fixtures();
  Battle.condition(a,'Poisoned',3);Battle.condition(a,'poisoned',2);
  Battle.condition(b,'Marked');Battle.condition(b,'Prone',1);
  assert.equal(a.conditions.length,1);
  assert.deepEqual(Battle.advance(e),[{id:b.id,name:'Prone'}]);
  assert.equal(a.conditions[0].rounds,1);
  assert.deepEqual(Battle.advance(e),[{id:a.id,name:'poisoned'}]);
  assert.deepEqual(b.conditions,[{name:'Marked',rounds:null}]);
  assert.equal(e.round,3);
});
test('spell costs are per caster and casting, independent of rays and repeated attacks',()=>{
  const {profiles,casters}=fixtures(),p=profiles[1];
  const ray=p.rolls[4];
  const cost=Battle.slotCost(ray,p,8);
  assert.deepEqual(cost,[0,0,0,0,0,0,0,1,0]);
  Battle.spend(casters,p,cost);
  assert.equal(casters[0].spent[7],1);assert.equal(casters[1].spent[7],1);
  assert.equal(Battle.slotCost({...ray,level:0},p).some(Boolean),false);
  assert.equal(Battle.slotCost(ray,Profiles.blank()).some(Boolean),false);
  assert.equal(Battle.slotCost(p.rolls[0],p).some(Boolean),false);
  assert.equal(Battle.slotCost({kind:'combo',steps:[{name:ray.name,count:2}]},p)[4],2);
});
test('group casting fails atomically when a single caster lacks a slot',()=>{
  const {profiles,casters}=fixtures(),p=profiles[1],cost=Battle.slotCost(p.rolls[5],p);
  Battle.spend([casters[1]],p,cost);
  assert.throws(()=>Battle.spend(casters,p,cost),/needs 1 level 7/);
  assert.equal(Battle.remaining(casters[0],p,6),1);
  Battle.restore(casters[1]);
  Battle.spend(casters,p,cost);assert.equal(Battle.remaining(casters[0],p,6),0);
});
test('copy starts with new IDs, full resources, original setup and no conditions',()=>{
  const {e,casters:[a]}=fixtures();
  a.alias='Mage';a.hp=18;a.temp=7;a.spent[1]=2;a.notes='north';Battle.condition(a,'Prone');e.round=9;
  e.features.push({id:Battle.id(),used:true});
  const other=Battle.fresh(e,'Again');
  assert.equal(other.round,1);assert.equal(other.features[0].used,false);
  assert.notEqual(other.id,e.id);
  const copy=other.actors[3];
  assert.equal(copy.alias,'Mage');assert.equal(copy.notes,'north');assert.notEqual(copy.id,a.id);
  assert.equal(copy.spent[1],0);assert.equal(copy.hp,null);assert.equal(copy.temp,0);assert.equal(copy.conditions.length,0);
  assert.equal(a.spent[1],2);assert.equal(e.features[0].used,true);
});
test('version 1 and 2 save files gain empty defaults',()=>{
  for(const version of [1,2]) {
    const data=Battle.unpack({version,profiles:[{name:'Legacy'}]});
    assert.deepEqual(data.book,Battle.blank());
    assert.equal(data.profiles[0].folder,'');
    assert.deepEqual(data.profiles[0].slots,Array(9).fill(0));
  }
});
test('folders and search include custom actions, role and folder names',()=>{
  const {profiles,book}=fixtures();
  profiles[0].folder='Front Line';profiles[1].folder='Arcane';
  book.folders=['arcane','Empty'];
  assert.deepEqual(Battle.folders(book,profiles),['arcane','Empty','Front Line']);
  for(const q of ['sunsteel','ASHVALE','arcane','SpellbLADE']) assert.ok(Battle.matches(profiles[1],q));
  assert.equal(Battle.matches(profiles[0],'mage'),false);
});
test('profile deletion preserves references and refuses to orphan active or inactive NPCs',()=>{
  const {book,e}=fixtures();
  assert.throws(()=>Battle.removeProfile(book,1),/The ford/);
  assert.equal(e.actors[3].profile,1);
  e.actors.splice(0,3);
  Battle.removeProfile(book,0);
  assert.ok(e.actors.every(u=>u.profile===0));
});
test('editing a template preserves custom resources and clamps lowered limits',()=>{
  const {profiles,book,casters:[a,b]}=fixtures();
  a.hp=100;a.spent[0]=3;b.max=300;b.hp=241;
  const p=profiles[1];p.hp=80;p.slots[0]=2;
  Battle.updateProfile(book,1,p);
  assert.equal(a.hp,80);assert.equal(a.spent[0],2);
  assert.equal(b.hp,241);assert.equal(b.spent[0],0);
});
test('backups preserve entire encounters, folders, selection, slot use, conditions and features',()=>{
  const {version,book,profiles,e,casters}=fixtures();
  e.features.push({id:Battle.id(),kind:'environ',name:'Hot rocks',used:false,formula:'3d8',type:'Fire',
    notes:'Each round',effect:'save',save:'DEX',dc:16,onSave:'half'});
  casters[1].spent[1]=2;casters[0].hp=98;Battle.condition(casters[1],'Marked',2);
  const data=JSON.parse(JSON.stringify({version,book,profiles}));
  assert.deepEqual(Battle.unpack(data),{profiles,book});
  Battle.merge(book,profiles,data);
  assert.equal(profiles.length,4);assert.equal(book.encounters.length,2);
  const copy=book.encounters[1];
  assert.equal(copy.actors[4].spent[1],2);assert.equal(copy.actors[4].profile,3);
  assert.notEqual(copy.actors[4].id,casters[1].id);
  assert.equal(copy.focus,copy.actors[3].id);
  assert.deepEqual(Battle.unpack({version,book,profiles}),{profiles,book});
});
test('malformed backup import never partially mutates current state',()=>{
  for(const change of [d=>d.soldiers[0].profile=8,d=>d.casters[1].spent[0]=20,d=>d.soldiers[1].hp=22,
    d=>d.soldiers[1].id=d.soldiers[2].id,d=>d.soldiers[0].conditions.push({name:'X',rounds:-1}),
    d=>d.profiles[1].slots=[2],d=>d.e.round=-1,d=>d.e.features.push({kind:'bad'})]) {
    const {profiles,book}=fixtures(),before=structuredClone({profiles,book});
    const data=fixtures();change(data);
    assert.throws(()=>Battle.merge(book,profiles,data));
    assert.deepEqual({profiles,book},before);
  }
});
