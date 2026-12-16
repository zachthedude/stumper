// Level and bot logic. Pure functions, no DOM: app.js renders it, scenes.js animates it, test.mjs checks it.
// Comparisons use cross-multiplication, never rounded decimals, so a bot is never "wrong" by rounding.

const G = 9.8;
const pick = (s) => (s > 0 ? 'A' : s < 0 ? 'B' : 'same');
const r2 = (x) => String(Math.round(x * 100) / 100);
export const fallTime = (h) => Math.sqrt((2 * h) / G); // seconds, from h metres
export const period = (cm) => 2 * Math.PI * Math.sqrt(cm / 100 / G); // seconds, small swings

/* ---------- The cast: each bot keeps one worldview across topics ---------- */

export const cast = {
  hugo: { name: 'Hugo', color: '#3A6FD8', face: { head: 'square', eyes: 'glasses', extra: 'none' }, view: 'Heavier means more of everything: faster falls, faster swings, deeper sinking.' },
  ari: { name: 'Ari', color: '#8C55D6', face: { head: 'tall', eyes: 'sleepy', extra: 'tuft' }, view: 'Thinks things fall the way Aristotle said: heavier means faster, in proportion.' },
  farah: { name: 'Farah', color: '#C2611A', face: { head: 'circle', eyes: 'wide', extra: 'bow' }, view: 'Distance from the middle is all that counts.' },
  ada: { name: 'Ada', color: '#0F7F92', face: { head: 'hex', eyes: 'dot', extra: 'antenna' }, view: 'When two things matter, she adds them up.' },
  riley: { name: 'Riley', color: '#66741A', face: { head: 'square', eyes: 'dot', extra: 'cap' }, view: 'Checks weight first and uses distance only to break a tie.' },
  wendy: { name: 'Wendy', color: '#C23B7E', face: { head: 'circle', eyes: 'glasses', extra: 'tuft' }, view: 'Bigger swings must take longer.' },
  fay: { name: 'Fay', color: '#19936B', face: { head: 'tall', eyes: 'wide', extra: 'bow' }, view: 'Fast things glide, so they stay up longer.' },
  stu: { name: 'Stu', color: '#B24A2C', face: { head: 'hex', eyes: 'sleepy', extra: 'cap' }, view: 'Faster gets everywhere first, the ground included.' },
  bea: { name: 'Bea', color: '#8A5E0F', face: { head: 'circle', eyes: 'dot', extra: 'antenna' }, view: 'Big things float and small things sink.' },
};
const bot = (who, fields) => ({ ...cast[who], who, ...fields });

/* ---------- Topic 1: falling ---------- */

