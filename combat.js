'use strict';

// Resolve a full click before rendering anything. Use the same mode and AC
// for all opponents, with an independent attack and damage pool per strike.
const Combat = ((dice, profiles) => {
  function resolve(action, {count = 1, ac = null, mode = 'normal', draw} = {}) {
    const attack = action.hit != null;
    const repeat = attack ? action.repeat ?? 1 : 1;
    if (!Number.isInteger(count) || count < 1 || count > 100) throw Error('Choose 1 to 100 units.');
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > 10) throw Error('Use 1 to 10 attacks per unit.');
    if (ac != null && (!Number.isInteger(ac) || ac < 0 || ac > 999)) throw Error('Enter a target AC from 0 to 999 or leave it blank.');
    const terms = dice.parse(action.formula);
    if (!attack && !dice.eligible(terms)) mode = 'normal';
    const strike = attack && dice.parse(profiles.check(action.hit));
    const result = {name:action.name, type:action.type, detail:action.detail, half:action.half,
      mode, attack, count, repeat, ac:attack ? ac : null, rows:[], hits:0, crits:0, total:0};
    for (let unit = 1; unit <= count; unit++) {
      for (let swing = 1; swing <= repeat; swing++) {
        const hit = attack ? dice.evaluate(strike, mode, draw) : null;
        const crit = hit?.natural === 20;
        const miss = hit?.natural === 1;
        const lands = !hit ? null : crit ? true : miss ? false : ac == null ? null : hit.total >= ac;
        const value = dice.evaluate(terms, attack ? 'normal' : mode, draw, crit);
        if (attack) value.total = Math.max(0, value.total);
        result.rows.push({unit,swing,hit,value,lands,crit});
        if (crit) result.crits++;
        if (lands) result.hits++;
        if (lands !== false) result.total += value.total;
      }
    }
    return result;
  }
  return {resolve};
})(typeof module === 'object' ? require('./dice.js') : Dice,
   typeof module === 'object' ? require('./profiles.js') : Profiles);
if (typeof module === 'object') module.exports = Combat;
