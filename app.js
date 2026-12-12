import { levels, findLevel, evaluate, prompt, cast, checks } from './levels.js';
import { scenes, still, play, seek } from './scenes.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const main = $('#main');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const allBots = [...new Map(levels.flatMap((l) => l.bots).map((b) => [b.id, b])).values()];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- Saved progress ---------- */

const STORE = 'stumper.physics.v1';
const blank = () => ({ params: {}, solved: {}, bank: [], reads: {}, keys: { right: 0, total: 0, misses: [] }, tries: {}, why: [], hints: {}, check: {} });
// Keeps only the parts of saved progress that have the right shape, so a damaged save can't break a page.
function load() {
  const d = blank();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* unreadable: start fresh */ }
  if (s && typeof s === 'object') {
    for (const k of Object.keys(d)) if (s[k] && typeof s[k] === 'object' && Array.isArray(s[k]) === Array.isArray(d[k])) d[k] = s[k];
  }
  d.keys = { ...blank().keys, ...d.keys };
  if (!Array.isArray(d.keys.misses)) d.keys.misses = [];
  return d;
}
let S = load();
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* private mode: progress just isn't kept */ } };

/* ---------- Bot faces ---------- */

const HEADS = {
  circle: '<circle cx="32" cy="35" r="22"/>',
  square: '<rect x="11" y="14" width="42" height="42" rx="11"/>',
  hex: '<path d="M32 12 52 23.5v23L32 58 12 46.5v-23Z"/>',
  tall: '<rect x="14" y="10" width="36" height="48" rx="18"/>',
};
const EXTRAS = {
  tuft: '<path d="M27 14c0-5 2-8 5-9M32 13c1-5 3-8 7-9" fill="none"/>',
  cap: '<path d="M14 24c1-13 35-13 36 0Z" fill="var(--ink)"/><path d="M44 23h14" fill="none"/>',
  bow: '<path d="M46 14l9-5v11zM46 14l-9-5v11z" fill="#fff"/>',
  antenna: '<path d="M32 13V5" fill="none"/><circle cx="32" cy="5" r="3" fill="#fff"/>',
  none: '',
};
const eyePair = (r, pupil, dy = 0) => [25, 39].map((x) =>
  `<circle cx="${x}" cy="32" r="${r}" fill="#fff"/><circle cx="${x + 1}" cy="${32 + dy}" r="${pupil}" fill="var(--ink)" stroke="none"/>`).join('');
const EYES = {
  dot: eyePair(5, 2.2),
  wide: eyePair(6.5, 2.6),
  glasses: eyePair(6, 2.2) + '<path d="M31 32h2" fill="none"/>',
  sleepy: [25, 39].map((x) => `<path d="M${x - 6} 31a6 6 0 0 0 12 0Z" fill="#fff"/>`).join(''),
};
function face(b, mood = 'idle') {
  const eyes = mood === 'trapped' ? eyePair(6.5, 1.8, -3) : mood === 'lucky' ? '<path d="M20 33q5-6 10 0M34 33q5-6 10 0" fill="none"/>' : EYES[b.face.eyes];
  const mouth = mood === 'trapped' ? '<circle cx="32" cy="45" r="3.2" fill="var(--ink)"/>'
    : mood === 'lucky' ? '<path d="M24 42q8 8 16 0" fill="none"/>' : '<path d="M27 45h10" fill="none"/>';
  return `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><g stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="${b.color}">${EXTRAS[b.face.extra]}${HEADS[b.face.head]}${eyes}${mouth}</g></svg>`;
}

/* ---------- Shared pieces ---------- */

const deskHTML = (b, predict = true) => `
  <article class="desk" id="desk-${b.id}" aria-label="${b.name}">
    <div class="desk-head">${face(b)}<div><h3>${b.name}</h3><p class="rule">${esc(b.rule)}</p></div></div>
    ${predict ? `<fieldset class="predict"><legend>${b.name} will say</legend><div class="chips" data-bot="${b.id}"></div></fieldset>` : ''}
    <div class="work" hidden><ol></ol></div>
    <p class="read" hidden></p>
  </article>`;

// Writes a bot's working line by line, then stamps it.
async function animateDesk(desk, b, lines, finalLabel, right) {
  const work = $('.work', desk), ol = $('ol', work);
  $('.stamp', desk)?.remove();
  desk.classList.remove('trapped', 'lucky');
  ol.innerHTML = '';
  work.hidden = false;
  for (const l of lines) { ol.insertAdjacentHTML('beforeend', `<li>${esc(l)}</li>`); await wait(320); }
  ol.insertAdjacentHTML('beforeend', `<li class="final">Answer: ${esc(finalLabel)}</li>`);
  await wait(260);
  const mood = right ? 'lucky' : 'trapped';
  desk.classList.add(mood);
  $('.face', desk).outerHTML = face(b, mood);
  work.insertAdjacentHTML('afterend', `<div class="stamp">${right ? 'Lucky' : 'Trapped'}</div>`);
}

const chipsHTML = (name, options, label) => options.map((o) =>
  `<label class="chip"><input type="radio" name="${name}" value="${esc(o)}"><span>${esc(label(o))}</span></label>`).join('');