const falling = {
  topic: 'Falling', scene: 'fall',
  slots: [
    { k: 'mA', min: 1, max: 5, unit: 'kg', name: 'Ball A mass' }, { k: 'hA', min: 1, max: 10, unit: 'm', name: 'Ball A drop height' },
    { k: 'mB', min: 1, max: 5, unit: 'kg', name: 'Ball B mass' }, { k: 'hB', min: 1, max: 10, unit: 'm', name: 'Ball B drop height' },
  ],
  setup: ['Ball A has a mass of {mA} kg and is dropped from {hA} m.', 'Ball B has a mass of {mB} kg and is dropped from {hB} m.'],
  ask: 'Both are let go at the same moment. Which hits the ground first? Ignore air resistance.',
  check: (p) => (p.mA === p.mB && p.hA === p.hB ? 'Make the two balls different in some way.' : null),
  correct: (p) => pick(p.hB - p.hA),
  options: () => ['A', 'B', 'same'],
  label: (a) => ({ A: 'Ball A first', B: 'Ball B first', same: 'Same time' }[a]),
  explain: (p) => `Only the height matters. From ${p.hA} m, ball A takes ${r2(fallTime(p.hA))} s. From ${p.hB} m, ball B takes ${r2(fallTime(p.hB))} s.`,
  idea: 'Gravity pulls harder on a heavier ball, but a heavier ball is also harder to speed up. The two effects cancel exactly, so every ball gains 9.8 m/s of speed each second.',
  reasons: [
    { ok: false, text: 'Gravity pulls on every ball with the same force, whatever its mass.', note: 'Gravity pulls a 5 kg ball five times harder than a 1 kg ball. They still fall together because the 5 kg ball is also five times harder to speed up.' },
    { ok: true, text: 'A heavier ball gets a stronger pull, but it is just as much harder to speed up, so every ball speeds up at the same rate.', note: 'The pull and the resistance to speeding up both grow with mass, so they cancel.' },
    { ok: false, text: 'Falling balls move at a steady speed, so a higher drop just takes longer.', note: 'Falling balls speed up the whole way down, gaining 9.8 m/s every second. That is why a drop from 4 times higher takes only twice as long.' },
  ],
};
const hugoFall = bot('hugo', {
  id: 'hugo-fall', rule: 'Heavier things fall faster.', bug: 'heavier things fall faster',
  answer: (p) => pick(p.mA - p.mB),
  work: (p) => [`A is ${p.mA} kg, B is ${p.mB} kg.`, p.mA === p.mB ? 'Same weight, so they land together.' : `${pick(p.mA - p.mB)} is heavier, so it lands first.`],
  why: 'Gravity does pull harder on a heavier ball, but the heavier ball is just as much harder to get moving. Every ball speeds up at the same rate.',
});
const ariFall = bot('ari', {
  id: 'ari-fall', rule: 'Fall time is height divided by weight.', bug: "Aristotle's law of falling",
  answer: (p) => pick(p.hB * p.mA - p.hA * p.mB),
  work: (p) => [`A: ${p.hA} ÷ ${p.mA} = ${r2(p.hA / p.mA)}.`, `B: ${p.hB} ÷ ${p.mB} = ${r2(p.hB / p.mB)}.`,
    p.hB * p.mA === p.hA * p.mB ? 'Same number, same time.' : `Smaller number lands first: ${pick(p.hB * p.mA - p.hA * p.mB)}.`],
  why: 'Aristotle taught this around 350 BC, and it was the standard view for nearly 2,000 years. In 1586 Simon Stevin dropped two lead balls, one ten times heavier, from a church tower in Delft. They landed together.',
});

/* ---------- Topic 2: the balance plank ---------- */

const plank = {
  topic: 'Balance', scene: 'tip',
  slots: [
    { k: 'mL', min: 1, max: 6, unit: 'kg', name: 'Left box mass' }, { k: 'dL', min: 1, max: 4, unit: 'm', name: 'Left box distance from the middle' },
    { k: 'mR', min: 1, max: 6, unit: 'kg', name: 'Right box mass' }, { k: 'dR', min: 1, max: 4, unit: 'm', name: 'Right box distance from the middle' },
  ],
  setup: ['A {mL} kg box sits {dL} m left of the middle.', 'A {mR} kg box sits {dR} m right of the middle.'],
  ask: 'The plank is let go. Which way does it tip?',
  check: () => null,
  correct: (p) => pick(p.mL * p.dL - p.mR * p.dR),
  options: () => ['A', 'B', 'same'],
  label: (a) => ({ A: 'Tips left', B: 'Tips right', same: 'Balances' }[a]),
  explain: (p) => {
    const l = p.mL * p.dL, r = p.mR * p.dR;
    return `Weight × distance decides it. Left: ${p.mL} × ${p.dL} = ${l}. Right: ${p.mR} × ${p.dR} = ${r}. ${l === r ? 'Equal, so the plank balances.' : `${l > r ? 'Left' : 'Right'} is bigger, so that side goes down.`}`;
  },
  idea: 'A box twice as far from the middle turns the plank twice as hard. That is how a small child can balance a heavy adult on a seesaw: by sitting farther out.',
  reasons: [
    { ok: false, text: 'Each box turns the plank by its weight plus its distance from the middle.', note: 'Adding mixes up kilograms and metres. Doubling the distance doubles the turning effect, and only multiplying gets that right.' },
    { ok: false, text: 'The heavier box wins, unless the boxes have the same mass. Then the farther one wins.', note: 'Distance counts every time, not only in a tie: 1 kg at 4 m out-turns 3 kg at 1 m.' },
    { ok: true, text: 'Each box turns the plank by its weight times its distance from the middle. The bigger turn wins.', note: 'Weight × distance is the turning effect. Physicists call it torque.' },
  ],
};
const tipWord = (s, what) => (s === 'same' ? `Same ${what}, so it balances.` : `So it tips ${s === 'A' ? 'left' : 'right'}.`);
const hugoTip = bot('hugo', {
  id: 'hugo-tip', rule: 'The heavier side goes down.', bug: 'weight only',
  answer: (p) => pick(p.mL - p.mR),
  work: (p) => [`Left ${p.mL} kg, right ${p.mR} kg.`, tipWord(pick(p.mL - p.mR), 'weight')],
  why: 'Weight is only half the story. A light box far from the middle can out-turn a heavy box close to it.',
});
const farahTip = bot('farah', {
  id: 'farah-tip', rule: 'The box farther from the middle wins.', bug: 'distance only',
  answer: (p) => pick(p.dL - p.dR),
  work: (p) => [`Left box ${p.dL} m out, right box ${p.dR} m out.`, tipWord(pick(p.dL - p.dR), 'distance')],
  why: 'Distance is only half the story. A heavy box close in can out-turn a light box far out.',
});
const adaTip = bot('ada', {
  id: 'ada-tip', rule: 'Add weight and distance. The bigger total goes down.', bug: 'adding instead of multiplying',
  answer: (p) => pick(p.mL + p.dL - (p.mR + p.dR)),
  work: (p) => [`Left: ${p.mL} + ${p.dL} = ${p.mL + p.dL}.`, `Right: ${p.mR} + ${p.dR} = ${p.mR + p.dR}.`, tipWord(pick(p.mL + p.dL - (p.mR + p.dR)), 'total')],
  why: 'Weight and distance multiply. 4 kg at 1 m balances 2 kg at 2 m (4 = 4), but adding gives 5 against 4.',
});
const rileyTip = bot('riley', {
  id: 'riley-tip', rule: 'Weight first. Only if the weights match, the farther box wins.', bug: 'distance only as a tie-breaker',
  answer: (p) => (p.mL !== p.mR ? pick(p.mL - p.mR) : pick(p.dL - p.dR)),
  work: (p) => (p.mL !== p.mR ? [`Left ${p.mL} kg, right ${p.mR} kg.`, `Weights differ, so ignore distance. ${tipWord(pick(p.mL - p.mR), 'weight')}`]
    : ['Same weights, so check distance.', `Left ${p.dL} m, right ${p.dR} m. ${tipWord(pick(p.dL - p.dR), 'distance')}`]),
  why: 'Riley treats distance as a tie-breaker. But distance counts every time: a light box far out can beat a heavy box near the middle.',
});

