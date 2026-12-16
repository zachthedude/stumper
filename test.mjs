// node test.mjs: checks every bot rule, and that every level is solvable but not trivial.
// It also checks the claims each level's "aha" text makes, so the copy can't drift from the physics.
import assert from 'node:assert/strict';
import { levels, evaluate, space, fallTime, period, checks } from './levels.js';

const bot = (id) => levels.flatMap((l) => l.bots).find((b) => b.id === id);
const lv = (id) => levels.find((l) => l.id === id);

// 1. Physics and bot rules on hand-checked cases.
assert.ok(Math.abs(fallTime(4.9) - 1) < 1e-9, '4.9 m takes 1 s');
assert.ok(Math.abs(period(100) - 2.007) < 0.001, '1 m pendulum takes about 2.01 s');
assert.equal(lv(1).correct({ mA: 1, hA: 5, mB: 5, hB: 5 }), 'same');
assert.equal(bot('hugo-fall').answer({ mA: 1, hA: 5, mB: 5, hB: 5 }), 'B');
assert.equal(bot('ari-fall').answer({ mA: 1, hA: 2, mB: 3, hB: 6 }), 'same');
assert.equal(lv(2).correct({ mL: 3, dL: 1, mR: 1, dR: 3 }), 'same');
assert.equal(bot('ada-tip').answer({ mL: 4, dL: 1, mR: 2, dR: 2 }), 'A');
assert.equal(bot('riley-tip').answer({ mL: 2, dL: 1, mR: 2, dR: 3 }), 'B');
assert.equal(lv(3).correct({ LA: 100, mA: 1, aA: 15, LB: 40, mB: 3, aB: 5 }), 'A');
assert.equal(bot('hugo-swing').answer({ mA: 1, mB: 3 }), 'A');
assert.equal(bot('fay-fly').answer({ vA: 1, vB: 4 }), 'A');
assert.equal(bot('stu-fly').answer({ vA: 1, vB: 4 }), 'B');
assert.equal(lv(5).correct({ mA: 80, vA: 90, mB: 20, vB: 40 }), 'both');
assert.equal(bot('bea-float').answer({ vA: 90, vB: 40 }), 'A');

for (const L of levels) {
  let valid = 0;
  const wins = [];
  for (const p of space(L)) {
    const r = evaluate(L, p);
    if (r.error) continue;
    valid++;
    if (r.pass) wins.push(p);
  }
  const density = wins.length / valid;
  console.log(`level ${L.id} ${L.title.padEnd(36)} ${String(wins.length).padStart(6)}/${valid} solutions (${(density * 100).toFixed(1)}%)`);

  // 2. Solvable, the start isn't already solved, the "show me" example works.
  assert.ok(wins.length > 0, `level ${L.id} has no solution`);
  assert.equal(evaluate(L, L.start).error, undefined, `level ${L.id} start is invalid`);
  assert.equal(evaluate(L, L.start).pass, false, `level ${L.id} starts solved`);
  assert.equal(evaluate(L, L.example).pass, true, `level ${L.id} example fails`);
  // 3. A real puzzle: under half of valid setups win (level 1 is the tutorial).
  if (L.id !== 1) assert.ok(density < 0.45, `level ${L.id} too easy: ${density}`);

  // 4. The aha text is true for every solution.
  const all = (f, msg) => assert.ok(wins.every(f), `level ${L.id}: ${msg}`);
  if (L.id === 2) all((p) => p.mL * p.dL === p.mR * p.dR && (p.mL > p.mR) === (p.dL < p.dR), 'every solution balances, heavy box closer in');
  if (L.id === 3) all((p) => { const a = p.LA > p.LB; return (p.mA < p.mB) === a && (p.aA > p.aB) === a && p.LA !== p.LB; }, 'longer pendulum is also lighter and wider');
  if (L.id === 4) all((p) => p.hA === p.hB && p.vA !== p.vB, 'same ledge height, different speeds');
  if (L.id === 5) all((p) => { const lightA = p.mA < p.mB; const [ml, vl, mh, vh] = lightA ? [p.mA, p.vA, p.mB, p.vB] : [p.mB, p.vB, p.mA, p.vA]; return ml < vl && mh > vh && vl < vh; }, 'lighter, smaller block floats; heavier, bigger one sinks');
  if (L.id === 6) all((p) => p.mL * p.dL === p.mR * p.dR && p.mL + p.dL !== p.mR + p.dR, 'balanced plank where adding gives unequal totals');
}

// 5. Every topic offers exactly one right reason, and every level has two hints.
for (const L of levels) {
  assert.equal(L.reasons.filter((x) => x.ok).length, 1, `level ${L.id} needs exactly one right reason`);
  assert.equal(L.hints.length, 2, `level ${L.id} needs two hints`);
}

// 6. The before/after check: valid setups, and every listed misconception gets each question wrong.
for (const [when, items] of Object.entries(checks)) {
  assert.equal(items.length, 5, `${when} check has 5 questions`);
  items.forEach((it, i) => {
    assert.equal(it.check(it.p), null, `${when} question ${i + 1} is invalid`);
    for (const b of it.bots) assert.notEqual(b.answer(it.p), it.correct(it.p), `${when} question ${i + 1}: ${b.name} gets it right`);
  });
  // Parallel forms: the same topics in the same order, with different numbers.
  if (when === 'after') items.forEach((it, i) => { assert.equal(it.topic, checks.before[i].topic); assert.notDeepEqual(it.p, checks.before[i].p); });
}
console.log('all checks passed');
