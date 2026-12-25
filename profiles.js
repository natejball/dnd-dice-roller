'use strict';

const Profiles = ((engine) => {
  const stats = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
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
      name: '', role: '', avatar: 'hood', ac: null, hp: null, proficiency: 2, initiative: null,
      scores: stats.map(() => 10), saves: stats.map(() => false), skills: skills.map(() => 0),
      rolls: [{ key: 'initiative' }, { key: 'skill11' }]
    };
  }

  function starter() {
    return { ...blank(), name: 'Dungeon Master', role: 'Default profile', rolls: [
      { key: 'initiative' }, { key: 'skill11' },
      { name: 'Longsword', formula: '1d8 + 3', icon: 'swords', hit: 5 },
      { name: 'Fireball', formula: '8d6', icon: 'flame' },
      { name: 'Healing Potion', formula: '2d4 + 2', icon: 'potion' }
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
      const formula = engine.format(engine.parse(r.formula));
      assert(formula.length <= 160);
      const action = { name: label(r.name), formula, icon: symbols.includes(r.icon) ? r.icon : 'die',
        detail: label(r.detail ?? '',false,140), type: label(r.type ?? '',false,32) };
      if (r.hit != null) {
        action.hit = number(r.hit, -999, 999);
        action.repeat = number(r.repeat ?? 1, 1, 10);
      }
      if (r.half === true) action.half = true;
      return action;
    });
    return out;
  }

  function unpack(payload) {
    const list = Array.isArray(payload) ? payload : payload?.profiles ?? [payload];
    if (!Array.isArray(list) || !list.length || list.length > 500) throw new Error('Import 1 to 500 profiles at once.');
    return list.map(validate);
  }
  function example() {
    return { ...blank(), name: 'Infantry', role: 'Example NPC', avatar: 'soldier', ac: 16, hp: 11,
      scores: [14,12,12,10,11,10], notes: 'Example unit. Edit these numbers to match your own stat block.',
      rolls: [
        { name: 'Spear', formula: '1d6 + 2', icon: 'swords', hit: 4, type: 'piercing' },
        { name: 'Heavy crossbow', formula: '1d10 + 1', icon: 'bow', hit: 3, type: 'piercing' },
        { key: 'initiative' }, { key: 'skill11' }
      ] };
  }
  return { blank, starter, example, actions, validate, unpack, stats, skills, symbols, avatars, signed, ability, check };
})(typeof module === 'object' ? require('./dice.js') : Dice);

if (typeof module === 'object') module.exports = Profiles;
