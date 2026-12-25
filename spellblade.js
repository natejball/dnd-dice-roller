'use strict';

// A self-contained example. Never load private campaign data into the public build.
function spellblade() {
  const rules=typeof module==='object'?require('./profiles.js'):Profiles;
  return rules.validate({
    ...rules.blank(),name:'Seren Ashvale',role:'Level 18 spellblade',avatar:'mage',folder:rules.testing,
    ac:21,hp:225,proficiency:6,slots:[4,3,3,3,3,1,1,1,1],scores:[22,18,18,22,14,16],saves:[false,false,true,true,true,false],
    skills:rules.skills.map(([name])=>['Athletics','Arcana','Perception'].includes(name)?1:0),
    notes:'Example NPC. Strength and Intelligence are both +6. Spell attacks use INT and proficiency for +12. Spell save DC 20. Choose an action to roll immediately or use the dots to adjust a single cast or target.',
    rolls:[
      {name:'Twinblade assault',kind:'combo',icon:'swords',steps:[{name:'Sunsteel',count:2},{name:'Venom dirk',count:1}],
       detail:'Two sword strikes, then a poisoned dagger. The additional force damage applies once per unit on its first sword hit.'},
      {name:'Sunsteel',kind:'attack',origin:'Melee weapon',icon:'swords',hitStat:'STR',hit:2,critAt:19,
       formula:'2d6 + 2',stat:'STR',type:'Slashing',
       extra:[{formula:'2d8',type:'Radiant'},{formula:'1d6',type:'Force',trigger:'once'},{formula:'1d10',type:'Radiant',trigger:'crit'}],
       detail:'Reach 5 ft. The +2 greatsword scores critical hits on 19–20. Force applies on the first hit of this action.'},
      {name:'Stormbow',kind:'attack',origin:'Ranged weapon',icon:'bow',hitStat:'DEX',hit:1,hitExtra:'1d4',
       formula:'1d8 + 1',stat:'DEX',type:'Piercing',extra:[{formula:'2d6',type:'Lightning'}],
       detail:'Range 150/600 ft. A guiding rune adds 1d4 to the attack roll only.'},
      {name:'Venom dirk',kind:'attack',origin:'Melee weapon',icon:'skull',hitStat:'DEX',hit:0,
       formula:'1d4',stat:'DEX',type:'Piercing',save:'CON',dc:18,onSave:'full',
       extra:[{formula:'4d6',type:'Poison',onSave:'half',double:false}],
       detail:'Reach 5 ft. Only poison is halved on a successful CON save. The poison dice do not double on critical hits.'},
      {name:'Star lances',kind:'attack',origin:'Ranged spell',icon:'spark',level:5,repeat:3,upRepeat:1,hitStat:'INT',hit:0,
       formula:'2d8',stat:'INT',type:'Force',detail:'Range 120 ft. Make one spell attack per lance. Add one lance per higher slot.'},
      {name:'Meteor bloom',kind:'save',origin:'Spell',icon:'flame',level:7,save:'DEX',dcStat:'INT',dc:0,
       formula:'8d6',type:'Fire',scale:'1d6',onSave:'half',extra:[{formula:'4d6',type:'Bludgeoning',onSave:'half'}],
       detail:'20 ft radius. Roll once for the area. Use the same damage for all targets. Add 1d6 fire per higher slot.'},
      {name:'Glacial prison',kind:'save',origin:'Spell',level:6,icon:'moon',save:'CON',dc:0,dcStat:'INT',formula:'8d8',type:'Cold',onSave:'none',
       detail:'On a failed save, the target is restrained until the end of its next turn. On success it takes no damage.'},
      {name:'Arc sparks',kind:'auto',origin:'Spell',level:1,icon:'bolt',formula:'1d4 + 1',type:'Force',repeat:3,upRepeat:1,
       detail:'Three automatic hits. Roll separately for each spark. Add one spark per higher slot.'},
      {name:'Restoring dawn',kind:'heal',origin:'Spell',level:4,icon:'heart',formula:'4d8',stat:'INT',scale:'1d8',detail:'Touch. Restore hit points to one ally.'},
      {name:'Aegis',kind:'temp',origin:'Spell',level:3,icon:'shield',formula:'15',scale:'5',detail:'Grant temporary hit points to one ally.'},
      {key:'initiative'},{key:'skill2'}
    ]
  });
}
if(typeof module==='object') module.exports=spellblade;