const reasonsHTML = (name, reasons) => reasons.map((x, i) =>
  `<label class="chip"><input type="radio" name="${name}" value="${i}"><span>${esc(x.text)}</span></label>`).join('');
const picked = (name) => $(`input[name="${name}"]:checked`)?.value ?? null;
const setupText = (lv, p) => lv.setup.map((l) => `<p>${esc(l.replace(/\{(\w+)\}/g, (_, k) => p[k]))}</p>`).join('');

/* ---------- Home ---------- */

function renderHome() {
  const lv = levels[0], p = lv.example;
  main.innerHTML = `
    <section class="hero">
      <div>
        <h1>Write the question that fools the bots.</h1>
        <p class="lead">Each bot here believes one real physics misconception, like heavy things falling faster. Your job is to set up an experiment that proves it wrong. You can't trap a misconception you don't understand.</p>
        <div class="cta">
          <a class="btn" href="#/level/1">Start level 1</a>
          <a class="btn ghost" href="#/check/before">${S.check.before ? 'Retake the 5-question check' : 'Take the 5-question check first'}</a>
        </div>
        <p class="meta">Six levels, about ten minutes, no sign-in. The check is optional: it gives you a before-and-after score.</p>
      </div>
      <div class="demo">
        <div class="paper">
          <div class="setup-text">${setupText(lv, p)}<p class="ask">${esc(lv.ask)}</p></div>
          <canvas class="scene" id="demo-scene" role="img" aria-label="Animation: the two balls are dropped from 5 m and land at the same moment."></canvas>
        </div>
        <div class="desks">${lv.bots.map((b) => deskHTML(b, false)).join('')}</div>
      </div>
    </section>
    <section class="home-sec">
      <h2>Why trap a bot?</h2>
      <div class="body">
        <p>A right answer doesn't prove you understand. A student can believe heavy things fall faster and still score well, as long as the test questions happen to agree with that belief.</p>
        <p>Stumper turns the test around. To catch a misconception, you have to know exactly where it breaks. Before each run you give your own answer and your reason, then an animation plays the real experiment with your numbers. Your report keeps right answers and right reasons apart, because a test score can't.</p>
      </div>
    </section>
    <section class="home-sec">
      <h2>Meet the class</h2>
      <ul class="roster">${Object.values(cast).map((b) => `<li>${face(b)}<div><strong>${b.name}</strong><p>${esc(b.view)}</p></div></li>`).join('')}</ul>
    </section>`;
  const canvas = $('#demo-scene'), r = evaluate(lv, p);
  still(canvas, scenes[lv.scene], p);
  const desks = lv.bots.map((b) => $(`#desk-${b.id}`)); // grab now: a level page reuses these ids
  lv.bots.forEach(async (b, i) => {
    await wait(500 + i * 350);
    if (desks[i].isConnected) await animateDesk(desks[i], b, b.work(p), lv.label(r.answers[b.id]), r.answers[b.id] === r.correct);
    if (i === lv.bots.length - 1 && canvas.isConnected) { await wait(300); play(canvas, scenes[lv.scene], p); }
  });
}

/* ---------- Level ---------- */

function questionHTML(lv, p) {
  const input = (k, before) => {
    const s = lv.slots.find((x) => x.k === k);
    return `<input type="number" inputmode="numeric" data-k="${k}" min="${s.min}" max="${s.max}" step="${s.step || 1}" value="${p[k]}" style="width:${String(s.max).length + 1.6}ch" aria-label="${esc(`${before.trim()} (${s.unit})`)}">`;
  };
  const lineHTML = (l) => {
    let prev = 0, out = '';
    l.replace(/\{(\w+)\}/g, (m, k, at) => { out += esc(l.slice(prev, at)) + input(k, l.slice(prev, at)); prev = at + m.length; return m; });
    return `<p>${out}${esc(l.slice(prev))}</p>`;
  };
  return `${lv.setup.map(lineHTML).join('')}<p class="ask">${esc(lv.ask)}</p>`;
}

const PASS_HEAD = { trap: 'Trap set.', diagnose: 'Diagnostic question written.', disguise: 'Lucky question found.' };

