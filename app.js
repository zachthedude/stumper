import { levels, findLevel, evaluate, prompt, checks, fill } from './levels.js';
import { scenes, still, play, seek } from './scenes.js';
import { face, figure } from './faces.js';
import { mountHome, theme, says } from './home.js';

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
const blank = () => ({ id: Math.random().toString(36).slice(2, 10), params: {}, solved: {}, bank: [], reads: {}, keys: { right: 0, total: 0, misses: [] }, tries: {}, why: [], hints: {}, check: {} });
// Keeps only the parts of saved progress that have the right shape, so a damaged save can't break a page.
function load() {
  const d = blank();
  let s = null;
  try { s = JSON.parse(localStorage.getItem(STORE)); } catch { /* unreadable: start fresh */ }
  if (s && typeof s === 'object') {
    for (const k of Object.keys(d)) if (s[k] && typeof s[k] === 'object' && Array.isArray(s[k]) === Array.isArray(d[k])) d[k] = s[k];
  }
  if (typeof s?.id === 'string') d.id = s.id;
  d.keys = { ...blank().keys, ...d.keys };
  if (!Array.isArray(d.keys.misses)) d.keys.misses = [];
  return d;
}
let S = load();
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* private mode: progress just isn't kept */ } };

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
const setupText = (lv, p) => lv.setup.map((l) => `<p>${esc(fill(l, p))}</p>`).join('');
const ICON = {
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.5v9l7.5-4.5Z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>',
};
const bi = (name) => `<span class="bi">${ICON[name]}</span>`; // an icon in its own circle inside a button
const hexn = (n) => `<span class="hexn"><svg aria-hidden="true"><use href="#hexS"/></svg><b>${n}</b></span>`;
// The level's bots standing in the header, each with its rule of thumb from the home page.
const castHTML = (bots) => {
  const cast = [...new Map(bots.map((b) => [b.who, b])).values()];
  return `<div class="cast${cast.length > 2 ? ' many' : ''}" aria-hidden="true">${cast.map((b) => `<figure><figcaption>${esc(says[b.who])}</figcaption>${figure(b)}</figure>`).join('')}</div>`;
};

/* ---------- Level ---------- */