/* ---------- Topic 3: pendulums ---------- */

const pendulums = {
  topic: 'Pendulums', scene: 'swing',
  slots: [
    { k: 'LA', min: 20, max: 100, step: 20, unit: 'cm', name: 'Pendulum A string length' }, { k: 'mA', min: 1, max: 5, unit: 'kg', name: 'Pendulum A ball mass' }, { k: 'aA', min: 5, max: 15, step: 5, unit: '°', name: 'Pendulum A pull-back angle' },
    { k: 'LB', min: 20, max: 100, step: 20, unit: 'cm', name: 'Pendulum B string length' }, { k: 'mB', min: 1, max: 5, unit: 'kg', name: 'Pendulum B ball mass' }, { k: 'aB', min: 5, max: 15, step: 5, unit: '°', name: 'Pendulum B pull-back angle' },
  ],
  setup: ['Pendulum A has a {LA} cm string and a {mA} kg ball, pulled back {aA}°.', 'Pendulum B has a {LB} cm string and a {mB} kg ball, pulled back {aB}°.'],
  ask: 'Which one takes longer to swing there and back? Times within 1% count as the same.',
  check: (p) => (p.LA === p.LB && p.mA === p.mB && p.aA === p.aB ? 'Make the two pendulums different in some way.' : null),
  correct: (p) => pick(p.LA - p.LB),
  options: () => ['A', 'B', 'same'],
  label: (a) => ({ A: 'A takes longer', B: 'B takes longer', same: 'Same time' }[a]),
  explain: (p) => `Only the string length matters. A takes ${r2(period(p.LA))} s per swing, B takes ${r2(period(p.LB))} s. At 15° or less, the pull-back angle changes the time by under half a percent, and the mass changes nothing.`,
  idea: 'A heavier weight is pulled harder but is harder to move, so mass cancels out. A wider swing has farther to go, but it also moves faster, so the time stays almost exactly the same. Only a longer string slows it down.',
  reasons: [
    { ok: true, text: 'Only the string length sets the time. The mass changes nothing, and a small pull-back angle changes almost nothing.', note: 'For small swings, a pendulum\'s time depends only on its length and on gravity.' },
    { ok: false, text: 'A longer string gives the ball a longer path at the same speed, so double the length means double the time.', note: 'The ball on a longer string also moves faster at the bottom. Doubling the length makes the time only about 1.4 times longer.' },
    { ok: false, text: 'A heavier ball swings faster, so you have to compare the masses as well as the lengths.', note: 'Mass makes no difference. A heavier ball is pulled harder but is just as much harder to move, the same as in a fall.' },
  ],
};
const hugoSwing = bot('hugo', {
  id: 'hugo-swing', rule: 'Heavier weights swing faster.', bug: 'heavier swings faster',
  answer: (p) => pick(p.mB - p.mA),
  work: (p) => [`A has ${p.mA} kg, B has ${p.mB} kg.`, p.mA === p.mB ? 'Same weight, same time.' : `${pick(p.mA - p.mB)} is heavier and faster, so ${pick(p.mB - p.mA)} takes longer.`],
  why: 'Gravity pulls a heavy weight harder, but it is also harder to move. The two cancel, exactly as they do in a fall.',
});
const wendySwing = bot('wendy', {
  id: 'wendy-swing', rule: 'A wider swing takes longer.', bug: 'wider swings take longer',
  answer: (p) => pick(p.aA - p.aB),
  work: (p) => [`A goes back ${p.aA}°, B goes back ${p.aB}°.`, p.aA === p.aB ? 'Same swing, same time.' : `${pick(p.aA - p.aB)} swings wider, so it takes longer.`],
  why: 'A wider swing has farther to travel, but it also moves faster through the bottom. For small swings the two cancel almost exactly.',
});