function renderLevel(lv) {
  const p = { ...lv.start, ...(S.params[lv.id] || {}) };
  const scene = scenes[lv.scene];
  const goals = evaluate(lv, lv.example).conds;
  main.innerHTML = `
    <section class="level" aria-labelledby="lv-title">
      <p class="where">Level ${lv.id} of ${levels.length}: ${lv.topic}</p>
      <h1 id="lv-title">${esc(lv.title)}</h1>
      <p class="brief">${esc(lv.brief)}</p>
      <ul class="goal" aria-label="Goal">${goals.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>
      <div class="hints" id="hints" aria-live="polite"></div>

      <h2 class="step"><span>1</span> Set up the experiment</h2>
      <div class="paper">
        <div class="setup-text q">${questionHTML(lv, p)}</div>
        <canvas class="scene" id="preview" role="img"></canvas>
      </div>
      <p class="check" id="check" role="status"></p>
      ${lv.id === 1 ? '<p class="tip">Click a number to type a new one, or use the arrow keys. The sketch updates as you go.</p>' : ''}

      <h2 class="step"><span>2</span> Answer it yourself, then predict each bot</h2>
      <fieldset class="key"><legend>Answer key: what really happens?</legend><div class="chips" id="key-chips"></div></fieldset>
      <fieldset class="key why"><legend>Why? Pick the reason you would give.</legend><div class="chips reasons">${reasonsHTML('why', lv.reasons)}</div></fieldset>
      <div class="desks">${lv.bots.map((b) => deskHTML(b)).join('')}</div>

      <h2 class="step"><span>3</span> Run it</h2>
      <div class="actions"><button class="btn" id="run" type="button">Run the experiment</button><span class="meta" id="ready"></span></div>
      <div class="result" id="result" aria-live="polite"></div>
    </section>`;

  let r = null;
  const ready = () => {
    const n = lv.bots.filter((b) => picked(`pred-${b.id}`)).length;
    const parts = [picked('key') ? 'Answer key set' : 'No answer key yet', picked('why') ? 'reason chosen' : 'no reason yet', `${n} of ${lv.bots.length} bots predicted`];
    $('#ready').textContent = r.error ? '' : `${parts.join(', ')}. You can run it either way.`;
  };
  const showHints = () => {
    const n = Math.min(S.hints[lv.id] || 0, 2);
    $('#hints').innerHTML = n ? `<p class="hints-title">${n === 1 ? 'Hint' : 'Hints'}</p><ol>${lv.hints.slice(0, n).map((h) => `<li>${esc(h)}</li>`).join('')}</ol>` : '';
  };
  // Takes the last run off the page: result card, goal marks, desk stamps.
  const clearRun = () => {
    $('#result').innerHTML = '';
    $$('.goal li').forEach((li) => (li.className = ''));
    lv.bots.forEach((b) => {
      const desk = $(`#desk-${b.id}`);
      $('.work', desk).hidden = true;
      $('.read', desk).hidden = true;
      $('.stamp', desk)?.remove();
      if (desk.classList.contains('trapped') || desk.classList.contains('lucky')) {
        desk.classList.remove('trapped', 'lucky');
        $('.face', desk).outerHTML = face(b);
      }
    });
  };
  const refresh = () => {
    r = evaluate(lv, p);
    $('#check').textContent = r.error || '';
    clearRun();
    // New numbers make a new question, so the answers are chosen again.
    $('#key-chips').innerHTML = r.error ? '<span class="meta">Fix the setup to see the choices.</span>' : chipsHTML('key', r.options, lv.label);
    $$('.desk .chips').forEach((el) => (el.innerHTML = r.error ? '' : chipsHTML(`pred-${el.dataset.bot}`, r.options, lv.label)));
    $('#run').disabled = Boolean(r.error);
    if (!r.error) { still($('#preview'), scene, p); $('#preview').setAttribute('aria-label', `Sketch of the setup: ${prompt(lv, p)}`); }
    ready();
  };

  $$('.q input').forEach((input) => input.addEventListener('input', () => {
    const s = lv.slots.find((x) => x.k === input.dataset.k), v = Number(input.value), step = s.step || 1;
    const ok = input.value !== '' && Number.isInteger(v) && v >= s.min && v <= s.max && (v - s.min) % step === 0;
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) {
      clearRun();
      $('#check').textContent = step > 1 ? `Use ${s.min} to ${s.max}, in steps of ${step}.` : `Use a whole number from ${s.min} to ${s.max}.`;
      $('#run').disabled = true;
      return;
    }
    p[s.k] = v;
    S.params[lv.id] = { ...p }; save();
    refresh();
  }));
  $('.level').addEventListener('change', (e) => { if (e.target.name) ready(); });
  $('#run').addEventListener('click', () => doRun(lv, { ...p }, r));
  // Buttons inside the result card, which is rebuilt after every run.
  $('#result').addEventListener('click', (e) => {
    const hint = e.target.closest('[data-hint]'), show = e.target.closest('[data-show]');
    if (e.target.closest('#again')) { const i = $('.q input'); i.scrollIntoView({ block: 'center' }); i.focus(); }
    if (hint) {
      S.hints[lv.id] = (S.hints[lv.id] || 0) + 1; save();
      showHints();
      setHintButton(hint, S.hints[lv.id]);
      $('#hints').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    }
    if (show) {
      S.params[lv.id] = { ...lv.example }; S.hints[lv.id] = 3; save();
      renderLevel(lv);
      $('#check').textContent = 'Here is a setup that works. Fill in your answers, then run it.';
      $('#key-chips input')?.focus();
    }
  });
  refresh();
  showHints();
}

// Hints 1 and 2 are nudges; hint 3 loads a setup that works.
const hintButtonHTML = (used) => `<button class="btn ghost" type="button" data-hint>Get hint ${used + 1} of 3</button>`;
function setHintButton(btn, used) {
  if (used < 2) { btn.textContent = `Get hint ${used + 1} of 3`; return; }
  btn.removeAttribute('data-hint');
  btn.setAttribute('data-show', '');
  btn.textContent = 'Hint 3: show me one that works';
}