function questionHTML(lv, p) {
  const input = (k) => {
    const s = lv.slots.find((x) => x.k === k);
    const label = esc(`${s.name} (${s.unit})`);
    // The buttons skip the tab order: arrow keys already step a focused number.
    return `<span class="stepper"><button type="button" tabindex="-1" data-step="-1" aria-label="Less: ${label}">−</button><input type="number" inputmode="numeric" data-k="${k}" min="${s.min}" max="${s.max}" step="${s.step || 1}" value="${p[k]}" style="width:${String(s.max).length + 1.2}ch" aria-label="${label}"><button type="button" tabindex="-1" data-step="1" aria-label="More: ${label}">+</button></span>`;
  };
  const lineHTML = (l) => {
    let prev = 0, out = '';
    l.replace(/\{(\w+)\}/g, (m, k, at) => { out += esc(l.slice(prev, at)) + input(k); prev = at + m.length; return m; });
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
      <div class="lv-head">
        <div class="lv-text">
          <p class="where">Level ${lv.id} of ${levels.length}: ${lv.topic}</p>
          <h1 id="lv-title">${esc(lv.title)}</h1>
          <p class="brief">${esc(lv.brief)}</p>
          <ul class="goal" aria-label="Goal">${goals.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>
        </div>
        ${castHTML(lv.bots)}
      </div>
      <div class="hints" id="hints" aria-live="polite"></div>

      <h2 class="step">${hexn(1)} Set up the experiment</h2>
      <div class="paper">
        <div class="setup-text q">${questionHTML(lv, p)}</div>
        <canvas class="scene" id="preview" role="img"></canvas>
      </div>
      <p class="check" id="check" role="status"></p>
      ${lv.id === 1 ? '<p class="tip">Use − and +, or click a number and type. The sketch updates as you go.</p>' : ''}

      <h2 class="step">${hexn(2)} Answer it yourself, then predict each bot</h2>
      <div class="answer">
        <fieldset class="key"><legend>Answer key: what really happens?</legend><div class="chips" id="key-chips"></div></fieldset>
        <fieldset class="key why"><legend>Why? Pick the reason you would give.</legend><div class="chips reasons">${reasonsHTML('why', lv.reasons)}</div></fieldset>
      </div>
      <div class="desks">${lv.bots.map((b) => deskHTML(b)).join('')}</div>

      <h2 class="step">${hexn(3)} Run it</h2>
      <div class="actions"><button class="btn" id="run" type="button">Run the experiment ${bi('play')}</button><span class="meta" id="ready"></span></div>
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
  // Marks a box invalid and returns its message, or '' when the value is usable.
  const badMsg = (input) => {
    const s = lv.slots.find((x) => x.k === input.dataset.k), v = Number(input.value), step = s.step || 1;
    const ok = input.value !== '' && Number.isInteger(v) && v >= s.min && v <= s.max && (v - s.min) % step === 0;
    input.setAttribute('aria-invalid', String(!ok));
    return ok ? '' : step > 1 ? `Use ${s.min} to ${s.max}, in steps of ${step}.` : `Use a whole number from ${s.min} to ${s.max}.`;
  };
  const refresh = () => {
    const bad = $$('.q input').map(badMsg).find(Boolean);
    r = bad ? { error: bad } : evaluate(lv, p);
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
    if (!badMsg(input)) { p[input.dataset.k] = Number(input.value); S.params[lv.id] = { ...p }; save(); }
    refresh();
  }));
  $('.paper').addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const input = b.parentElement.querySelector('input'), s = lv.slots.find((x) => x.k === input.dataset.k);
    const v = Number(input.value), step = s.step || 1;
    input.value = Math.min(s.max, Math.max(s.min, (Number.isInteger(v) ? v : s.min) + Number(b.dataset.step) * step));
    input.dispatchEvent(new Event('input'));
  });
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
      reveal();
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
  const lock = (on) => $$('.q input, .q .stepper button, .level .chips input').forEach((i) => (i.disabled = on));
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
    S.bank = [...S.bank.filter((x) => x.level !== item.level || x.prompt !== item.prompt), item];
    const next = findLevel(lv.id + 1);
    $('#result').innerHTML = `
      <div class="card pass">
        <h2>${PASS_HEAD[lv.goal.type]}</h2>
        <p class="aha">${esc(lv.aha)}</p>
        ${keyNote}${reasonHTML(reason, key, r.correct)}
        ${explainer}
        <p class="meta">Saved to your question bank${lv.goal.type === 'disguise' ? ' as a question to avoid on a test' : ' as a multiple-choice question'}.</p>
        <div class="row">
          ${next ? `<a class="btn" href="#/level/${next.id}">Next: ${esc(next.title)} ${bi('next')}</a>` : `<a class="btn" href="#/report">See your report ${bi('next')}</a>`}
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

  if (r.pass) burst($('#result'));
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

function compareHTML(pre, post) {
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
            <div class="answer">
              <fieldset class="key"><legend>What happens?</legend><div class="chips">${chipsHTML(`c${i}`, it.options(it.p), it.label)}</div></fieldset>
              <fieldset class="key why"><legend>Why?</legend><div class="chips reasons">${reasonsHTML(`w${i}`, it.reasons)}</div></fieldset>
            </div>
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
        ${compareHTML(score(S.check.before), score(S.check.after))}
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
      <p class="where">${plural(S.bank.length, 'question')} saved</p>
      <h1>Question bank</h1>
      <p>Every level you solve adds your question here. Each wrong option is labeled with the misconception it catches, so a teacher knows what a wrong answer means.</p>
      ${S.bank.length ? '<div class="row no-print"><button class="btn" type="button" id="copy">Copy as text</button><button class="btn ghost" type="button" id="print">Print</button><span class="meta" id="copied" role="status"></span></div>' : ''}
      ${groups.length ? groups.map(([title, note, items]) => `
        <h2>${title}</h2><p class="warn">${note}</p>
        <ol class="items">${items.map((it) => `<li class="item"><p class="q2">${esc(it.prompt)}</p>
          <ol type="A">${it.options.map((o) => `<li>${esc(o.label)} ${o.note ? `<span class="note ${o.note === 'Right answer' ? 'right' : ''}">(${esc(o.note)})</span>` : ''}</li>`).join('')}</ol></li>`).join('')}</ol>`).join('')
      : `<div class="empty"><p>No questions yet. Solve a level and your question shows up here.</p><a class="btn" href="#/level/1">Start level 1 ${bi('next')}</a></div>`}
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
      <p class="where">${levels.filter((l) => S.solved[l.id]).length} of ${levels.length} levels solved</p>
      <h1>Your report</h1>
      ${empty ? '<div class="empty"><p>Give your own answer and reason, and predict the bots, before you run an experiment. This page then shows which misconceptions you can spot, and which ones you might share.</p><div class="row"><a class="btn" href="#/level/1">Start level 1</a><a class="btn ghost" href="#/check/before">Take the 5-question check</a></div></div>' : `
      <div class="tiles">
        <p class="tile"><b>${rfwr.length}</b><span>right answers given for the wrong reason</span></p>
        <p class="tile"><b>${S.keys.right}<small> of ${S.keys.total}</small></b><span>answer keys right</span></p>
        <p class="tile"><b>${okWhys}<small> of ${whys.length}</small></b><span>reasons that held up</span></p>
        <p class="tile"><b>${right}<small> of ${total}</small></b><span>bot answers predicted</span></p>
      </div>
      ${S.check.before || S.check.after ? `<h2>Before and after</h2>${compareHTML(score(S.check.before), score(S.check.after))}` : ''}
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
  save(); // keeps the id stable for every link this browser makes
  const d = {
    v: 1, i: S.id,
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

function decode(code) {
  try { const d = JSON.parse(atob(code.replace(/-/g, '+').replace(/_/g, '/'))); return d?.v === 1 ? d : null; } catch { return null; } // damaged link
}

function renderTeacher(code) {
  const d = decode(code);
  if (!d) {
    main.innerHTML = '<section class="page"><h1>This link does not open</h1><p>Part of it may be missing. Ask the student to copy it again from their report.</p></section>';
    return;
  }
  const num = (x) => (Number.isFinite(x) ? x : 0);
  const checkScore = (when) => {
    const items = Array.isArray(d.c?.[when]) ? d.c[when] : null;
    if (!items) return null;
    const rows = items.map((x, i) => ({ a: Array.isArray(x) && x[0] === 1, w: Array.isArray(x) && Boolean(checks[when][i]?.reasons[x[1]]?.ok) }));
    return { items: rows };
  };
  const table = compareHTML(score(checkScore('before')), score(checkScore('after')));
  const wrongWhys = (Array.isArray(d.w) ? d.w : []).filter(Array.isArray).map(([level, reason, key]) => ({ lv: findLevel(level), reason, key }))
    .filter((x) => x.lv?.reasons[x.reason] && !x.lv.reasons[x.reason].ok);
  const flagged = (Array.isArray(d.m) ? d.m : []).map((id) => allBots.find((b) => b.id === id)).filter(Boolean);
  const reads = Object.entries(d.r || {}).filter(([, x]) => Array.isArray(x)).map(([id, [ok, n]]) => [allBots.find((b) => b.id === id), num(ok), num(n)]).filter(([b]) => b);
  const solved = new Set(Array.isArray(d.s) ? d.s : []);

  main.innerHTML = `
    <section class="page">
      <p class="where">Shared report</p>
      <h1>A student's Stumper report</h1>
      <p>This page was opened from a link a student shared. The results are inside the link itself and are not stored anywhere else.</p>
      <p><a href="#/class">Have links from more students? Paste them all into the class view.</a></p>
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

// Class view: a teacher pastes the report links students sent and sees which misconceptions the class shares.
function renderClass() {
  main.innerHTML = `
    <section class="page">
      <p class="where">For teachers</p>
      <h1>Class view</h1>
      <p>Paste the report links your students sent you, one per line. Nothing is uploaded: this page reads the results inside each link.</p>
      <textarea class="class-paste" id="links" aria-label="Student report links, one per line" placeholder="Paste links that contain #/teacher/"></textarea>
      <div class="page" id="class-out" aria-live="polite"></div>
    </section>`;
  const round = (x) => Math.round(x * 10) / 10;
  const show = () => {
    // One entry per student: links carry a per-browser id, so a resent link replaces the older one.
    const byStudent = new Map();
    for (const m of $('#links').value.match(/#\/teacher\/[\w-]+/g) || []) { const d = decode(m.slice(10)); byStudent.set(typeof d?.i === 'string' ? d.i : m, d); }
    const found = [...byStudent.values()], ds = found.filter(Boolean);
    const out = $('#class-out');
    if (!ds.length) { out.innerHTML = found.length ? '<p class="warn">None of these links open. Ask the students to copy them again from their report.</p>' : ''; return; }
    // Average right-answer-and-right-reason score on a check, over the students who took it.
    const avg = (when) => {
      const s = ds.map((d) => d.c?.[when]).filter(Array.isArray).map((items) => items.filter((x, i) => Array.isArray(x) && x[0] === 1 && checks[when][i]?.reasons[x[1]]?.ok).length);
      return s.length ? `<b>${round(s.reduce((a, x) => a + x, 0) / s.length)}<small> of ${checks[when].length}</small></b><span>${when}-check average, right answer and right reason (${plural(s.length, 'student')})</span>` : `<b>-</b><span>nobody has taken the ${when}-check yet</span>`;
    };
    const rfwr = ds.flatMap((d) => (Array.isArray(d.w) ? d.w : [])).filter(Array.isArray).filter(([lv, r, key]) => key === 1 && findLevel(lv)?.reasons[r] && !findLevel(lv).reasons[r].ok).length;
    const shared = allBots.map((b) => [b, ds.filter((d) => Array.isArray(d.m) && d.m.includes(b.id)).length]).sort((x, y) => y[1] - x[1]);
    out.innerHTML = `
      <div class="tiles">
        <p class="tile"><b>${ds.length}</b><span>student reports${found.length > ds.length ? `, ${found.length - ds.length} link${found.length - ds.length > 1 ? 's' : ''} did not open` : ''}</span></p>
        <p class="tile">${avg('before')}</p>
        <p class="tile">${avg('after')}</p>
        <p class="tile"><b>${rfwr}</b><span>right answers given for a wrong reason, across the class</span></p>
      </div>
      <h2>Misconceptions to teach first</h2>
      <p class="warn">How many students gave the same answer as each bot when their own answer key was wrong. That suggests they hold the same rule.</p>
      <ul class="bars">${shared.map(([b, n]) => `<li>${face(b)}<p><strong>${b.name}</strong>: ${esc(b.rule)} <span class="meta">${n} of ${plural(ds.length, 'student')}</span></p><span class="track2"><i style="width:${(100 * n) / ds.length}%"></i></span></li>`).join('')}</ul>`;
  };
  $('#links').addEventListener('input', show);
}

/* ---------- Page themes, reveal, solved burst ---------- */

// Every page borrows one bot's colours from the home stage. Levels follow the bot they introduce.
const PAGE_THEME = { level: ['cobalt', 'ember', 'rose', 'volt', 'sand', 'aqua'], check: 'lavender', bank: 'olive', report: 'cobalt', teacher: 'sand', class: 'aqua' };
function applyTheme(name) {
  const t = theme(name), st = document.body.style;
  for (const [k, v] of Object.entries(t)) st.setProperty(k === 'ink' ? '--pageInk' : `--${k}`, v);
  st.setProperty('--ink', t.keyInk); // card text; --pageInk is for text on the gradient
  $('meta[name="theme-color"]')?.setAttribute('content', t.bgA);
}

// Cards rise into place the first time they scroll into view.
const io = !reduced && 'IntersectionObserver' in window && new IntersectionObserver((entries) => {
  entries.filter((e) => e.isIntersecting).forEach((e, i) => {
    io.unobserve(e.target);
    e.target.classList.remove('rv');
    e.target.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 800, delay: i * 70, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' });
  });
}, { rootMargin: '0px 0px -4% 0px' });
function reveal() {
  if (!io) return;
  io.disconnect();
  for (const el of $$('main :is(.paper, .answer, .desk, .item, .tile, .bots li, .compare, .empty, .cast figure)')) { el.classList.add('rv'); io.observe(el); }
}

// A one-off burst of small hexagons in the page colours when a level is solved.
function burst(host) {
  if (reduced) return;
  const cs = getComputedStyle(document.body), colors = ['--tip', '--esp', '--gold', '--burnt'].map((v) => cs.getPropertyValue(v));
  const b = document.createElement('div');
  b.className = 'burst'; b.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 24; i++) {
    const el = document.createElement('i'), a = (i / 24) * 2 * Math.PI, d = 110 + (i % 5) * 26, spin = (i % 2 ? 1 : -1) * (200 + i * 12);
    el.style.background = colors[i % colors.length];
    b.append(el);
    el.animate([
      { transform: 'translate(0, 0) scale(.3)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.55 - 50}px) scale(1) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.65 },
      { transform: `translate(${Math.cos(a) * d * 1.15}px, ${Math.sin(a) * d * 0.55 + 40}px) scale(.7) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 1200, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  host.append(b);
  setTimeout(() => b.remove(), 1300);
}

/* ---------- Navigation ---------- */

function renderNav(cur) {
  $('#levels').innerHTML = levels.map((l) => `<li><a href="#/level/${l.id}" class="${S.solved[l.id] ? 'done' : ''}" ${cur === l.id ? 'aria-current="page"' : ''} aria-label="Level ${l.id}: ${esc(l.title)}${S.solved[l.id] ? ', solved' : ''}">${l.id}</a></li>`).join('');
  $('#bank-count').textContent = S.bank.length ? `(${S.bank.length})` : '';
  for (const [id, v] of [['#nav-bank', 'bank'], ['#nav-report', 'report']]) {
    if (cur === v) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current');
  }
}

let unmount = null;
function route() {
  unmount?.(); unmount = null;
  const [view, id] = location.hash.replace(/^#\/?/, '').split('/');
  const lv = view === 'level' && findLevel(id);
  if (lv) renderLevel(lv);
  else if (view === 'check' && checks[id]) renderCheck(id);
  else if (view === 'teacher' && id) renderTeacher(id);
  else if (view === 'bank') renderBank();
  else if (view === 'report') renderReport();
  else if (view === 'class') renderClass();
  else unmount = mountHome(main, S);
  // Every branch but home sets no unmount, so a bad or unknown URL falls through to home and gets no page theme.
  if (!unmount) { applyTheme(lv ? PAGE_THEME.level[lv.id - 1] : PAGE_THEME[view]); reveal(); }
  renderNav(lv ? lv.id : view);
  scrollTo(0, 0);
  if (location.hash) main.focus({ preventScroll: true });
}

$('#reset').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (btn.dataset.armed) { try { localStorage.removeItem(STORE); } catch { /* storage blocked */ } S = blank(); btn.textContent = 'Reset progress'; delete btn.dataset.armed; route(); return; }
  btn.dataset.armed = '1';
  btn.textContent = 'Click again to erase all progress';
  setTimeout(() => { btn.textContent = 'Reset progress'; delete btn.dataset.armed; }, 4000);
});
$('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); }); // a #main hash would be read as a page
addEventListener('hashchange', route);
route();