/* ---------- Topic 4: rolling off a ledge ---------- */

const ledge = {
  topic: 'Motion', scene: 'fly',
  slots: [
    { k: 'hA', min: 1, max: 3, unit: 'm', name: 'Ball A ledge height' }, { k: 'vA', min: 0, max: 5, unit: 'm/s', name: 'Ball A sideways speed' },
    { k: 'hB', min: 1, max: 3, unit: 'm', name: 'Ball B ledge height' }, { k: 'vB', min: 0, max: 5, unit: 'm/s', name: 'Ball B sideways speed' },
  ],
  setup: ['Ball A leaves a {hA} m ledge moving sideways at {vA} m/s.', 'Ball B leaves a {hB} m ledge moving sideways at {vB} m/s.'],
  ask: 'Both leave their ledge at the same moment. Which hits the ground first? Ignore air resistance.',
  check: (p) => (p.vA === p.vB && p.hA === p.hB ? 'Make the two balls different in some way.' : null),
  correct: (p) => pick(p.hB - p.hA),
  options: () => ['A', 'B', 'same'],
  label: (a) => ({ A: 'Ball A first', B: 'Ball B first', same: 'Same time' }[a]),
  explain: (p) => `Sideways speed doesn't change the fall. From ${p.hA} m, ball A lands after ${r2(fallTime(p.hA))} s. From ${p.hB} m, ball B lands after ${r2(fallTime(p.hB))} s.`,
  idea: 'Gravity only pulls down. The sideways motion and the falling happen together without changing each other, so the height of the ledge alone sets the landing time.',
  reasons: [
    { ok: false, text: 'A ball only starts to fall once its sideways speed runs out.', note: 'That is cartoon physics. A real ball starts curving down the moment it leaves the ledge, at any speed.' },
    { ok: false, text: 'Sideways speed adds to falling speed, so a faster ball also falls faster.', note: 'Sideways speed only moves a ball sideways. Its downward speed comes from gravity alone, exactly as for a ball that is simply dropped.' },
    { ok: true, text: 'Gravity pulls each ball down the same way whether it moves sideways or not, so only the height decides.', note: 'Sideways motion and falling happen together without changing each other.' },
  ],
};
const fayFly = bot('fay', {
  id: 'fay-fly', rule: 'Faster balls glide, so they stay up longer.', bug: 'fast things stay up longer',
  answer: (p) => pick(p.vB - p.vA),
  work: (p) => [`A leaves at ${p.vA} m/s, B at ${p.vB} m/s.`, p.vA === p.vB ? 'Same speed, same time.' : `${pick(p.vA - p.vB)} glides longer, so ${pick(p.vB - p.vA)} lands first.`],
  why: 'Nothing holds a fast ball up. It falls exactly as fast as a dropped ball; it just covers more ground on the way down.',
});
const stuFly = bot('stu', {
  id: 'stu-fly', rule: 'The faster ball gets everywhere first, including the ground.', bug: 'speed carries over into falling',
  answer: (p) => pick(p.vA - p.vB),
  work: (p) => [`A leaves at ${p.vA} m/s, B at ${p.vB} m/s.`, p.vA === p.vB ? 'Same speed, same time.' : `${pick(p.vA - p.vB)} is faster, so it lands first.`],
  why: 'Sideways speed carries a ball sideways, not down. Pulling it down is gravity\'s job alone.',
});