// Tells the student how their reason held up, and says so plainly when the answer was right but the reason wasn't.
function reasonHTML(reason, key, correct) {
  if (!reason) return '';
  if (reason.ok) return `<p class="verdict ok">Your reason holds up${key && key !== correct ? ', so check how it plays out with these numbers' : ''}. ${esc(reason.note)}</p>`;
  if (key === correct) return `<p class="verdict rfwr"><strong>Right answer, wrong reason.</strong> A test would mark you correct here, but the reason you picked doesn't hold up. ${esc(reason.note)}</p>`;
  return `<p class="verdict miss">The reason you picked doesn't hold up. ${esc(reason.note)}</p>`;
}

async function doRun(lv, p, r) {
  if (r.error) return;
  const btn = $('#run');
  const lock = (on) => $$('.q input, .level .chips input').forEach((i) => (i.disabled = on));
  btn.disabled = true;
  lock(true); // numbers and answers stay put until the run is over
  const key = picked('key'), why = picked('why'), reason = why === null ? null : lv.reasons[Number(why)];
  await Promise.all(lv.bots.map(async (b, i) => {
    await wait(i * 140);
    const desk = $(`#desk-${b.id}`), ans = r.answers[b.id], pred = picked(`pred-${b.id}`);
    await animateDesk(desk, b, b.work(p), lv.label(ans), ans === r.correct);
    const read = $('.read', desk);
    if (pred) {
      read.className = `read ${pred === ans ? 'ok' : 'miss'}`;
      read.textContent = pred === ans ? `You read ${b.name} right.` : `You expected "${lv.label(pred)}".`;
      read.hidden = false;
      const t = (S.reads[b.id] ||= { right: 0, total: 0 });
      t.total++; if (pred === ans) t.right++;
    }
  }));
  S.tries[lv.id] = (S.tries[lv.id] || 0) + 1;
  if (!btn.isConnected) { save(); return; } // left the page mid-run
  lock(false);

  const keyMatches = key && key !== r.correct ? lv.bots.filter((b) => r.answers[b.id] === key) : [];
  if (key) {
    S.keys.total++;
    if (key === r.correct) S.keys.right++;
    else S.keys.misses = [{ prompt: prompt(lv, p), chose: lv.label(key), correct: lv.label(r.correct), bots: keyMatches.map((b) => b.id) }, ...S.keys.misses].slice(0, 30);
  }
  if (reason) S.why = [{ level: lv.id, prompt: prompt(lv, p), reason: Number(why), ok: reason.ok, key: key ? Number(key === r.correct) : -1 }, ...S.why].slice(0, 40);
  r.conds.forEach((c, i) => ($$('.goal li')[i].className = c.pass ? 'pass' : 'fail'));

  const keyNote = !key ? '' : key === r.correct ? '<p>Your answer key was right.</p>'
    : `<p>Your answer key said "${esc(lv.label(key))}".${keyMatches.length ? ` That is ${keyMatches.map((b) => b.name).join(' and ')}'s answer too, so compare ${keyMatches.length > 1 ? 'their rules' : `${keyMatches[0].name}'s rule`} with your own thinking.` : ''}</p>`;
  const sc = scenes[lv.scene], dur = sc.duration(p);
  const explainer = `
    <div class="explain">
      <h3>What really happens: ${esc(lv.label(r.correct))}</h3>
      <canvas class="scene" id="truth" role="img" aria-label="${esc(lv.explain(p))}"></canvas>
      <div class="row player">
        <button class="btn ghost small" type="button" id="replay">Replay</button>
        <label class="scrub"><span>Drag through time</span><input type="range" id="scrub" min="0" max="${dur.toFixed(2)}" step="0.01" value="0"></label>
      </div>
      <p>${esc(lv.explain(p))}</p>
      <p class="idea">${esc(lv.idea)}</p>
    </div>`;

  if (r.pass) {
    S.solved[lv.id] = true;
    const item = {
      level: lv.id, kind: lv.goal.type, prompt: prompt(lv, p),
      options: r.options.map((o) => ({
        label: lv.label(o),
        note: o === r.correct ? 'Right answer' : lv.bots.filter((b) => r.answers[b.id] === o).map((b) => `${b.name}'s misconception: ${b.bug}`).join('; '),
      })),
    };
    S.bank = [...S.bank.filter((x) => x.prompt !== item.prompt), item];
    const next = findLevel(lv.id + 1);
    $('#result').innerHTML = `
      <div class="card pass">
        <h2>${PASS_HEAD[lv.goal.type]}</h2>
        <p class="aha">${esc(lv.aha)}</p>
        ${keyNote}${reasonHTML(reason, key, r.correct)}
        ${explainer}
        <p class="meta">Saved to your question bank${lv.goal.type === 'disguise' ? ' as a question to avoid on a test' : ' as a multiple-choice question'}.</p>
        <div class="row">
          ${next ? `<a class="btn" href="#/level/${next.id}">Next: ${esc(next.title)}</a>` : '<a class="btn" href="#/report">See your report</a>'}
          ${!next && !S.check.after ? '<a class="btn ghost" href="#/check/after">Take the after-check</a>' : '<a class="btn ghost" href="#/bank">Open question bank</a>'}
        </div>
      </div>`;
  } else {
    $('#result').innerHTML = `
      <div class="card">
        <h2>Not yet.</h2>
        <ul>${whyFailed(lv, r).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        ${keyNote}${reasonHTML(reason, key, r.correct)}
        ${explainer}
        <div class="row">
          <button class="btn" type="button" id="again">Change the setup</button>
          ${(S.hints[lv.id] || 0) < 3 ? hintButtonHTML(S.hints[lv.id] || 0) : ''}
        </div>
      </div>`;
    const hb = $('[data-hint]');
    if (hb) setHintButton(hb, S.hints[lv.id] || 0);
  }

  // The real experiment, with a scrubber that follows the animation and can take over from it.
  const truth = $('#truth'), scrub = $('#scrub');
  const follow = (t) => { scrub.value = t; scrub.setAttribute('aria-valuetext', `${t.toFixed(1)} of ${dur.toFixed(1)} seconds`); };
  play(truth, sc, p, follow);
  $('#replay').addEventListener('click', () => play(truth, sc, p, follow));
  scrub.addEventListener('input', () => { const t = Number(scrub.value); seek(truth, sc, p, t); follow(t); });
  save();
  renderNav(lv.id);
  btn.disabled = false;
  $('#result').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

