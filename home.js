// Home stage: the class of bots. Pick one, then start the level where you meet it.
// Layout is a 1440 x 900 frame scaled by --u (style.css, "Home stage"); --x/--y place each block in that frame.
import { levels, cast } from './levels.js';
import { face, figure } from './faces.js';

const KEYS = ['bgA', 'bgB', 'bgDeep', 'glow', 'ink', 'sub', 'esp', 'gold', 'burnt', 'tip', 'pale', 'sh', 'disc', 'keyInk', 'hexS'];
const THEMES = {
  lavender: '#AA97DD #E8DFF8 #8670C4 #F6F1FF #2A1E52 #2A1E52 #2A1E52 #C9B8F2 #6A4FB8 #9A80E0 #F1ECFC #2A1E52 #F1ECFA #2A1E52 #2A1E52',
  ember: '#EC8961 #FBCDAA #CD5C34 #FFE2C8 #2A1A14 #4A2A1E #3A1D0E #F6A35C #C2461A #FF8A3C #FCE4D4 #78280E #F4E9E2 #2A1A14 #3A1D0E',
  aqua: '#7DB4D6 #DDEFF8 #4C8DB8 #F0FAFF #12304A #12304A #12304A #6FE0DE #1E6E74 #3CC1C0 #EAF6FC #12304A #E6F4FA #12304A #12304A',
  olive: '#BFAF78 #EFE6C6 #9A8A50 #FBF6E2 #33300F #33300F #33300F #D9D08A #5F6A2E #A3B04E #F8F3DE #3D3510 #F3EEDB #33300F #33300F',
  cobalt: '#86A9E6 #DCE6F8 #5A82CF #F3F7FF #14244A #1E3462 #14244A #B8CFFA #2F62C9 #5D8FF0 #EFF4FD #14244A #EBF1FB #14244A #14244A',
  rose: '#E99CB1 #FBDDE6 #CC6F8A #FFF0F4 #4A1626 #5E2638 #4A1626 #F7A9BE #D0607A #E57D98 #FDEAF0 #6E2238 #FBEFF3 #4A1626 #4A1626',
  volt: '#2B2D2A #4A4D47 #1A1B19 #5E625A #F1F0E6 #C9CBBE #1E1E1E #C8F04A #C8F04A #C8F04A #E4F5A8 #000000 #ECEDE6 #1E1E1E #C8F04A',
  navy: '#22305E #3E5191 #141D3E #5468A8 #F4EFE2 #C9CFE3 #1D2C5A #F4C430 #F4C430 #F4C430 #F4D35E #05091A #E9ECF4 #1D2C5A #F4C430',
  sand: '#D2A47A #F4DEC4 #B07E52 #FFF0DE #3B2416 #4E3020 #3B2416 #E8BE8C #7A4A2A #C98A55 #FBEBDA #5A3418 #F6ECE2 #3B2416 #3B2416',
};
// Rail order: falling and plank bots on the left, Hugo (who believes all of it) in the middle, the rest on the right.
const ROSTER = [
  ['ari', 'Twice as heavy, twice as fast.', 'lavender'],
  ['farah', 'Only distance counts.', 'ember'],
  ['ada', 'Just add them up.', 'aqua'],
  ['riley', 'Mass first, distance second.', 'olive'],
  ['hugo', 'Heavier always wins.', 'cobalt'],
  ['wendy', 'Wider swings take longer.', 'rose'],
  ['fay', 'Fast things glide.', 'volt'],
  ['stu', 'Faster lands first.', 'navy'],
  ['bea', 'Big things float.', 'sand'],
].map(([who, says, theme], i) => {
  const lvs = levels.filter((l) => l.bots.some((b) => b.who === who));
  return {
    ...cast[who], who, says, n: i + 1, lvs,
    theme: Object.fromEntries(THEMES[theme].split(' ').map((c, k) => [KEYS[k], c])),
    rules: [...new Set(lvs.flatMap((l) => l.bots.filter((b) => b.who === who).map((b) => b.id)))], // a rule can appear in two levels
    topics: [...new Set(lvs.map((l) => l.topic.toLowerCase()))],
  };
});
const START = 4; // Hugo
export const theme = (name) => Object.fromEntries(THEMES[name].split(' ').map((c, k) => [KEYS[k], c]));
export const says = Object.fromEntries(ROSTER.map((b) => [b.who, b.says]));

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const list = (a) => (a.length < 2 ? String(a[0]) : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const svg = (d, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  stamp: '<rect x="3" y="6.5" width="18" height="11" rx="2" transform="rotate(-10 12 12)"/><path d="m8.5 12.5 2.5 2 4.5-5"/>',
  ball: '<circle cx="15" cy="14" r="6"/><path d="M2 9h6M3 13h4M2 17h6"/>',
  steps: '<path d="M3 20h18M5 20v-5h4v5M10 20v-9h4v9M15 20V6h4v14"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  flag: '<path d="M5 21V4h11l-2.5 4L16 12H5"/>',
  report: '<path d="M7 3h7l4 4v14H7ZM14 3v4h4M10 12h5M10 16h5"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  right: '<path d="m9 5 7 7-7 7"/>',
};
const hex = (inner, cls = '') => `<span class="hexb ${cls}"><svg class="hx" aria-hidden="true"><use href="#hexS"/></svg>${inner}</span>`;
const slot = (k) => `<span class="mask"><span class="sw" data-k="${k}"></span></span>`;
const rank = (n) => (n === levels.length ? 'Gold' : n >= 3 ? 'Silver' : n >= 1 ? 'Bronze' : 'Rookie');

export function mountHome(main, S) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 820px), (max-aspect-ratio: 1/1)');
  const fine = matchMedia('(pointer: fine)');
  const ac = new AbortController(), on = (el, ev, fn, o = {}) => el.addEventListener(ev, fn, { signal: ac.signal, ...o });
  const solved = levels.filter((l) => S.solved[l.id]).length;
  const tally = (ids) => ids.reduce((t, id) => (S.reads[id] ? [t[0] + S.reads[id].right, t[1] + S.reads[id].total] : t), [0, 0]);
  const [pr, pt] = tally(Object.keys(S.reads));
  const target = (b) => b.lvs.find((l) => !S.solved[l.id]) || b.lvs[0];
  const text = (b) => {
    const [r, t] = tally(b.rules);
    return {
      num: String(b.n).padStart(2, '0'), nm: b.name, pl: b.name,
      sb: 'Misconception bot', tp: cap(list(b.topics)),
      lv: `Level${b.lvs.length > 1 ? 's' : ''} ${list(b.lvs.map((l) => l.id))}`,
      rec: t ? `${r} of ${t} read right` : 'Not met yet',
      d1: b.view, d2: `Set up the experiment that proves ${b.name} wrong.`,
      go: `Level ${target(b).id}`,
    };
  };

  document.body.classList.add('home');
  main.innerHTML = `
  <div class="stage pre notr" id="stage">
    <p class="sr">A physics game. Each bot in this class believes one real misconception. Pick a bot, then set up the experiment that proves it wrong.</p>
    <div class="acct tl px" data-d="8" style="--x:55;--y:24">
      ${hex(svg(ICON.stamp), 'big')}
      <div><p class="lbl">Predictions right</p><p class="val">${pt ? `${pr} of ${pt}` : 'None yet'}</p></div>
      <p class="rank"><span class="sr">Rank: </span>${rank(solved)}</p>
    </div>
    <div class="prod tr px" data-d="8" style="--x:1388;--y:26">
      <p class="cat" aria-hidden="true">Physics</p>
      <ul class="feats">
        <li class="headrow">${hex(slot('num'), 'num')}<div><p class="nm">${slot('nm')}</p><p class="sb">${slot('sb')}</p></div></li>
        <li>${hex(svg(ICON.ball), 'sm')}<div><p class="ft">${slot('tp')}</p><p class="sb">Topics</p></div></li>
        <li>${hex(svg(ICON.steps), 'sm')}<div><p class="ft">${slot('lv')}</p><p class="sb">Where you meet</p></div></li>
        <li>${hex(svg(ICON.target), 'sm')}<div><p class="ft">${slot('rec')}</p><p class="sb">Your predictions</p></div></li>
      </ul>
    </div>
    <div class="hero">
      <h1 class="giant c px" data-d="14" style="--x:700;--y:372"><span class="sr">stumper</span><span class="w" aria-hidden="true">${[...'stumper'].map((c) => `<span class="ch">${c}</span>`).join('')}</span></h1>
      <div class="shadow c" style="--x:700;--y:552"><div class="blob"></div></div>
      <div class="botWrap c" style="--x:700;--y:352" aria-hidden="true"><div class="botDrop"><div class="botFloat">${ROSTER.map((b) => `<div class="bot">${figure(b)}</div>`).join('')}</div></div></div>
      <p class="bubble px" data-d="10" aria-hidden="true"></p>
    </div>
    <div class="sel c px" data-d="5" style="--x:720;--y:604">
      <button class="arrow" type="button" id="prev" aria-label="Previous bot">${svg(ICON.left)}</button>
      <div class="rail"><div class="track" role="group" aria-label="The class">
        <span class="pill" aria-hidden="true"><span class="pbg"><span class="glyph"></span></span><span class="plabel">${slot('pl')}</span></span>
        ${ROSTER.map((b, i) => { const met = tally(b.rules)[1] > 0; return `<button class="thumb${met ? '' : ' new'}" type="button" data-i="${i}" aria-label="${b.name}: ${b.says}${met ? '' : ' Not met yet.'}"><span class="disc">${face(b)}</span></button>`; }).join('')}
      </div></div>
      <button class="arrow" type="button" id="next" aria-label="Next bot">${svg(ICON.right)}</button>
    </div>
    <p class="desc bl px" data-d="6" style="--x:56;--y:756">${slot('d1')}${slot('d2')}</p>
    <a class="prog bc px" data-d="6" style="--x:430;--y:836" href="#/report" aria-label="${solved} of ${levels.length} levels solved. Open your report.">
      ${hex(svg(ICON.flag), 'cube')}
      <span class="meter"><span class="fill" style="width:${Math.max(12, (solved / levels.length) * 100)}%"></span><span class="bt${solved >= 5 ? ' over' : ''}">${solved} / ${levels.length}</span></span>
      <span class="lab">${svg(ICON.report)}levels solved</span>
    </a>
    <div class="acts">
      <button class="act bl px" data-d="6" style="--x:56;--y:832" type="button" id="act-x"><span class="kb" aria-hidden="true">X</span>How it works</button>
      <a class="act bc px" data-d="6" style="--x:905;--y:832" href="#/check/before" id="act-y"><span class="kb" aria-hidden="true">Y</span>${S.check.before ? 'Retake the check' : '5-question check'}</a>
      <a class="act br px" data-d="6" style="--x:1388;--y:832" id="act-b"><span class="kb" aria-hidden="true">B</span>Start class <span class="price">${slot('go')}</span></a>
    </div>
    <p class="sr" aria-live="polite" id="live"></p>
    <dialog class="how" id="how" aria-labelledby="how-h">
      <h2 id="how-h">Write the question that fools the bots.</h2>
      <p>Each bot in this class believes one real physics misconception, like heavy things falling faster. In a level you set up an experiment, predict what each bot will answer, and give your own answer with a reason. Then you run it.</p>
      <p>A bot that answers wrong gets stamped Trapped. A bot whose wrong rule happens to give the right answer gets stamped Lucky. After every run, an animation plays the real experiment with your numbers.</p>
      <p>Why it works: a right answer doesn't prove you understand. To trap a misconception, you have to know exactly where it breaks.</p>
      <p class="meta">Six levels, about ten minutes, no sign-in. Keys: arrows pick a bot, B starts the class, X opens this, Y starts the check.</p>
      <form method="dialog" class="row"><a class="btn" href="#/level/1">Start level 1</a><button class="btn ghost">Close</button></form>
    </dialog>
  </div>`;

  const stage = main.querySelector('#stage'), $ = (s) => stage.querySelector(s), $$ = (s) => [...stage.querySelectorAll(s)];
  const layers = $$('.bot'), thumbs = $$('.thumb'), track = $('.track'), rail = $('.rail'), pill = $('.pill');
  const bubble = $('.bubble'), actB = $('#act-b'), how = $('#how'), live = $('#live'), meta = document.querySelector('meta[name="theme-color"]');
  const unit = () => (small.matches ? Math.min(innerWidth / 430, innerHeight / 860) : Math.min(innerWidth / 1440, innerHeight / 900));
  let cur = START, busy = false, pending = null, floating = false, leaving = false, touched = false, auto = 0, busyT = 0, raf = 0;

  const fill = (b, animate) => {
    for (const [k, v] of Object.entries(text(b))) {
      const el = stage.querySelector(`.sw[data-k="${k}"]`);
      if (!animate) { el.textContent = v; continue; }
      const out = el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      out.finished.then(() => {
        el.textContent = v; out.cancel();
        el.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
      }, () => {});
    }
    actB.href = `#/level/${target(b).id}`;
    actB.setAttribute('aria-label', `Start class with ${b.name}: level ${target(b).id}`);
  };
  const paint = (b) => {
    for (const [k, v] of Object.entries(b.theme)) stage.style.setProperty(`--${k}`, v);
    meta?.setAttribute('content', b.theme.bgA);
  };
  const place = (animate) => {
    const t = thumbs[cur], pad = parseFloat(getComputedStyle(rail).paddingLeft), view = rail.clientWidth - 2 * pad;
    const off = Math.max(0, Math.min(t.offsetLeft + t.offsetWidth / 2 - view / 2, track.scrollWidth - view));
    for (const el of [track, pill]) el.style.transition = animate ? '' : 'none';
    track.style.transform = `translateX(${-off}px)`;
    pill.style.transform = `translateX(${t.offsetLeft}px)`;
    const hadFocus = thumbs.includes(document.activeElement);
    thumbs.forEach((x, i) => { x.classList.toggle('on', i === cur); x.toggleAttribute('aria-current', i === cur); x.tabIndex = i === cur ? 0 : -1; });
    if (hadFocus) thumbs[cur].focus({ preventScroll: true });
    $('#prev').disabled = cur === 0; $('#next').disabled = cur === ROSTER.length - 1;
  };
  const say = (delay) => {
    bubble.textContent = ROSTER[cur].says;
    if (!reduced) bubble.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
  };

  function go(i, user = true) {
    if (leaving || i === cur || i < 0 || i >= ROSTER.length) return;
    if (busy) { pending = [i, user]; return; }
    busy = true;
    const dir = i > cur ? 1 : -1, old = layers[cur], nu = layers[i], b = ROSTER[i];
    cur = i;
    paint(b); fill(b, !reduced); place(!reduced);
    old.classList.remove('on'); nu.classList.add('on');
    if (user) live.textContent = `${b.name}. ${b.view}`;
    if (!reduced) {
      old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 34}%) rotate(${-dir * 7}deg)`, opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.45,0,.55,1)' });
      nu.animate([{ transform: `translateX(${dir * 34}%) rotate(${dir * 7}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 820, delay: 380, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      $('.blob').animate([{ opacity: 1 }, { opacity: 0.35, offset: 0.4 }, { opacity: 1 }], { duration: 1100 });
      // Same word every time, so the letters dip and come back up instead of swapping.
      $$('.ch').forEach((c, k) => c.animate([
        { transform: 'none', easing: 'cubic-bezier(.5,0,.75,0)' }, { transform: 'translateY(130%)', offset: 0.28, easing: 'cubic-bezier(.16,1,.3,1)' }, { transform: 'none' },
      ], { duration: 1140, delay: k * 26 }));
    }
    say(reduced ? 0 : 950);
    busyT = setTimeout(() => { busy = false; if (pending) { const p = pending; pending = null; go(...p); } }, reduced ? 0 : 1200);
  }
  const step = (d) => go(Math.max(0, Math.min(ROSTER.length - 1, cur + d)));
  const stopAuto = () => { touched = true; clearInterval(auto); auto = 0; };

  function start(e) {
    e?.preventDefault();
    if (leaving) return;
    stopAuto(); leaving = true;
    const href = actB.getAttribute('href');
    if (reduced) { location.hash = href; return; }
    const drop = $('.botDrop'), from = drop.getBoundingClientRect(), key = actB.querySelector('.kb'), k = key.getBoundingClientRect();
    const fly = document.createElement('div');
    fly.className = 'flyer'; fly.innerHTML = layers[cur].innerHTML;
    Object.assign(fly.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    stage.append(fly); drop.style.opacity = '0';
    const dx = k.left + k.width / 2 - (from.left + from.width / 2), dy = k.top + k.height / 2 - (from.top + from.height / 2);
    const cx = dx / 2 + dx * 0.1, cy = Math.min(0, dy) - 160;
    const frames = Array.from({ length: 17 }, (_, n) => {
      const t = n / 16, m = 1 - t;
      return { transform: `translate(${2 * m * t * cx + t * t * dx}px, ${2 * m * t * cy + t * t * dy}px) scale(${1 - 0.9 * t}) rotate(${-18 * t}deg)`, opacity: t > 0.92 ? 0 : 1 };
    });
    fly.animate(frames, { duration: 800, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'forwards' }).finished
      .then(() => key.animate([{ transform: 'none' }, { transform: 'scale(1.28,.8)' }, { transform: 'scale(.9,1.1)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }).finished)
      .then(() => { if (stage.isConnected) location.hash = href; }, () => {}); // the student may have gone elsewhere mid-flight
  }

  // One step per wheel or trackpad gesture: a new push re-arms, an inertia tail does not.
  let hist = [], hdir = 0, last = 0, armed = true, lastStep = 0, queued = 0, qt = 0;
  const request = (d) => {
    const now = performance.now();
    if (now - lastStep >= 1200) { lastStep = now; step(d); return; }
    queued = d;
    qt ||= setTimeout(() => { qt = 0; lastStep = performance.now(); step(queued); }, 1200 - (now - lastStep));
  };
  on(stage, 'wheel', (e) => {
    if (small.matches || how.open) return;
    e.preventDefault(); stopAuto();
    const k = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1;
    const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * k, a = Math.abs(d), dir = Math.sign(d), now = performance.now();
    if (!a) return;
    if (now - last > 180 || dir !== hdir) { hist = []; hdir = dir; armed = true; }
    last = now;
    if (hist.length && a < hist.at(-1) * 0.97) armed = true;
    const recent = hist.slice(-4), avg = recent.reduce((s, x) => s + x, 0) / (recent.length || 1);
    if (armed && (!hist.length || a > avg * 1.35 + 2)) { armed = false; request(dir); }
    else if (hist.length >= 2 && a >= avg * 0.98 && a >= 8 && now - lastStep >= 1200) request(dir);
    hist.push(a);
  }, { passive: false });

  on(stage, 'click', (e) => {
    const t = e.target.closest('.thumb');
    if (t) go(+t.dataset.i);
    else if (e.target.closest('#prev')) step(-1);
    else if (e.target.closest('#next')) step(1);
    else if (e.target.closest('#act-x')) how.showModal();
    else if (e.target.closest('.botWrap')) say(0);
  });
  on(actB, 'click', start);
  on(how, 'click', (e) => { if (e.target === how) how.close(); });
  on(window, 'keydown', (e) => {
    stopAuto();
    if (leaving || how.open || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea')) return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft') step(-1);
    else if (k === 'arrowright') step(1);
    else if (k === 'b') start();
    else if (k === 'x') how.showModal();
    else if (k === 'y') location.hash = '#/check/before';
    else return;
    e.preventDefault();
  });
  for (const ev of ['pointerdown', 'touchstart', 'focusin']) on(stage, ev, stopAuto, { passive: true });
  let sx = 0, sy = 0;
  on(stage, 'touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  on(stage, 'touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  });
  on(window, 'resize', () => place(false));
  on(rail, 'scroll', () => { rail.scrollLeft = 0; }); // the track moves by transform; a scrolled rail would shift every slot

  // Pointer parallax, the bot's tilt and eyes, and an idle bob: one loop.
  let tx = 0, ty = 0, mx = 0, my = 0;
  on(window, 'pointermove', (e) => { if (fine.matches) { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; } });
  on(document.documentElement, 'pointerleave', () => { tx = ty = 0; });
  const pxEls = $$('.px'), floatEl = $('.botFloat'), blob = $('.blob');
  const loop = (t) => {
    mx += (tx - mx) * 0.07; my += (ty - my) * 0.07;
    const u = unit(), bob = floating ? Math.sin((t / 4200) * 2 * Math.PI) : 0;
    if (!small.matches) for (const el of pxEls) el.style.translate = `${-mx * el.dataset.d * u}px ${-my * el.dataset.d * 0.6 * u}px`;
    floatEl.style.transform = `translate3d(${mx * 8 * u}px, ${bob * -7 * u}px, 0) rotateY(${mx * 9}deg) rotateX(${-my * 5}deg)`;
    blob.style.scale = `${1 + bob * 0.05} 1`;
    for (const p of layers[cur].querySelectorAll('.pp')) p.setAttribute('transform', `translate(${mx * 2.4} ${my * 1.8})`);
    raf = requestAnimationFrame(loop);
  };

  function intro() {
    const anims = [], u = unit(), E = 'cubic-bezier(.22,1,.36,1)';
    const A = (el, kf, o) => el && anims.push(el.animate(kf, { fill: 'backwards', ...o }));
    $$('.ch').forEach((c, k) => A(c, [{ transform: 'translateY(130%)' }, { transform: 'none' }], { duration: 1000, delay: 120 + k * 45, easing: 'cubic-bezier(.16,1,.3,1)' }));
    A($('.botDrop'), [
      { opacity: 0, transform: 'translateY(-14%) scale(.94) rotate(-4deg)' }, { opacity: 1, offset: 0.35 },
      { transform: 'translateY(1.2%) scale(1.005) rotate(.4deg)', offset: 0.72 }, { opacity: 1, transform: 'none' },
    ], { duration: 1500, delay: 380, easing: 'cubic-bezier(.33,1,.68,1)' });
    A(blob, [{ opacity: 0, transform: 'scale(.5,.6)' }, { opacity: 1, transform: 'none' }], { duration: 1300, delay: 520, easing: E });
    const up = (el, delay, d = 14) => A(el, [{ opacity: 0, transform: `translateY(${d * u}px)` }, { opacity: 1, transform: 'none' }], { duration: 800, delay, easing: E });
    up($('.acct'), 650); up($('.cat'), 720); $$('.feats li').forEach((li, k) => up(li, 800 + k * 90, 12));
    up($('.desc'), 1000); up($('.prog'), 1080); $$('.act').forEach((a, k) => up(a, 1120 + k * 70, 10));
    [$('#prev'), ...$$('.disc'), $('#next')].forEach((el, k) => A(el, [{ opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1 }], { duration: 700, delay: 760 + k * 55, easing: 'cubic-bezier(.34,1.56,.64,1)' }));
    A($('.pbg'), [{ clipPath: 'inset(60% 0 0 0 round 999px)' }, { clipPath: 'inset(0 round 999px)' }], { duration: 700, delay: 980, easing: E });
    up($('.plabel'), 1100, 6);
    stage.classList.remove('pre');
    return Promise.all(anims.map((a) => a.finished)).catch(() => {});
  }

  const b0 = ROSTER[cur];
  paint(b0); fill(b0, false); layers[cur].classList.add('on'); place(false);
  requestAnimationFrame(() => stage.classList.remove('notr'));
  const begin = () => {
    if (leaving || !stage.isConnected) return;
    if (reduced) { stage.classList.remove('pre'); say(0); return; }
    say(1700);
    raf = requestAnimationFrame(loop);
    intro().then(() => {
      if (!stage.isConnected) return;
      floating = true;
      if (!touched && !leaving) auto = setInterval(() => go((cur + 1) % ROSTER.length, false), 4200);
    });
  };
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(begin);

  return () => {
    ac.abort(); stopAuto(); cancelAnimationFrame(raf); clearTimeout(qt); clearTimeout(busyT);
    leaving = true;
    document.body.classList.remove('home');
    meta?.setAttribute('content', '#F3F6FA');
  };
}
