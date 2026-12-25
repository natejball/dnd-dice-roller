'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const motion=require('../motion');
const stage=require('../stage');
const Dice=require('../dice');
const Profiles=require('../profiles');

test('d2 to d100 each have one numbered drawable face per outcome',()=>{
  for(let sides=2;sides<=100;sides++) {
    const faces=stage.geometry(sides);
    const labels=faces.filter(f=>f.number).map(f=>f.number).sort((a,b)=>a-b);
    assert.deepEqual(labels,Array.from({length:sides},(_,i)=>i+1));
    for(const f of faces) {
      assert.ok(f.pts.length>=3&&Number.isFinite(f.radius)&&f.radius>0);
      assert.ok(f.pts.flat().every(Number.isFinite));
    }
  }
  assert.ok(stage.geometry(30).every(f=>f.pts.length===4));
  assert.equal(stage.geometry(41).length,41);
  assert.equal(stage.geometry(100).length,100);
  assert.equal(stage.geometry(101),stage.geometry(12));
  assert.equal(stage.geometry(1_000_000),stage.geometry(12));
});
test('every possible result selects the matching physical face for the final pose',()=>{
  let checked=0;
  for(let sides=2;sides<=100;sides++) {
    const terms=Dice.parse('1d'+sides);
    for(let number=1;number<=sides;number++) {
      const value=Dice.evaluate(terms,'normal',()=>number-1);
      const items=stage.visibleDice({rows:[{value}]});
      assert.equal(items.length,1);
      const {front,jewel}=stage.model(items[0]);
      assert.equal(jewel,false);
      assert.equal(front.number,number);
      assert.ok(Math.abs(Math.hypot(...front.n)-1)<1e-10);
      checked++;
    }
  }
  assert.equal(checked,5049);
});
test('all d65–d100 models have closed surfaces with matching polygon edges',()=>{
  for(let sides=65;sides<=100;sides++) {
    const faces=stage.geometry(sides),edges=new Map(),points=new Set();
    for(const f of faces) {
      const ids=f.pts.map(v=>v.map(x=>Math.round(x*1e7)).join(','));
      for(const [i,id] of ids.entries()) {
        points.add(id);
        const edge=[id,ids[(i+1)%ids.length]].sort().join('/');
        edges.set(edge,(edges.get(edge)||0)+1);
      }
    }
    assert.ok([...edges.values()].every(n=>n===2),'edge mismatch d'+sides);
    assert.equal(points.size-edges.size+faces.length,2);
  }
});
test('custom outcomes reach the renderer intact and work in saved attacks',()=>{
  for(const sides of [2,3,30,41,64,65,73,99,100,101,999999,1000000]) {
    const formula='2d'+sides+' + 7';
    const p=Profiles.validate({name:'Demo',rolls:[{name:'Strike',formula,hit:4}]});
    const value=Dice.roll(p.rolls[0].formula,'normal',()=>sides-1);
    assert.equal(value.total,2*sides+7);
    const visible=stage.visibleDice({rows:[{value}]});
    assert.deepEqual(visible.map(v=>[v.sides,v.value]),[[sides,sides],[sides,sides]]);
  }
});
test('throws have varied paths, ballistic contacts and a stationary end pose',()=>{
  const samples=new Set();
  for(let i=0;i<1000;i++) {
    const [tr]=motion.plan(1);
    const middle=motion.sample(tr,.25);
    samples.add([tr.span,middle.height,middle.angle,tr.axis[0]].map(x=>x.toFixed(3)).join(','));
    for(const contact of [tr.fall,tr.second,1]) {
      const pose=motion.sample(tr,tr.delay+contact*tr.duration);
      assert.ok(Math.abs(pose.height)<1e-10);
    }
    const end=motion.sample(tr,1);
    assert.ok(end.t===1&&end.height===0&&end.travel===0&&end.angle===0&&end.drift===0);
    assert.deepEqual(motion.sample(tr,.25),middle);
    const m=motion.rotation(tr.axis,middle.angle);
    assert.ok(m.every(row=>Math.abs(Math.hypot(...row)-1)<1e-12));
  }
  assert.equal(samples.size,1000);
});
test('maximum delays still settle all six dice, instant mode remains fixed',()=>{
  for(const value of [0,.5,.9999999]) for(const tr of motion.plan(6,()=>value)) {
    assert.equal(motion.sample(tr,1).t,1);
    for(let frame=0;frame<=60;frame++) {
      const pose=motion.sample(tr,frame/60);
      assert.ok(pose.height>=-1e-10&&pose.height<=tr.height);
      assert.ok(Object.values(pose).every(Number.isFinite));
    }
  }
});