// A plain reason for each goal that wasn't met.
function whyFailed(lv, r) {
  const out = [], byId = (id) => lv.bots.find((x) => x.id === id);
  if (lv.goal.type === 'disguise') {
    for (const id of lv.goal.right) if (r.answers[id] !== r.correct) out.push(`${byId(id).name} got it wrong. You need a setup where ${byId(id).name}'s rule happens to land on the right answer.`);
    for (const id of lv.goal.wrong || []) if (r.answers[id] === r.correct) out.push(`${byId(id).name} got it right too. ${byId(id).name} has to miss this one.`);
    return out;
  }
  for (const b of lv.bots) if (r.answers[b.id] === r.correct) out.push(`${b.name} got it right. ${b.name}'s rule happens to agree with what really happens in this setup.`);
  if (lv.goal.type === 'diagnose') {
    const groups = new Map();
    for (const b of lv.bots) groups.set(r.answers[b.id], [...(groups.get(r.answers[b.id]) || []), b]);
    for (const [ans, bs] of groups) if (bs.length > 1 && ans !== r.correct) out.push(`${bs.map((b) => b.name).join(' and ')} both said "${lv.label(ans)}", so a student who picks it could hold either misconception.`);
  }
  return out;
}

/* ---------- Before and after check ---------- */

const score = (c) => c && { a: c.items.filter((x) => x.a).length, full: c.items.filter((x) => x.a && x.w).length, n: c.items.length };

function compareHTML() {
  const pre = score(S.check.before), post = score(S.check.after);
  if (!pre && !post) return '';
  const row = (name, s) => `<tr><th scope="row">${name}</th><td>${s ? `${s.a} of ${s.n}` : 'Not taken'}</td><td>${s ? `${s.full} of ${s.n}` : 'Not taken'}</td></tr>`;
  return `<table class="compare"><thead><tr><th scope="col">Check</th><th scope="col">Right answer</th><th scope="col">Right answer and right reason</th></tr></thead>
    <tbody>${row('Before', pre)}${row('After', post)}</tbody></table>`;
}

