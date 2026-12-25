'use strict';

const Profiles = ((engine) => {
  const testing='Testing Profiles';
  const stats = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
  const types=['Acid','Bludgeoning','Cold','Fire','Force','Lightning','Necrotic','Piercing','Poison','Psychic','Radiant','Slashing','Thunder'];
  const kinds={attack:'Attack',save:'Saving throw',auto:'Automatic damage',heal:'Healing',temp:'Temporary HP',combo:'Multiattack',roll:'Dice roll'};
  const origins=['Melee weapon','Ranged weapon','Melee spell','Ranged spell','Spell','Ability','Other'];
  const kindOf=a=>a.kind??(a.hit!=null?'attack':'roll');
  const modifier=(p,key)=>key==='PB'?p.proficiency:stats.includes(key)?ability(p.scores[stats.indexOf(key)]):0;
  const hitBonus=(p,a)=>a.hit+(a.hitStat?modifier(p,a.hitStat)+(a.proficient!==false?p.proficiency:0):0);
  const saveDC=(p,a)=>a.dcStat?8+modifier(p,a.dcStat)+p.proficiency+a.dc:a.dc;
  const skills = [
    ['Acrobatics', 1], ['Animal Handling', 4], ['Arcana', 3], ['Athletics', 0],
    ['Deception', 5], ['History', 3], ['Insight', 4], ['Intimidation', 5],
    ['Investigation', 3], ['Medicine', 4], ['Nature', 3], ['Perception', 4],
    ['Performance', 5], ['Persuasion', 5], ['Religion', 3], ['Sleight of Hand', 1],
    ['Stealth', 1], ['Survival', 4]
  ];
  const symbols = ['bolt', 'swords', 'shield', 'eye', 'flame', 'potion', 'heart', 'spark', 'moon', 'skull', 'bow', 'die'];
  const avatars = ['soldier','crossbow','scout','mage','hood', 'swords', 'shield', 'flame', 'bow', 'moon', 'skull', 'spark'];
  const signed = n => (n < 0 ? '−' : '+') + Math.abs(n);
  const ability = score => Math.floor((score - 10) / 2);
  const check = n => '1d20' + (n ? (n < 0 ? ' - ' : ' + ') + Math.abs(n) : '');

  function blank() {
    return {
      name: '', role: '', folder:'', slots:Array(9).fill(0), avatar: 'hood', ac: null, hp: null, proficiency: 2, initiative: null,
      scores: stats.map(() => 10), saves: stats.map(() => false), skills: skills.map(() => 0),
      rolls: [{ key: 'initiative' }, { key: 'skill11' }]
    };
  }

  function starter() {
    return { ...blank(), name: 'Dungeon Master', role: 'Default profile', folder:testing, rolls: [
      { key: 'initiative' }, { key: 'skill11' },
      { name: 'Longsword', formula: '1d8 + 3', icon: 'swords', hit: 5, type:'Slashing' },
      { name: 'Fireball', formula: '8d6', icon: 'flame', kind:'save', level:3, origin:'Spell', save:'DEX', dc:15, type:'Fire', onSave:'half', scale:'1d6' },
      { name: 'Healing Potion', formula: '2d4 + 2', icon: 'potion', kind:'heal' }
    ] };
  }

  function actions(p) {
    const mods = p.scores.map(ability);
    const action = (name, bonus, icon) => ({ name, bonus, formula: check(bonus), icon });
    const result = { initiative: action('Initiative', p.initiative ?? mods[1], 'bolt') };
    stats.forEach((stat, i) => {
      result['stat' + i] = action(stat + ' check', mods[i], 'die');
      result['save' + i] = action(stat + ' save', mods[i] + (p.saves[i] ? p.proficiency : 0), 'shield');
    });
    skills.forEach(([name, i], j) => {
      result['skill' + j] = action(name, mods[i] + p.proficiency * p.skills[j], j === 11 ? 'eye' : 'spark');
    });
    return result;
  }

  // Rebuild only known fields. Invalid imports never replace existing profiles.
  function validate(raw) {
    function assert(condition) { if (!condition) throw new Error('Invalid character data. Check your profile file.'); }
    function number(value, min, max, optional = false) {
      if (optional && value == null) return null;
      assert(Number.isInteger(value) && value >= min && value <= max);
      return value;
    }
    function label(s, required = true, limit = 60) {
      assert(typeof s === 'string' && s.length <= limit && (!required || s.trim().length));
      return s.trim();
    }
    assert(raw && typeof raw === 'object');
    const p = { ...blank(), ...raw };
    const out = { name: label(p.name), role: label(p.role, false),
      avatar: avatars.includes(p.avatar) ? p.avatar : 'hood',
      ac: number(p.ac, 0, 999, true), hp: number(p.hp, 0, 9999999, true),
      proficiency: number(p.proficiency, 0, 99), initiative: number(p.initiative, -999, 999, true) };
    out.notes = label(p.notes ?? '', false, 800);
    out.folder = label(p.folder,false,60);
    assert(Array.isArray(p.slots)&&p.slots.length===9);
    out.slots=p.slots.map(v=>number(v,0,99));
    assert(Array.isArray(p.scores) && p.scores.length === 6);
    assert(Array.isArray(p.saves) && p.saves.length === 6 && p.saves.every(s => typeof s === 'boolean'));
    assert(Array.isArray(p.skills) && p.skills.length === skills.length);
    out.scores = p.scores.map(s => number(s, 1, 99));
    out.saves = p.saves.slice();
    out.skills = p.skills.map(s => number(s, 0, 2));
    const available = actions(out);
    assert(Array.isArray(p.rolls) && p.rolls.length <= 100);
    out.rolls = p.rolls.map(r => {
      assert(r && typeof r === 'object');
      if (typeof r.key === 'string' && Object.hasOwn(available, r.key)) return { key: r.key };
      const kind=kindOf(r);
      assert(typeof kind==='string'&&Object.hasOwn(kinds,kind));
      const action = { name: label(r.name), kind, icon: symbols.includes(r.icon) ? r.icon : 'die',
        detail: label(r.detail ?? '',false,400) };
      if(kind==='combo') {
        assert(Array.isArray(r.steps)&&r.steps.length>=1&&r.steps.length<=10);
        action.steps=r.steps.map(step=>({name:label(step?.name),count:number(step.count,1,10)}));
        if(action.steps.reduce((n,s)=>n+s.count,0)>10) throw Error('A multiattack can contain up to 10 strikes.');
        return action;
      }
      const choice=(v,choices,def='')=>{
        if(v==null||v==='') return def;
        assert(choices.includes(v));return v;
      };
      const expr=(s,flat=true)=>{
        const formatted=engine.format(engine.parse(s,flat));
        if(formatted.length>160) throw Error('Shorten the dice formula.');
        return formatted;
      };
      action.origin=choice(r.origin,origins,kind==='attack'?'Melee weapon':'Ability');
      action.level=number(r.level,0,9,true);
      action.repeat=number(r.repeat??1,1,10);
      action.upRepeat=number(r.upRepeat??0,0,9);
      if(kind==='attack') {
        action.hit=number(r.hit,-999,999);
        action.hitStat=choice(r.hitStat,stats);
        action.proficient=r.proficient!==false;
        action.hitExtra=r.hitExtra?expr(r.hitExtra):'';
        if(action.hitExtra&&engine.parse(action.hitExtra,true).some(t=>t.sides===20)) throw Error('To-hit modifiers cannot include another d20.');
        action.critAt=number(r.critAt??20,2,20);
      }
      if(kind==='save'||kind==='attack'&&r.save) {
        action.save=choice(r.save,stats);
        if(!action.save) throw Error('Select a saving throw ability.');
        action.dcStat=choice(r.dcStat,stats);
        action.dc=number(r.dc,action.dcStat?-999:0,999);
      }
      const part=(d,primary=false)=>{
        assert(d&&typeof d==='object');
        const effect=choice(d.onSave,['full','half','none'],kind==='save'?'half':'full');
        const trigger=choice(d.trigger,['normal','once','crit','miss'],'normal');
        if(trigger!=='normal'&&(kind!=='attack'||primary)) throw Error('Conditional damage must be an additional attack component.');
        return {formula:expr(d.formula,kind!=='roll'),type:label(d.type??'',false,32),
          stat:choice(d.stat,[...stats,'PB']),scale:d.scale?expr(d.scale):'',
          trigger,double:d.double!==false,onSave:action.save?effect:'full'};
      };
      Object.assign(action,part(r,true));
      assert(r.extra==null||Array.isArray(r.extra)&&r.extra.length<=11);
      action.extra=(r.extra??[]).map(d=>part(d));
      if (r.half === true) action.half = true;
      return action;
    });
    for(const a of out.rolls) if(a.kind==='combo') {
      for(const s of a.steps) {
        if(out.rolls.filter(b=>b.kind==='attack'&&b.name===s.name).length!==1)
          throw Error('Multiattack needs one attack named “'+s.name+'”. Check its name and remove any duplicates.');
      }
    }
    return out;
  }

  function unpack(payload) {
    const list = Array.isArray(payload) ? payload : payload?.profiles ?? [payload];
    if (!Array.isArray(list) || !list.length || list.length > 500) throw new Error('Import 1 to 500 profiles at once.');
    return list.map(validate);
  }
  function example() {
    return { ...blank(), name: 'Infantry', role: 'Example NPC', folder:testing, avatar: 'soldier', ac: 16, hp: 11,
      scores: [14,12,12,10,11,10], notes: 'Example unit. Edit these numbers to match your own stat block.',
      rolls: [
        { name: 'Spear', formula: '1d6 + 2', icon: 'swords', hit: 4, type: 'piercing' },
        { name: 'Heavy crossbow', formula: '1d10 + 1', icon: 'bow', hit: 3, type: 'piercing' },
        { key: 'initiative' }, { key: 'skill11' }
      ] };
  }
  function sameTemplate(a,b) {
    return JSON.stringify({...a,folder:''})===JSON.stringify({...b,folder:''});
  }
  // Older releases shipped an untyped starter and a spellblade without slots.
  // Only file exact, unfiled examples. Preserve the user's folders and edits.
  function fileExamples(list,mage) {
    const old=starter();
    delete old.rolls[2].type;
    old.rolls[3]={name:'Fireball',formula:'8d6',icon:'flame'};
    delete old.rolls[4].kind;
    const demos=[validate(starter()),validate(old),validate(example()),mage,{...mage,slots:Array(9).fill(0)}];
    for(const p of list) if(!p.folder&&demos.some(d=>d.name===p.name&&sameTemplate(d,p))) p.folder=testing;
  }
  return { blank, starter, example, actions, validate, unpack, stats, skills, symbols, avatars, signed, ability, check,
    testing,sameTemplate,fileExamples,
    types,kinds,origins,kindOf,modifier,hitBonus,saveDC };
})(typeof module === 'object' ? require('./dice.js') : Dice);

if (typeof module === 'object') module.exports = Profiles;