/* ---------- Topic 5: floating ---------- */

export const floats = (m, v) => m < v; // density below water's 1 g/cm³
const floating = {
  topic: 'Floating', scene: 'float',
  slots: [
    { k: 'mA', min: 10, max: 90, step: 10, unit: 'g', name: 'Block A mass' }, { k: 'vA', min: 10, max: 90, step: 10, unit: 'cm³', name: 'Block A volume' },
    { k: 'mB', min: 10, max: 90, step: 10, unit: 'g', name: 'Block B mass' }, { k: 'vB', min: 10, max: 90, step: 10, unit: 'cm³', name: 'Block B volume' },
  ],
  setup: ['Block A has a mass of {mA} g and a volume of {vA} cm³.', 'Block B has a mass of {mB} g and a volume of {vB} cm³.'],
  ask: 'Both go into a tank of water. Which ones float?',
  check: (p) => (p.mA === p.vA || p.mB === p.vB ? 'A block exactly as dense as water just hovers. Change one of its numbers.'
    : p.mA === p.mB ? 'Give the blocks different masses.' : p.vA === p.vB ? 'Give the blocks different sizes.' : null),
  correct: (p) => { const a = floats(p.mA, p.vA), b = floats(p.mB, p.vB); return a && b ? 'both' : a ? 'A' : b ? 'B' : 'none'; },
  options: () => ['A', 'B', 'both', 'none'],
  label: (a) => ({ A: 'Only A floats', B: 'Only B floats', both: 'Both float', none: 'Both sink' }[a]),
  explain: (p) => {
    const d = (m, v) => `${m} ÷ ${v} = ${r2(m / v)} g/cm³, so it ${floats(m, v) ? 'floats' : 'sinks'}`;
    return `Density is mass ÷ volume, and water's is 1 g/cm³. A: ${d(p.mA, p.vA)}. B: ${d(p.mB, p.vB)}.`;
  },
  idea: 'What matters is how heavy a block is for its size. Anything less dense than water floats, and the share of it under water equals its density: a 0.5 g/cm³ block floats half under.',
  reasons: [
    { ok: false, text: 'Water can hold up anything under a certain weight, so light blocks float.', note: 'There is no weight limit: a tiny pebble sinks and a huge log floats. What matters is mass compared with volume.' },
    { ok: true, text: 'A block floats if its mass in grams is less than its volume in cm³, which means it is less dense than water.', note: 'Water has a density of 1 g/cm³, so that comparison is the whole test.' },
    { ok: false, text: 'Bigger blocks float, because the water has more of them to push up on.', note: 'A bigger block does get a bigger push from the water, but it is usually heavier too. Only mass compared with volume says which wins.' },
  ],
};
const hugoFloat = bot('hugo', {
  id: 'hugo-float', rule: 'Heavy things sink, light things float.', bug: 'heavy things sink',
  answer: (p) => (p.mA > p.mB ? 'B' : 'A'),
  work: (p) => [`A is ${p.mA} g, B is ${p.mB} g.`, `${p.mA > p.mB ? 'A' : 'B'} is heavier, so it sinks and ${p.mA > p.mB ? 'B' : 'A'} floats.`],
  why: 'A big log is heavy and floats; a small coin is light and sinks. Weight alone can\'t tell you.',
});
const beaFloat = bot('bea', {
  id: 'bea-float', rule: 'Big things float, small things sink.', bug: 'big things float',
  answer: (p) => (p.vA > p.vB ? 'A' : 'B'),
  work: (p) => [`A is ${p.vA} cm³, B is ${p.vB} cm³.`, `${p.vA > p.vB ? 'A' : 'B'} is bigger, so it floats and ${p.vA > p.vB ? 'B' : 'A'} sinks.`],
  why: 'A big rock sinks and a tiny cork floats. Size alone can\'t tell you.',
});

/* ---------- The levels ---------- */