function renderCheck(when) {
  const items = checks[when];
  main.innerHTML = `
    <section class="page">
      <p class="where">${when === 'before' ? 'Before the levels' : 'After the levels'}</p>
      <h1>${when === 'before' ? 'A 5-question check' : 'The same check, new numbers'}</h1>
      <p>One question per topic. For each one, pick what happens and why. ${when === 'before' ? 'Your score goes to your report. The answers stay hidden for now, so the after-check is a fair comparison.' : 'Your report puts this score next to your before-check.'}</p>
      ${S.check[when] ? '<p class="warn">You took this check already. Taking it again replaces that score.</p>' : ''}
      <form id="check-form" novalidate>
        <ol class="items">${items.map((it, i) => `
          <li class="item check-q">
            <h2 class="where">Question ${i + 1} of ${items.length}: ${esc(it.topic)}</h2>
            <div class="paper">
              <div class="setup-text">${setupText(it, it.p)}<p class="ask">${esc(it.ask)}</p></div>
              <canvas class="scene" id="cq-${i}" role="img" aria-label="${esc(`Sketch: ${prompt(it, it.p)}`)}"></canvas>
            </div>
            <fieldset class="key"><legend>What happens?</legend><div class="chips">${chipsHTML(`c${i}`, it.options(it.p), it.label)}</div></fieldset>
            <fieldset class="key why"><legend>Why?</legend><div class="chips reasons">${reasonsHTML(`w${i}`, it.reasons)}</div></fieldset>
          </li>`).join('')}</ol>
        <div class="actions"><button class="btn" type="submit">Check my answers</button><span class="meta" id="check-msg" role="status"></span></div>
      </form>
      <div id="check-result" aria-live="polite"></div>
    </section>`;
  items.forEach((it, i) => still($(`#cq-${i}`), scenes[it.scene], it.p));
  $('#check-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const missing = items.map((_, i) => i).filter((i) => picked(`c${i}`) === null || picked(`w${i}`) === null);
    if (missing.length) {
      $('#check-msg').textContent = `Answer both parts of question${missing.length > 1 ? 's' : ''} ${missing.map((i) => i + 1).join(', ')} first.`;
      return;
    }
    S.check[when] = { at: Date.now(), items: items.map((it, i) => {
      const reason = Number(picked(`w${i}`));
      return { a: picked(`c${i}`) === it.correct(it.p), w: it.reasons[reason].ok, reason };
    }) };
    save();
    $('#check-msg').textContent = '';
    const s = score(S.check[when]);
    $('#check-result').innerHTML = when === 'before' ? `
      <div class="card">
        <h2>Saved.</h2>
        <p class="aha">You got ${s.a} of ${s.n} answers right, and ${s.full} of ${s.n} with the right reason as well. The after-check uses new numbers, so you can see what changed.</p>
        <div class="row"><a class="btn" href="#/level/1">Start level 1</a></div>
      </div>` : `
      <div class="card pass">
        <h2>Before and after</h2>
        ${compareHTML()}
        <ol class="feedback">${items.map((it, i) => { const x = S.check.after.items[i]; return `<li>
          <p><strong>${esc(it.topic)}:</strong> ${x.a ? 'right answer' : `the answer is "${esc(it.label(it.correct(it.p)))}"`}${x.a && !x.w ? ', but for the wrong reason' : ''}.</p>
          ${x.w ? '' : `<p class="meta">${esc(it.reasons[x.reason].note)}</p>`}</li>`; }).join('')}</ol>
        <div class="row"><a class="btn" href="#/report">See your report</a></div>
      </div>`;
    $$('#check-form input, #check-form button').forEach((el) => (el.disabled = true));
    $('#check-result').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
}

/* ---------- Question bank ---------- */

const KINDS = [
  ['diagnose', 'Diagnostic questions', 'Each wrong answer points to one misconception.'],
  ['trap', 'Trap questions', 'Every bot misses these, though some may give the same wrong answer.'],
  ['disguise', 'Questions to avoid on a test', 'Bots with broken rules still get these right, so they hide misconceptions.'],
];

function renderBank() {
  const groups = KINDS.map(([k, title, note]) => [title, note, S.bank.filter((x) => x.kind === k)]).filter((g) => g[2].length);
  main.innerHTML = `
    <section class="page">
      <h1>Question bank</h1>
      <p>Every level you solve adds your question here. Each wrong option is labeled with the misconception it catches, so a teacher knows what a wrong answer means.</p>
      ${S.bank.length ? '<div class="row no-print"><button class="btn" type="button" id="copy">Copy as text</button><button class="btn ghost" type="button" id="print">Print</button><span class="meta" id="copied" role="status"></span></div>' : ''}
      ${groups.length ? groups.map(([title, note, items]) => `
        <h2>${title}</h2><p class="warn">${note}</p>
        <ol class="items">${items.map((it) => `<li class="item"><p class="q2">${esc(it.prompt)}</p>
          <ol type="A">${it.options.map((o) => `<li>${esc(o.label)} ${o.note ? `<span class="note ${o.note === 'Right answer' ? 'right' : ''}">(${esc(o.note)})</span>` : ''}</li>`).join('')}</ol></li>`).join('')}</ol>`).join('')
      : '<div class="empty"><p>No questions yet. Solve a level and your question shows up here.</p><a class="btn" href="#/level/1">Start level 1</a></div>'}
    </section>`;
  $('#print')?.addEventListener('click', () => print());
  $('#copy')?.addEventListener('click', async () => {
    const text = S.bank.map((it, i) => `${i + 1}. ${it.prompt}\n${it.options.map((o, j) => `   ${'ABCDE'[j]}. ${o.label}${o.note ? ` (${o.note})` : ''}`).join('\n')}`).join('\n\n');
    try { await navigator.clipboard.writeText(text); $('#copied').textContent = `Copied ${plural(S.bank.length, 'question')}.`; }
    catch { $('#copied').textContent = 'This browser blocked copying. Use Print instead.'; }
  });
}

/* ---------- Report ---------- */

const reasonOf = (x) => findLevel(x.level)?.reasons[x.reason];
const botRow = (b, extra = '') => `<li>${face(b)}<div><p><strong>${b.name}</strong>: ${esc(b.rule)}</p>${extra}</div></li>`;

function renderReport() {
  const read = allBots.filter((b) => S.reads[b.id]);
  const fooled = read.filter((b) => S.reads[b.id].right < S.reads[b.id].total);
  const clean = read.filter((b) => !fooled.includes(b));
  const right = read.reduce((n, b) => n + S.reads[b.id].right, 0), total = read.reduce((n, b) => n + S.reads[b.id].total, 0);
  const shared = new Map();
  for (const m of S.keys.misses) for (const id of m.bots) shared.set(id, [...(shared.get(id) || []), m]);
  const whys = S.why.filter(reasonOf), okWhys = whys.filter((x) => x.ok).length;
  const rfwr = whys.filter((x) => x.key === 1 && !x.ok);
  const empty = !total && !S.keys.total && !whys.length && !S.check.before && !S.check.after;

  main.innerHTML = `
    <section class="page">
      <h1>Your report</h1>
      ${empty ? '<div class="empty"><p>Give your own answer and reason, and predict the bots, before you run an experiment. This page then shows which misconceptions you can spot, and which ones you might share.</p><div class="row"><a class="btn" href="#/level/1">Start level 1</a><a class="btn ghost" href="#/check/before">Take the 5-question check</a></div></div>' : `
      <p>Your answer key was right ${S.keys.right} of ${S.keys.total} times. Your reason held up ${okWhys} of ${whys.length} times. You predicted ${right} of ${total} bot answers.</p>
      ${S.check.before || S.check.after ? `<h2>Before and after</h2>${compareHTML()}` : ''}
      ${S.check.before && !S.check.after ? '<div class="row"><a class="btn ghost" href="#/check/after">Take the after-check</a></div>' : ''}
      ${rfwr.length ? `<h2>Right answers for the wrong reason</h2><p class="warn">A test would have marked these right. The reason you gave shows what the score would have hidden.</p>
        <ul class="items">${rfwr.map((x) => `<li class="item"><p class="q2">${esc(x.prompt)}</p><p>Your reason: "${esc(reasonOf(x).text)}"</p><p class="note">${esc(reasonOf(x).note)}</p></li>`).join('')}</ul>` : ''}
      ${shared.size ? `<h2>Misconceptions you might share</h2><p class="warn">Your answer key matched these bots' wrong answers. That can mean part of you still follows the same rule.</p>
        <ul class="bots">${[...shared].map(([id, ms]) => { const b = allBots.find((x) => x.id === id); return b ? botRow(b,
          `${ms.map((m) => `<p>For "${esc(m.prompt)}" you chose "${esc(m.chose)}". What really happens: "${esc(m.correct)}".</p>`).join('')}<p><strong>Why the rule fails:</strong> ${esc(b.why)}</p>`) : ''; }).join('')}</ul>` : ''}
      ${fooled.length ? `<h2>Bots that surprised you</h2><p class="warn">You predicted these bots wrong at least once. Reading a misconception well is how you learn to catch it.</p>
        <ul class="bots">${fooled.map((b) => botRow(b, `<p class="score">${S.reads[b.id].right} of ${plural(S.reads[b.id].total, 'prediction')} right</p><p><strong>Why the rule fails:</strong> ${esc(b.why)}</p>`)).join('')}</ul>` : ''}
      ${clean.length ? `<h2>Bots you read every time</h2>
        <ul class="bots compact">${clean.map((b) => botRow(b, `<p class="score">${S.reads[b.id].right} of ${plural(S.reads[b.id].total, 'prediction')} right</p>`)).join('')}</ul>` : ''}
      <h2>Share with your teacher</h2>
      <p class="warn">This copies a link with a summary of this report. There is no account and no server: the results travel inside the link, and nothing else about you is sent.</p>
      <div class="row"><button class="btn" type="button" id="share">Copy link for my teacher</button><a class="btn ghost" id="preview-link" href="#">Preview what they see</a><span class="meta" id="shared" role="status"></span></div>`}
    </section>`;
  const link = `${location.origin}${location.pathname}#/teacher/${encodeSummary()}`;
  $('#preview-link')?.setAttribute('href', link);
  $('#share')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(link); $('#shared').textContent = 'Link copied. Paste it into a message to your teacher.'; }
    catch { $('#shared').textContent = 'This browser blocked copying. Open the preview and copy its address instead.'; }
  });
}

