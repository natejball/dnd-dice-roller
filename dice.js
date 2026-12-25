'use strict';

const Dice = (() => {
  const range = 2 ** 32;
  const maxDice = 200;
  const modes = ['normal', 'advantage', 'disadvantage'];

  // A refill costs one browser call for 256 independent 32-bit samples.
  const pool = new Uint32Array(256);
  let cursor = pool.length;
  function randomWord() {
    if (!globalThis.crypto?.getRandomValues) {
      throw new Error('Secure randomness is unavailable. Try an up-to-date browser.');
    }
    if (cursor === pool.length) {
      globalThis.crypto.getRandomValues(pool);
      cursor = 0;
    }
    return pool[cursor++];
  }

  function die(sides, draw = randomWord) {
    if (!Number.isInteger(sides) || sides < 2 || sides > 1000000) {
      throw new Error('Choose a die with 2 to 1,000,000 sides.');
    }
    // Every remainder occurs equally often below this multiple of sides.
    const limit = range - range % sides;
    let word;
    do { word = draw(); } while (word >= limit);
    return 1 + word % sides;
  }

  function parse(input, allowFlat = false) {
    if (typeof input !== 'string' || input.length > 160) throw new Error('Use up to 160 characters.');
    const s = input.toLowerCase().replaceAll('−', '-').trim();
    if (!s) throw new Error('Enter a roll like 1d20 + 4.');
    const token = /([+-]?)\s*(?:(\d*)d(\d+|%)(?:k([hl])(\d+))?|(\d+))\s*/y;
    const terms = [];
    let count = 0;
    let offset = 0;
    while (offset < s.length) {
      token.lastIndex = offset;
      const m = token.exec(s);
      if (!m || (offset && !m[1])) throw new Error('Use dice and modifiers separated by + or −, like 2d6 + 3.');
      const sign = m[1] === '-' ? -1 : 1;
      if (m[6] !== undefined) {
        const value = Number(m[6]);
        if (value > 1000000) throw new Error('Use modifiers up to 1,000,000.');
        terms.push({ sign, value });
      } else {
        const n = Number(m[2] || '1');
        const sides = m[3] === '%' ? 100 : Number(m[3]);
        const keep = m[4] ? Number(m[5]) : n;
        if (n < 1 || (count += n) > maxDice) throw new Error('Roll 1 to 200 dice in total.');
        if (sides < 2 || sides > 1000000) throw new Error('Choose a die with 2 to 1,000,000 sides.');
        if (keep < 1 || keep > n) throw new Error('Keep at least one die and at most the number rolled.');
        terms.push({ sign, n, sides, keep, pick: m[4] || '' });
      }
      offset = token.lastIndex;
    }
    if (!count && !allowFlat) throw new Error('Include at least one die, like 1d20.');
    return terms;
  }

  function format(terms) {
    return terms.map((t, i) => {
      const prefix = t.sign < 0 ? (i ? ' - ' : '-') : (i ? ' + ' : '');
      return prefix + (t.sides ? t.n + 'd' + t.sides + (t.pick ? 'k' + t.pick + t.keep : '') : t.value);
    }).join('');
  }

  function eligible(terms) {
    const d20 = terms.filter(t => t.sides === 20);
    return d20.length === 1 && d20[0].n === 1 && d20[0].sign > 0 && !d20[0].pick;
  }

  function roll(formula, mode = 'normal', draw = randomWord) {
    return evaluate(parse(formula), mode, draw);
  }

  // Batch rolls reuse parsed terms, never dice or results. Critical hits
  // repeat only the dice, retaining any keep-highest/lowest rule per set.
  function evaluate(terms, mode = 'normal', draw = randomWord, critical = false) {
    if (!modes.includes(mode)) throw new Error('Unknown roll mode.');
    if (mode !== 'normal' && !eligible(terms)) throw new Error('Advantage and disadvantage need one d20.');
    let total = 0;
    let natural = null;
    const groups = (critical ? terms.flatMap(t => t.sides ? [t,t] : [t]) : terms).map(t => {
      if (!t.sides) {
        total += t.sign * t.value;
        return t;
      }
      const special = t.sides === 20 && mode !== 'normal';
      const pick = special ? (mode === 'advantage' ? 'h' : 'l') : t.pick;
      const values = Array.from({ length: special ? 2 : t.n }, () => die(t.sides, draw));
      const order = values.map((_, i) => i);
      if (pick) order.sort((a, b) => (values[a] - values[b]) * (pick === 'h' ? -1 : 1));
      const keep = new Set(order.slice(0, t.keep));
      const faces = values.map((value, i) => ({ value, kept: keep.has(i) }));
      for (const face of faces) if (face.kept) total += t.sign * face.value;
      if (t.sides === 20 && t.sign > 0 && t.keep === 1 && terms.filter(g => g.sides === 20).length === 1) {
        natural = values[order[0]];
      }
      return { sign: t.sign, sides: t.sides, faces };
    });
    return { formula: format(terms), mode, total, natural, groups, critical };
  }
  return { die, parse, format, eligible, roll, evaluate, modes };
})();

if (typeof module === 'object') module.exports = Dice;