export const levels = [
  {
    ...falling, id: 1, title: "Galileo's drop", hints: ['Both bots let the masses change their answer. What really decides when a ball lands?', 'Drop both balls from the same height and make one of them much heavier. Which ball do the bots pick?'], goal: { type: 'trap' },
    brief: 'Hugo and Ari both think weight decides how fast things fall. Set up a drop that proves them both wrong.',
    start: { mA: 4, hA: 2, mB: 1, hB: 6 }, example: { mA: 1, hA: 5, mB: 5, hB: 5 },
    bots: [hugoFall, ariFall],
    aha: 'The story goes that Galileo dropped a heavy ball and a light ball from the Leaning Tower of Pisa. Historians doubt he did, but the result holds: from the same height they land together, whatever their masses. Only the heights decide who lands first.',
  },
  {
    ...plank, id: 2, title: 'Tell them apart', hints: ['Hugo only looks at mass and Farah only looks at distance. You need a plank where neither one is right, and they disagree with each other.', 'Try a plank that balances: put the heavy box close to the middle and the light box farther out, so mass × distance is equal on both sides.'], goal: { type: 'diagnose' },
    brief: 'Catching both bots is not enough if they give the same wrong answer, because then a wrong answer doesn\'t show which mistake a student made. Make Hugo and Farah each give a different wrong answer.',
    start: { mL: 4, dL: 1, mR: 2, dR: 1 }, example: { mL: 3, dL: 1, mR: 1, dR: 3 },
    bots: [hugoTip, farahTip],
    aha: 'Only a balanced plank works, with the heavy box close in and the light box far out. Hugo says it tips toward the heavy box, Farah says it tips toward the far one, and it doesn\'t tip at all.',
  },
  {
    ...pendulums, id: 3, title: 'The question that hides everything', hints: ['Hugo picks the lighter pendulum, Wendy picks the wider swing, and really only the string length counts.', 'Give one pendulum the longer string, and make that same pendulum the lighter one and the wider swing. Then both bots point at it, for the wrong reasons.'], goal: { type: 'disguise', right: ['hugo-swing', 'wendy-swing'] },
    brief: 'Now flip it. Set up two pendulums that both bots get right, each using a broken rule.',
    start: { LA: 60, mA: 2, aA: 10, LB: 60, mB: 4, aB: 10 }, example: { LA: 100, mA: 1, aA: 15, LB: 40, mB: 3, aB: 5 },
    bots: [hugoSwing, wendySwing],
    aha: 'Marked as a test question, this one gives both bots full marks. A question like this cannot tell a right idea from a wrong one, which is how a misconception can survive years of good grades.',
  },
  {
    ...ledge, id: 4, title: 'Off the ledge', hints: ['Fay bets on the slow ball landing first and Stu bets on the fast one. What setup makes both bets wrong?', 'Put both balls on ledges of the same height and give them different sideways speeds.'], goal: { type: 'diagnose' },
    brief: 'Fay and Stu both think sideways speed changes how fast a ball falls, in opposite ways. Catch them both, with a different wrong answer each.',
    start: { hA: 1, vA: 0, hB: 2, vB: 4 }, example: { hA: 2, vA: 1, hB: 2, vB: 4 },
    bots: [fayFly, stuFly],
    aha: 'Use two ledges of the same height and two different speeds. Fay bets on the slow ball, Stu bets on the fast one, and they hit the ground at the same moment.',
  },
  {
    ...floating, id: 5, title: 'Where mistakes hide', hints: ['Hugo says the lighter block floats and Bea says the bigger block floats. You want Hugo right and Bea wrong.', 'Make the lighter block also the smaller one, with less mass than volume so it floats. Make the heavier, bigger block dense enough to sink.'], goal: { type: 'disguise', right: ['hugo-float'], wrong: ['bea-float'] },
    brief: 'Hugo has a real misconception, but it is hard to spot. Find two blocks where Hugo gets the right answer and Bea does not.',
    start: { mA: 30, vA: 60, mB: 80, vB: 40 }, example: { mA: 20, vA: 30, mB: 60, vB: 50 },
    bots: [hugoFloat, beaFloat],
    aha: 'Hugo is right whenever the lighter block also happens to be the less dense one. Each time that happens, "heavy things sink" looks confirmed, even though it is right for the wrong reason.',
  },
  {
    ...plank, id: 6, title: 'Four rules, one plank', hints: ['Hugo watches mass, Farah watches distance, Ada adds the two, and Riley checks mass first. Which kind of plank fools Hugo, Farah and Riley at once?', 'A balanced plank fools Hugo, Farah and Riley. Then pick numbers where mass + distance comes out different on the two sides, so Ada is wrong too.'], goal: { type: 'trap' },
    brief: 'Psychologist Robert Siegler used balance planks like this one to work out which rule a child was using. Here are four rules like the ones he studied. Set up one plank that all four get wrong.',
    start: { mL: 3, dL: 1, mR: 1, dR: 3 }, example: { mL: 4, dL: 1, mR: 2, dR: 2 },
    bots: [hugoTip, farahTip, adaTip, rileyTip],
    aha: 'Every one of these rules works on easy planks. Only a balanced plank with the heavy box close in catches all four, and it has to be one where adding gives unequal totals, like 4 kg at 1 m against 2 kg at 2 m.',
  },
];

