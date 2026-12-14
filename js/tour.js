/*
 * The tutorial. It dims the page, lights up one real part of the screen at a time,
 * and waits for the user to do the real click. It runs on a fresh copy of the sample
 * studio, and puts the user's own work back when it ends.
 *
 * To change it, edit STEPS:
 *   on      CSS selectors to light up
 *   say     what the bubble says
 *   mark    the exact thing to click, which gets a soft blue pulse
 *   does    the click (or drag) that moves to the next step. Without it, a Next button appears.
 *   doIt    optional: does the step for the user
 */
(function (S) {
  'use strict';
  const { kit, store, ui } = S;
  const { esc } = kit;

  const STEPS = [
    { on: ['[data-tour="projects"]'], title: 'Work moves like a relay',
      say: 'Each row is a project. Each circle is a person who hands work to the next one, until it reaches the client. Red is where it is stuck.' },
    { on: ['[data-tour="first"]'], title: 'Start here, every morning',
      say: 'SiRA puts the most important thing on top. Dina is late with a logo, and two clients will feel it.', ask: 'Click "Fix this".',
      mark: '.first [data-do="fix"]',
      does: (name, d) => name === 'fix' && d.id === 'K1' },
    { on: ['[data-tour="damage"]', '.fix .step-actions'], title: 'See what it breaks',
      say: 'One late logo moves all of these dates. Crossed out is the promise, bold is where it lands now.', ask: 'Click "Show me how to fix it".',
      mark: '.step-actions [data-do="step"]',
      does: (name, d) => name === 'step' && d.n === '2' },
    { on: ['[data-tour="recommended"]', '[data-tour="outcome"]'], title: 'A small change is enough',
      say: 'SiRA already ticked the two smallest changes that work. "What you get" shows both projects back on time.', ask: 'Click "Ask the team".',
      mark: '[data-do="ask"]',
      does: name => name === 'ask' },
    { on: ['[data-tour="asks"]', '.fix .step-actions'], title: 'People agree first',
      say: 'No date changes behind anyone\'s back. Everyone involved has to say yes. In this demo you can answer for them.', ask: 'Click "Demo: everyone says yes".',
      mark: '[data-do="everyone"]',
      does: name => name === 'everyone' },
    { on: ['[data-tour="finish"]'], title: 'Both clients are safe',
      say: 'The new dates are agreed and everyone sees the same ones.', ask: 'Click "See it on the board".',
      mark: '.finish [data-view="board"]',
      does: (name, d) => name === 'go' && d.view === 'board' },
    { on: ['[data-tour="board"]'], title: 'The same work, as cards',
      say: 'Say Bima just finished the packaging templates.', ask: 'Drag that card from "Working on it" to "Handed over".',
      touch: 'Tap "Do it for me" to move that card to "Handed over".',
      does: (name, d) => name === 'move' && d.id === 'P1' && d.column === 'check',
      also: (name, d) => name === 'drag' && d.id === 'P1',
      mark: '[data-card="P1"]',
      doIt: () => S.moveCard('P1', 'check') },
    { on: ['[data-card="P1"]'], title: 'Handed over is not done',
      say: 'Yoga has to open the files and say they work. Only then does the next person start.', ask: 'Click "Yes".',
      mark: '[data-card="P1"] [data-do="works"]',
      does: (name, d) => name === 'works' && d.id === 'P1' },
    { on: ['.day'], title: 'Let a day pass',
      say: 'This button moves the demo to the next working day. Everyone does their part.', ask: 'Click "Next day".',
      mark: '[data-do="nextDay"]',
      does: name => name === 'nextDay' },
    { on: [], title: 'That is all of it',
      say: 'See who is holding things up. Fix it with the smallest change. Check that the work arrived. Now the studio is yours to play with.', last: true },
  ];

  const ALWAYS = ['tourNext', 'tourBack', 'tourStop', 'tourDo', 'closeToast'];
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  let at = -1;
  let snaps = [];
  let stash = null;
  let frame = 0;
  let lastBox = '';
  let root, ring, bubble, walls;

  const step = () => STEPS[at];
  const active = () => at >= 0;

  function build() {
    root = document.getElementById('tour');
    root.innerHTML = '<div class="wall"></div><div class="wall"></div><div class="wall"></div><div class="wall"></div><div class="ring"></div><section class="bubble" role="dialog" aria-live="polite" tabindex="-1"></section>';
    walls = [...root.querySelectorAll('.wall')];
    ring = root.querySelector('.ring');
    bubble = root.querySelector('.bubble');
    walls.forEach(w => w.addEventListener('click', nudge));
  }

  function nudge() {
    if (calm() || !bubble.animate) return;
    bubble.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 220 });
  }

  function start() {
    if (active()) return;
    stash = { st: store.st, history: store.history };
    store.paused = true;
    store.replace(S.seed());
    Object.assign(ui, { view: 'today', project: 'all', card: null, modal: null, fix: null, why: false, menu: false, expanded: {}, allNews: false });
    kit.toast('');
    build();
    snaps = [];
    at = 0;
    document.body.classList.add('touring');
    S.render(true);
    enter();
    loop();
  }

  function stop() {
    if (!active()) return;
    at = -1;
    cancelAnimationFrame(frame);
    root.innerHTML = '';
    document.body.classList.remove('touring');
    store.paused = false;
    store.replace(stash.st);
    store.history = stash.history;
    Object.assign(ui, { view: store.st.seeAs === 'ayu' ? 'today' : 'mine', fix: null, card: null, modal: null, menu: false, expanded: {} });
    S.render(true);
    document.getElementById('main').focus({ preventScroll: true });
  }

  function enter() {
    const s = step();
    snaps[at] = { st: JSON.stringify(store.st), ui: JSON.stringify(ui) };
    const touch = matchMedia('(pointer: coarse)').matches;
    document.querySelectorAll('.tour-mark').forEach(el => el.classList.remove('tour-mark'));
    bubble.setAttribute('aria-label', 'Tutorial: ' + s.title);
    bubble.innerHTML = `<p class="bubble-count">${at + 1} of ${STEPS.length}</p><h2>${esc(s.title)}</h2><p>${esc(s.say)}</p>${s.ask ? `<p class="bubble-ask">${esc(touch && s.touch ? s.touch : s.ask)}</p>` : ''}
      <div class="bubble-actions">${s.last ? '' : '<button class="link" data-do="tourStop">Skip</button>'}<span></span>${at > 0 && !s.last ? '<button class="btn small" data-do="tourBack">Back</button>' : ''}${s.doIt ? '<button class="btn small" data-do="tourDo">Do it for me</button>' : ''}${s.last ? '<button class="btn primary" data-do="tourStop">Try it myself</button>' : s.does ? '' : '<button class="btn small primary" data-do="tourNext">Next</button>'}</div>`;
    lastBox = '';
    // Sideways first (the board scrolls on phones), then up and down
    const mark = s.mark && document.querySelector(s.mark);
    const row = mark && mark.closest('.board');
    if (row) row.scrollLeft += mark.getBoundingClientRect().left + mark.offsetWidth / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
    const box = area();
    if (box) {
      const top = box.top + scrollY, height = box.bottom - box.top;
      scrollTo(0, height > innerHeight * 0.6 ? top - 90 : top - (innerHeight - height) / 2);
      const m = mark && mark.getBoundingClientRect();
      if (m && m.bottom > innerHeight - 70) scrollTo(0, scrollY + m.bottom - innerHeight + 110);
    }
    place();
    (bubble.querySelector('.primary') || bubble).focus({ preventScroll: true });
  }

  function next() { if (at < STEPS.length - 1) { at++; enter(); } else stop(); }
  function back() {
    if (at < 1) return;
    at--;
    const snap = snaps[at];
    store.st = JSON.parse(snap.st);
    store.history = [];
    store.refresh();
    Object.assign(ui, JSON.parse(snap.ui));
    kit.toast('');
    S.render();
    enter();
  }

  /** The rectangle around everything this step lights up. */
  function area() {
    const boxes = step().on.map(q => document.querySelector(q)).filter(Boolean).map(el => el.getBoundingClientRect()).filter(r => r.width);
    if (!boxes.length) return null;
    return { left: Math.min(...boxes.map(b => b.left)), top: Math.min(...boxes.map(b => b.top)), right: Math.max(...boxes.map(b => b.right)), bottom: Math.max(...boxes.map(b => b.bottom)) };
  }

  function place() {
    const s = step();
    const w = document.documentElement.clientWidth, h = innerHeight, pad = 8, gap = 10, edge = 10;
    const box = area();
    if (s.mark) { const el = document.querySelector(s.mark); if (el && !el.classList.contains('tour-mark')) el.classList.add('tour-mark'); }
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight;
    const key = JSON.stringify([box, w, h, bw, bh]);
    if (key === lastBox) return;
    lastBox = key;
    if (!box) {
      Object.assign(walls[0].style, { left: 0, top: 0, width: w + 'px', height: h + 'px' });
      walls.slice(1).forEach(x => { x.style.width = 0; });
      ring.style.display = 'none';
      bubble.style.transform = '';
      Object.assign(bubble.style, { left: (w - bw) / 2 + 'px', top: (h - bh) / 2 + 'px' });
      return;
    }
    const l = Math.max(0, box.left - pad), t = Math.max(0, box.top - pad), r = Math.min(w, box.right + pad), b = Math.min(h, box.bottom + pad);
    const set = (el, x, y, ww, hh) => Object.assign(el.style, { left: x + 'px', top: y + 'px', width: Math.max(0, ww) + 'px', height: Math.max(0, hh) + 'px' });
    set(walls[0], 0, 0, w, t);
    set(walls[1], 0, b, w, h - b);
    set(walls[2], 0, t, l, b - t);
    set(walls[3], r, t, w - r, b - t);
    ring.style.display = '';
    set(ring, l, t, r - l, b - t);

    const clampX = x => Math.max(edge, Math.min(w - bw - edge, x)), clampY = y => Math.max(edge, Math.min(h - bh - edge, y));
    const middle = clampX((l + r) / 2 - bw / 2);
    let spot;
    if (w - r >= bw + gap + edge) spot = [r + gap, clampY(t)];
    else if (l >= bw + gap + edge) spot = [l - bw - gap, clampY(t)];
    else if (h - b >= bh + gap + edge) spot = [middle, b + gap];
    else if (t >= bh + gap + edge) spot = [middle, t - bh - gap];
    else {
      // No room around it: take the place that covers the fewest things the user needs
      const needed = s.on.flatMap(q => [...document.querySelectorAll(`${q} .btn, ${q} .tag${s.mark ? ', ' + s.mark : ''}`)]).map(el => el.getBoundingClientRect());
      const covered = ([x, y]) => needed.reduce((sum, n) => sum + Math.max(0, Math.min(x + bw, n.right + 8) - Math.max(x, n.left - 8)) * Math.max(0, Math.min(y + bh, n.bottom + 8) - Math.max(y, n.top - 8)), 0);
      const right = w - bw - edge, low = h - bh - edge;
      spot = [[right, low], [edge, low], [middle, low], [right, edge], [edge, edge], [middle, edge]].sort((a, c) => covered(a) - covered(c))[0];
    }
    Object.assign(bubble.style, { left: spot[0] + 'px', top: spot[1] + 'px' });
  }

  function loop() { if (!active()) return; place(); frame = requestAnimationFrame(loop); }

  S.tour = {
    start, stop, active, STEPS,
    update() { if (active() && bubble) { lastBox = ''; place(); } },
    /** While the tutorial runs, only the click it is waiting for works. */
    allows(name, d) {
      if (!active() || ALWAYS.includes(name)) return true;
      const s = step();
      const fine = !!((s.does && s.does(name, d)) || (s.also && s.also(name, d)));
      if (!fine && name !== 'drag') nudge();
      return fine;
    },
    happened(name, d) { if (active() && step().does && step().does(name, d)) next(); },
  };

  Object.assign(S.on, { tourNext: next, tourBack: back, tourStop: stop, tourDo: () => step().doIt && step().doIt() });
})(globalThis.SiRA = globalThis.SiRA || {});
