'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Dice=require('../dice');
const Combat=require('../combat');
const Profiles=require('../profiles');
const Stage=require('../stage');
function draws(...values) {
  return ()=>{
    assert.ok(values.length>0,'Unexpected extra draw');
    return values.shift()-1;
  };
}
const sword={hit:5,formula:'1d8 + 3',name:'Sword'};

test('rejection samples use the complete, unbiased interval',()=>{
  for(const sides of [4,6,8,10,12,20,100,999999,1000000]) {
    const limit=2**32-(2**32)%sides;
    const words=limit===2**32?[limit-1]:[limit,2**32-1,limit-1];
    assert.equal(Dice.die(sides,()=>words.shift()),sides);
    assert.equal(words.length,0);
    assert.equal(Dice.die(sides,()=>0),1);
  }
});
test('Web Crypto refills safely over multiple batches',()=>{
  for(let i=0;i<8;i++) {
    const {groups}=Dice.roll('200d20');
    assert.ok(groups[0].faces.every(f=>Number.isInteger(f.value)&&f.value>=1&&f.value<=20));
  }
});
test('parser handles whitespace, signs, percentile, keep rules and ties',()=>{
  assert.equal(Dice.format(Dice.parse(' D% − 4D6kh3+7 ')),'1d100 - 4d6kh3 + 7');
  assert.equal(Dice.roll('4d6kh3 - 2d4kl1 + 1','normal',draws(2,2,4,5,1,4)).total,11);
  const f=Dice.roll('2d20kl1','normal',draws(15,15));
  assert.equal(f.total,15);
  assert.deepEqual(f.groups[0].faces.map(face=>face.kept),[true,false]);
});
test('reject invalid and excessive rolls',()=>{
  for(const formula of ['','9','d1','1d6d4','0d4','d1000001','1d6+200d20','2d6kh3','1d4kl0','2d4+1.2','2d4+1000001','1d8 +','1d6;alert()','  '.repeat(100)]) {
    assert.throws(()=>Dice.parse(formula));
  }
  assert.throws(()=>Dice.roll('2d20','advantage'));
  assert.throws(()=>Dice.roll('1d20','bogus'));
});
test('advantage keeps only the higher d20 and disadvantage keeps only the lower d20',()=>{
  const r=Dice.roll('1d20+1d4+2','advantage',draws(4,19,3));
  assert.equal(r.natural,19);
  assert.equal(r.total,24);
  assert.equal(Dice.roll('d20','disadvantage',draws(18,2)).natural,2);
});
test('group rolls resolve independently and AC equality hits',()=>{
  const r=Combat.resolve(sword,{count:3,ac:15,draw:draws(10,6,9,7,17,2)});
  assert.deepEqual(r.rows.map(a=>[a.unit,a.hit.total,a.value.total,a.lands]),[[1,15,9,true],[2,14,10,false],[3,22,5,true]]);
  assert.equal(r.total,14);
  assert.equal(r.hits,2);
});
test('natural 1 misses, 20 doubles each damage die but not modifiers',()=>{
  const action={...sword,formula:'1d8 + 1d4 + 3'};
  const r=Combat.resolve(action,{ac:1,count:2,draw:draws(1,8,4,20,7,5,4,2)});
  assert.equal(r.hits,1);
  assert.equal(r.crits,1);
  assert.equal(r.total,21);
  assert.equal(r.rows[0].value.total,15);
  assert.equal(r.rows[0].lands,false);
  assert.equal(Combat.resolve(sword,{ac:999,draw:draws(20,4,5)}).hits,1);
});
test('multiattack uses a fresh advantage pair per swing and no AC leaves hits unresolved',()=>{
  const r=Combat.resolve({...sword,repeat:2},{mode:'advantage',count:2,draw:draws(1,8,3, 2,9,5, 15,10,7, 12,19,8)});
  assert.deepEqual(r.rows.map(a=>[a.unit,a.swing,a.hit.natural,a.lands]),[[1,1,8,null],[1,2,9,null],[2,1,15,null],[2,2,19,null]]);
  assert.equal(r.total,35);
});
test('miss damage excluded without target and negative damage floored',()=>{
  const r=Combat.resolve(sword,{count:2,draw:draws(1,6,7,3)});
  assert.equal(r.total,6);
  assert.equal(Combat.resolve({...sword,formula:'d6-8'},{draw:draws(6,2)}).total,0);
});
test('batch bounds and ordinary spell rolls',()=>{
  for(const o of [{count:0},{count:101},{count:1.5},{ac:-1},{ac:1000}]) assert.throws(()=>Combat.resolve(sword,o));
  const result=Combat.resolve({formula:'8d6'},{count:100,mode:'advantage',draw:()=>2});
  assert.equal(result.total,2400);
  const many=Combat.resolve({...sword,repeat:10},{count:100,ac:10,draw:()=>4});
  assert.equal(many.hits,1000);
  assert.equal(many.total,8000);
  assert.equal(Stage.visibleDice(many).length,6);
});
test('profiles round trip, skills, saves and initiative override',()=>{
  const p=Profiles.example();
  p.skills[0]=2;p.saves[1]=true;p.initiative=7;p.rolls[0].repeat=3;
  const list=[p,Profiles.starter()].map(Profiles.validate);
  assert.deepEqual(Profiles.unpack(JSON.parse(JSON.stringify({profiles:list}))),list);
  const a=Profiles.actions(list[0]);
  assert.equal(a.skill0.bonus,5);
  assert.equal(a.save1.bonus,3);
  assert.equal(a.initiative.bonus,7);
  assert.equal(list[0].rolls[0].repeat,3);
});
test('malformed imports fail before changing data',()=>{
  for(const data of [[Profiles.starter(),{name:''}],[],{name:'A',rolls:[{key:'__proto__'}]},{name:'A',scores:[]},{name:'A',rolls:[{...sword,repeat:11}]}]) assert.throws(()=>Profiles.unpack(data));
});
test('all polyhedra have numbered faces and matching opposite pairs',()=>{
  for(const n of [4,6,8,10,12,20]) {
    const faces=Stage.geometry(n);
    assert.deepEqual(faces.map(a=>a.number).sort((a,b)=>a-b),Array.from({length:n},(_,i)=>i+1));
    for(const f of faces) {
      const other=faces.find(b=>b.n.every((x,i)=>Math.abs(x+f.n[i])<1e-5));
      if(n!==4) assert.equal(other.number+f.number,n+1);
    }
  }
});
test('percentile uses a single d100 by default and paired d10s on request',()=>{
  const r=Combat.resolve({formula:'2d100'},{draw:draws(100,47)});
  assert.deepEqual(Stage.visibleDice(r).map(d=>[d.sides,d.value]),[[100,100],[100,47]]);
  assert.deepEqual(Stage.visibleDice(r,true).map(d=>d.value),[10,10,4,7]);
  const percent=Combat.resolve({formula:'d%'},{draw:draws(100)});
  assert.equal(Stage.model(Stage.visibleDice(percent)[0]).front.number,100);
  assert.equal(percent.total,100);
});
