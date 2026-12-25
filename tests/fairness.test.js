'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {tail,collect,full,quick}=require('../fairness.js');
const {threshold,checks}=full;

test('full test covers d2 through d100 and both d20 modes, quick test retains its scope',()=>{
  assert.deepEqual(full.dice,Array.from({length:99},(_,i)=>i+2));
  assert.equal(full.checks,299);
  assert.equal(full.millions,101);
  assert.equal(quick.checks,32);
  assert.equal(quick.millions,12);
  assert.equal(quick.threshold,.01/32);
});

test('chi-square tails match known critical values including large samples',()=>{
  for(const [df,x,p] of [[1,3.841459,.05],[2,9.21034,.01],[19,30.144,.05],[19,43.82,.001],[40,55.758,.05],[99,123.225,.05]]) {
    assert.ok(Math.abs(tail(df,x)-p)<.000025);
  }
  assert.ok(Math.abs(tail(2,2)-Math.exp(-1))<1e-12);
  assert.ok(Math.abs(tail(10000,10000)-.49811936596)<1e-8);
  assert.equal(threshold*checks,.01);
});
test('fairness checks flag biased dice and repeated cycles with balanced faces',()=>{
  const biased=collect(6),cycle=collect(6);
  for(let i=0;i<12000;i++) {
    biased.record(i%2 ? 6 : 1);
    cycle.record(i%6+1);
  }
  assert.ok(biased.finish().faces<threshold);
  const r=cycle.finish();
  assert.equal(r.faces,1);
  assert.ok(r.pairs<threshold&&r.runs<threshold);
});
test('advantage and disadvantage follow the exact two-d20 outcome counts',()=>{
  const hi=collect(20,'advantage'),lo=collect(20,'disadvantage');
  for(let k=0;k<10;k++) for(let a=1;a<=20;a++) for(let b=1;b<=20;b++) {
    hi.record(Math.max(a,b)); lo.record(Math.min(a,b));
  }
  assert.equal(hi.finish().faces,1);
  assert.equal(lo.finish().faces,1);
});
