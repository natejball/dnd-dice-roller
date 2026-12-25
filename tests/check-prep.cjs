'use strict';
// Local read-only check. Paths may point to private files outside the project.
const fs=require('node:fs');
const Battle=require('../encounters');
const Prep=require('../prep');
const read=path=>JSON.parse(fs.readFileSync(path,'utf8').replace(/^\uFEFF/,''));
try {
  const [, , file, snapshot]=process.argv;
  if(!file) throw Error('Usage: node tests/check-prep.cjs FILE.realm-prep.json [existing-backup.json]');
  const existing=snapshot?Battle.unpack(read(snapshot)):{profiles:[],book:Battle.blank()};
  const batch=Prep.plan(read(file),existing.profiles,existing.book);
  const count=batch.encounters.reduce((n,e)=>n+e.actors.length,0);
  console.log('Valid · '+batch.profiles.length+' new profiles · '+batch.reused+' reused · '+batch.encounters.length+' encounters · '+count+' NPCs');
  if(!snapshot) console.log('Checked against an empty library. Existing browser data was not inspected.');
} catch(err) {
  console.error(err.message);process.exitCode=1;
}