// The before and after check: one question per topic, with different numbers each time.
// Every question is one the topic's misconceptions get wrong, so a right answer means something.
const checkItem = (topic, bots, p) => ({ ...topic, bots, p });
export const checks = {
  before: [
    checkItem(falling, [hugoFall], { mA: 1, hA: 4, mB: 5, hB: 4 }),
    checkItem(plank, [hugoTip, farahTip], { mL: 2, dL: 3, mR: 3, dR: 2 }),
    checkItem(pendulums, [hugoSwing, wendySwing], { LA: 40, mA: 1, aA: 15, LB: 80, mB: 4, aB: 5 }),
    checkItem(ledge, [fayFly, stuFly], { hA: 2, vA: 0, hB: 2, vB: 4 }),
    checkItem(floating, [hugoFloat], { mA: 40, vA: 50, mB: 20, vB: 10 }),
  ],
  after: [
    checkItem(falling, [hugoFall], { mA: 5, hA: 3, mB: 2, hB: 3 }),
    checkItem(plank, [hugoTip, farahTip], { mL: 4, dL: 1, mR: 1, dR: 4 }),
    checkItem(pendulums, [hugoSwing, wendySwing], { LA: 100, mA: 5, aA: 5, LB: 60, mB: 2, aB: 15 }),
    checkItem(ledge, [fayFly, stuFly], { hA: 3, vA: 5, hB: 3, vB: 1 }),
    checkItem(floating, [hugoFloat], { mA: 30, vA: 20, mB: 60, vB: 80 }),
  ],
};

export const findLevel = (id) => levels.find((l) => l.id === Number(id));
export const fill = (line, p) => line.replace(/\{(\w+)\}/g, (_, k) => p[k]);
export const prompt = (lv, p) => [...lv.setup.map((l) => fill(l, p)), lv.ask].join(' ');

/* ---------- Evaluation ---------- */

function conditions(lv, correct, ans) {
  const g = lv.goal, name = (id) => lv.bots.find((b) => b.id === id).name;
  if (g.type === 'disguise') {
    return [
      ...g.right.map((id) => ({ text: `${name(id)} gets it right`, pass: ans[id] === correct })),
      ...(g.wrong || []).map((id) => ({ text: `${name(id)} gets it wrong`, pass: ans[id] !== correct })),
    ];
  }
  const out = lv.bots.map((b) => ({ text: `${b.name} answers wrong`, pass: ans[b.id] !== correct }));
  if (g.type === 'diagnose') {
    out.push({ text: `${lv.bots.map((b) => b.name).join(' and ')} give different answers`, pass: new Set(lv.bots.map((b) => ans[b.id])).size === lv.bots.length });
  }
  return out;
}

export function evaluate(lv, p) {
  const error = lv.check(p);
  if (error) return { error };
  const correct = lv.correct(p);
  const answers = Object.fromEntries(lv.bots.map((b) => [b.id, b.answer(p)]));
  const conds = conditions(lv, correct, answers);
  return { correct, answers, conds, pass: conds.every((c) => c.pass), options: lv.options(p) };
}

// Every allowed combination of numbers, for the solver in test.mjs.
export function* space(lv) {
  const ranges = lv.slots.map((s) => {
    const out = [];
    for (let v = s.min; v <= s.max; v += s.step || 1) out.push(v);
    return out;
  });
  const rec = function* (i, acc) {
    if (i === ranges.length) { yield { ...acc }; return; }
    for (const v of ranges[i]) { acc[lv.slots[i].k] = v; yield* rec(i + 1, acc); }
  };
  yield* rec(0, {});
}
