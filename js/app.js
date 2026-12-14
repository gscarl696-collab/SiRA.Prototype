/* Puts the screens on the page and listens for clicks. */
(function (S) {
  'use strict';
  const { store, ui, kit, actions: A } = S;

  /** Only touches the page where the HTML really changed, so focus and scrolling stay put. */
  const last = {};
  function put(id, html) {
    if (last[id] === html) return;
    const el = document.getElementById(id);
    const active = document.activeElement;
    let again = null;
    if (active && el.contains(active)) {
      const d = active.dataset || {};
      if (d.do) again = `[data-do="${d.do}"]` + (d.id ? `[data-id="${d.id}"]` : '') + (d.view ? `[data-view="${d.view}"]` : '') + (d.n ? `[data-n="${d.n}"]` : '');
      else if (d.change === 'pick') again = `input[value="${active.value}"]`;
      else if (d.change) again = `[data-change="${d.change}"]`;
    }
    last[id] = html;
    el.innerHTML = html;
    const target = again && el.querySelector(again);
    if (target) target.focus({ preventScroll: true });
  }

  S.render = toTop => {
    const pm = store.st.seeAs === 'ayu';
    if (!pm && !['mine', 'board'].includes(ui.view)) ui.view = 'mine';
    if (pm && ui.view === 'mine') ui.view = 'today';
    if (ui.view === 'fix' && !ui.fix) ui.view = 'today';
    const scroller = document.querySelector('.tl-scroll');
    const left = scroller ? scroller.scrollLeft : 0;
    put('top', kit.topBar());
    put('main', S.views[ui.view]());
    put('panel', S.cardPanel());
    put('modal', ui.modal ? S.dialogs[ui.modal.name](ui.modal) : '');
    document.body.dataset.view = ui.view;
    document.body.classList.toggle('locked', !!(ui.modal || ui.card));
    if (left) { const again = document.querySelector('.tl-scroll'); if (again) again.scrollLeft = left; }
    if (toTop) scrollTo(0, 0);
    if (S.tour) S.tour.update();
  };

  Object.assign(S.on, {
    home: () => { Object.assign(ui, { view: store.st.seeAs === 'ayu' ? 'today' : 'mine', fix: null, card: null, menu: false }); S.render(true); },
    go: d => { Object.assign(ui, { view: d.view, fix: null, card: null, menu: false }); S.render(true); },
    menu: () => { ui.menu = !ui.menu; S.render(); },
    nextDay: () => {
      if (!store.st.cards.some(S.engine.isOpen) && !store.st.cards.some(c => c.status === 'check')) return kit.toast('Everything is delivered. Use Help, then "Start over" to play again.');
      S.run(A.nextDay);
    },
    undo: () => { if (store.undo()) { if (ui.fix && ui.fix.group && !store.st.plans.some(g => g.id === ui.fix.group)) Object.assign(ui.fix, { step: 2, group: null }); S.render(); kit.toast('Undone.'); } },
    closeToast: () => kit.toast(''),
    simulate: () => S.run(st => { st.simulate = !st.simulate; return { ok: true, say: st.simulate ? 'Demo team on: teammates reply and work by themselves.' : 'Demo team off: nothing happens unless you do it.' }; }, false),
    reset: () => { store.replace(S.seed()); Object.assign(ui, { view: 'today', project: 'all', card: null, modal: null, fix: null, why: false, menu: false, expanded: {} }); S.render(true); kit.toast('Back to Monday 14 December.'); },
    lookAround: () => { S.storage.set('sira-seen', true); S.closeDialog(); kit.toast('You can start the tutorial any time from Help.'); },
    startTour: () => { S.storage.set('sira-seen', true); ui.menu = false; S.tour.start(); },

    seeAs: d => S.change.seeAs({ value: d.id }),
    backToAyu: () => S.change.seeAs({ value: 'ayu' }),
    start: d => S.run(st => A.start(st, d.id)),
    handOver: d => S.run(st => A.deliver(st, d.id)),
    sendPart: d => S.run(st => A.deliverPart(st, d.id)),
    works: d => S.run(st => A.confirm(st, d.id)),
    unstick: d => S.run(st => A.backOnTrack(st, d.id)),
    taskDone: d => S.run(st => A.doneTask(st, d.id)),
  });

  S.change.seeAs = el => {
    store.st.seeAs = el.value;
    store.save();
    Object.assign(ui, { view: el.value === 'ayu' ? 'today' : 'mine', fix: null, card: null });
    S.render(true);
  };

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-do]');
    if (ui.menu && !e.target.closest('.menu-wrap')) { ui.menu = false; if (!el) return S.render(); }
    if (!el) {
      // Anywhere on a board card opens it
      const card = e.target.closest('.bcard');
      if (card && !S.dragging() && S.tour.allows('open', { id: card.dataset.card })) S.on.open({ id: card.dataset.card });
      return;
    }
    const name = el.dataset.do, data = { ...el.dataset };
    if (!S.on[name] || el.disabled || !S.tour.allows(name, data)) return;
    S.on[name](data, el);
    S.tour.happened(name, data);
  });
  document.addEventListener('change', e => {
    const name = e.target.dataset && e.target.dataset.change;
    if (!name || !S.change[name]) return;
    if (S.tour.allows(name, {})) return S.change[name](e.target);
    // The tutorial is waiting for something else: put the control back
    if (e.target.type === 'checkbox') e.target.checked = !e.target.checked;
    else [...e.target.options].forEach(o => { o.selected = o.defaultSelected; });
  });
  document.addEventListener('submit', e => {
    e.preventDefault();
    const name = e.target.dataset.submit;
    if (S.submit[name]) S.submit[name](new FormData(e.target), { ...e.target.dataset });
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (ui.modal && ui.modal.name !== 'welcome') S.closeDialog();
      else if (ui.modal) S.on.lookAround();
      else if (S.tour.active()) S.tour.stop();
      else if (ui.card) S.on.closePanel();
      else if (ui.menu) S.on.menu();
    }
    // Keep Tab inside an open window
    if (e.key === 'Tab' && (ui.modal || ui.card)) {
      const box = document.querySelector(ui.modal ? '.modal' : '.side');
      const items = [...box.querySelectorAll('button, input, select, textarea')].filter(x => !x.disabled);
      if (!items.length) return;
      const edge = e.shiftKey ? items[0] : items[items.length - 1];
      if (document.activeElement === edge || !box.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0]).focus(); }
    }
  });

  S.render();
  if (!S.storage.get('sira-seen')) S.openDialog('welcome');
})(globalThis.SiRA = globalThis.SiRA || {});