/* ---------- Teacher view: a read-only report carried inside the link ---------- */

// Only ids and numbers go in, so plain base64 is safe; made URL-safe for pasting.
function encodeSummary() {
  const d = {
    v: 1,
    s: levels.filter((l) => S.solved[l.id]).map((l) => l.id),
    t: S.tries, h: S.hints,
    r: Object.fromEntries(Object.entries(S.reads).map(([id, x]) => [id, [x.right, x.total]])),
    k: [S.keys.right, S.keys.total],
    m: [...new Set(S.keys.misses.flatMap((m) => m.bots))],
    w: S.why.map((x) => [x.level, x.reason, x.key]),
    c: Object.fromEntries(Object.entries(S.check).map(([k, c]) => [k, c.items.map((x) => [Number(x.a), x.reason])])),
  };
  return btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function renderTeacher(code) {
  let d = null;
  try { d = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/'))); } catch { /* damaged link */ }
  if (!d || d.v !== 1) {
    main.innerHTML = '<section class="page"><h1>This link does not open</h1><p>Part of it may be missing. Ask the student to copy it again from their report.</p></section>';
    return;
  }
  const num = (x) => (Number.isFinite(x) ? x : 0);
  const checkScore = (when) => {
    const items = Array.isArray(d.c?.[when]) ? d.c[when] : null;
    if (!items) return null;
    const rows = items.map(([a, reason], i) => ({ a: a === 1, w: Boolean(checks[when][i]?.reasons[reason]?.ok) }));
    return { items: rows };
  };
  const saved = S.check;
  S.check = { before: checkScore('before'), after: checkScore('after') }; // compareHTML reads S.check
  const table = compareHTML();
  S.check = saved;
  const wrongWhys = (Array.isArray(d.w) ? d.w : []).map(([level, reason, key]) => ({ lv: findLevel(level), reason, key }))
    .filter((x) => x.lv?.reasons[x.reason] && !x.lv.reasons[x.reason].ok);
  const flagged = (Array.isArray(d.m) ? d.m : []).map((id) => allBots.find((b) => b.id === id)).filter(Boolean);
  const reads = Object.entries(d.r || {}).map(([id, [ok, n]]) => [allBots.find((b) => b.id === id), num(ok), num(n)]).filter(([b]) => b);
  const solved = new Set(Array.isArray(d.s) ? d.s : []);

  main.innerHTML = `
    <section class="page">
      <p class="where">Shared report</p>
      <h1>A student's Stumper report</h1>
      <p>This page was opened from a link a student shared. The results are inside the link itself and are not stored anywhere else.</p>
      ${table ? `<h2>Before and after</h2>${table}` : ''}
      <h2>Where to start</h2>
      ${wrongWhys.length || flagged.length ? `<p class="warn">Right answers given for a wrong reason are the ones a normal test misses, so they come first.</p>
        <ul class="items">${[...wrongWhys].sort((a, b) => b.key - a.key).map((x) => `<li class="item">
          <p class="q2">${esc(x.lv.topic)}, level ${x.lv.id}: ${x.key === 1 ? 'right answer, wrong reason' : 'wrong reason'}</p>
          <p>Picked: "${esc(x.lv.reasons[x.reason].text)}"</p><p class="note">${esc(x.lv.reasons[x.reason].note)}</p></li>`).join('')}
        ${flagged.map((b) => `<li class="item"><p class="q2">Answer key matched ${b.name}'s misconception: ${esc(b.bug)}</p><p class="note">${esc(b.why)}</p></li>`).join('')}</ul>`
      : '<p>No wrong reasons or shared misconceptions came up.</p>'}
      <h2>Levels</h2>
      <table class="compare wide"><thead><tr><th scope="col">Level</th><th scope="col">Status</th><th scope="col">Runs</th><th scope="col">Hints used</th></tr></thead>
        <tbody>${levels.map((l) => `<tr><th scope="row">${l.id}. ${esc(l.title)}</th><td>${solved.has(l.id) ? 'Solved' : 'Not yet'}</td><td>${num(d.t?.[l.id])}</td><td>${Math.min(num(d.h?.[l.id]), 3)} of 3</td></tr>`).join('')}</tbody></table>
      ${reads.length ? `<h2>Reading the bots</h2><p class="warn">How often the student predicted each misconception's answer. Low scores mean the student can't yet see where that rule goes wrong.</p>
        <ul class="bots compact">${reads.map(([b, ok, n]) => botRow(b, `<p class="score">${ok} of ${plural(n, 'prediction')} right</p>`)).join('')}</ul>` : ''}
    </section>`;
}

/* ---------- Navigation ---------- */

function renderNav(cur) {
  $('#levels').innerHTML = levels.map((l) => `<li><a href="#/level/${l.id}" class="${S.solved[l.id] ? 'done' : ''}" ${cur === l.id ? 'aria-current="page"' : ''} aria-label="Level ${l.id}: ${esc(l.title)}${S.solved[l.id] ? ', solved' : ''}">${l.id}</a></li>`).join('');
  $('#bank-count').textContent = S.bank.length ? `(${S.bank.length})` : '';
  for (const [id, v] of [['#nav-bank', 'bank'], ['#nav-report', 'report']]) {
    if (cur === v) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
}

function route() {
  const [view, id] = location.hash.replace(/^#\/?/, '').split('/');
  const lv = view === 'level' && findLevel(id);
  if (lv) renderLevel(lv);
  else if (view === 'check' && checks[id]) renderCheck(id);
  else if (view === 'teacher' && id) renderTeacher(id);
  else if (view === 'bank') renderBank();
  else if (view === 'report') renderReport();
  else renderHome();
  renderNav(lv ? lv.id : view);
  scrollTo(0, 0);
  if (location.hash) main.focus({ preventScroll: true });
}

$('#reset').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (btn.dataset.armed) { localStorage.removeItem(STORE); S = blank(); btn.textContent = 'Reset progress'; delete btn.dataset.armed; route(); return; }
  btn.dataset.armed = '1';
  btn.textContent = 'Click again to erase all progress';
  setTimeout(() => { btn.textContent = 'Reset progress'; delete btn.dataset.armed; }, 4000);
});
addEventListener('hashchange', route);
route();
