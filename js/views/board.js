/* Board: the same work as cards in five columns. Drag a card, or open it and use the buttons. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, kit } = S;
  const { esc, face, tag } = kit;

  const COLUMNS = {
    next: ['Up next', 'Not started yet'],
    doing: ['Working on it', 'One job per person'],
    help: ['Needs help', 'Late, stuck or overdue'],
    check: ['Handed over', 'Receiver still has to check'],
    done: ['Done', 'The receiver says it works'],
  };
  const LIMIT = 5;

  /** Ayu can move everything. A teammate only moves their own work, or answers for what they received. */
  function mayMove(st, c) {
    const me = st.seeAs;
    return me === 'ayu' || (c.status !== 'check' && c.from === me) || (c.status === 'check' && c.to === me);
  }

  function boardCard(c) {
    const { st, plan } = S.store;
    const s = W.cardStatus(st, plan, c);
    const column = E.columnOf(st, c);
    const mine = mayMove(st, c);
    const finish = plan.when[c.id].finish;
    const late = E.isOpen(c) && finish > c.due;
    let foot = '';
    if (column === 'check' && mine) {
      foot = `<div class="bcard-ask"><span>${esc(W.Name(st, c.to))}: does it work?</span><div><button class="btn small primary" data-do="works" data-id="${c.id}">Yes</button><button class="btn small" data-do="notYet" data-id="${c.id}">Not yet</button></div></div>`;
    } else if (column === 'help' && st.seeAs === 'ayu') {
      foot = E.causes(st, plan, c).length
        ? `<button class="btn small wide" data-do="fix" data-id="${c.id}">Fix this</button>`
        : `<button class="btn small wide" data-do="newDate" data-id="${c.id}">Agree new date</button>`;
    }
    return `<article class="bcard${mine && column !== 'done' ? ' can-drag' : ''}${S.ui.moved === c.id ? ' just-moved' : ''}" data-card="${c.id}">
      <p class="bcard-project">${esc(W.project(st, c.project))}</p>
      <h3><button data-do="open" data-id="${c.id}">${esc(c.title)}</button></h3>
      <p class="bcard-people">${face(c.from)}<span>${esc(W.Name(st, c.from))}</span><i aria-label="hands over to">→</i>${face(c.to)}<span>${c.to === 'client' ? 'Client' : esc(W.Name(st, c.to))}</span></p>
      ${column === 'done' ? '' : `<p class="bcard-foot">${tag(s.tone, s.text)}<span class="due">${late ? `<s>${esc(cal.short(c.due))}</s> ${esc(cal.short(finish))}` : esc(cal.short(c.status === 'check' ? c.doneDay : c.due))}</span></p>`}
      ${foot}</article>`;
  }

  const touch = () => matchMedia('(pointer: coarse)').matches;

  S.views.board = () => {
    const { st, plan } = S.store;
    const shown = st.cards.filter(c => S.ui.project === 'all' || c.project === S.ui.project);
    const ready = c => E.missingInputs(st, c).length ? 1 : 0;
    const chips = [{ id: 'all', name: 'All projects' }, ...st.projects].map(p =>
      `<button class="chip" data-do="filter" data-id="${p.id}" aria-pressed="${S.ui.project === p.id}">${esc(p.name)}</button>`).join('');
    const columns = E.COLUMNS.map(id => {
      const cards = shown.filter(c => E.columnOf(st, c) === id);
      cards.sort(id === 'done' ? (a, b) => b.doneDay - a.doneDay : (a, b) => (id === 'next' ? ready(a) - ready(b) : 0) || plan.when[a.id].start - plan.when[b.id].start || a.due - b.due);
      const open = S.ui.expanded[id];
      const visible = open ? cards : cards.slice(0, LIMIT);
      const rest = cards.length - visible.length;
      return `<section class="column col-${id}" data-column="${id}" aria-label="${COLUMNS[id][0]}">
        <header><h2>${COLUMNS[id][0]}<span>${cards.length}</span></h2><p>${COLUMNS[id][1]}</p></header>
        <div class="column-cards">${visible.map(boardCard).join('') || '<p class="column-empty">Nothing here</p>'}
        ${rest > 0 ? `<button class="link more" data-do="expand" data-id="${id}">Show ${rest} more</button>` : open && cards.length > LIMIT ? `<button class="link more" data-do="expand" data-id="${id}">Show less</button>` : ''}</div>
      </section>`;
    }).join('');
    return `<section class="page-head"><div><h1>Board</h1><p>Every piece of work and who gets it next. ${touch() ? 'Tap a card to see what you can do with it.' : 'Drag a card to move it, or click it for more.'}</p></div><div class="chips" role="group" aria-label="Show project">${chips}</div></section>
      <div class="board" data-tour="board">${columns}</div>`;
  };

  S.on.filter = d => { S.ui.project = d.id; S.render(); };
  S.on.expand = d => { S.ui.expanded[d.id] = !S.ui.expanded[d.id]; S.render(); };

  /** Moves a card and explains what happened, or opens the question the move needs answered. */
  S.moveCard = (id, column) => {
    const st = S.store.st;
    if (!mayMove(st, E.cardOf(st, id))) return kit.toast(`Only ${W.name(st, E.cardOf(st, id).from)} or Ayu can move this card.`, { tone: 'warn' });
    if (S.tour && !S.tour.allows('move', { id, column })) return;
    const r = S.store.act(s => S.actions.moveTo(s, id, column));
    if (r.need) return S.openDialog(r.need, { card: id });
    S.ui.moved = r.ok ? id : null;
    S.render();
    if (r.say) kit.toast(r.say, { undo: r.ok, tone: r.ok ? '' : 'warn' });
    S.ui.moved = null;
    if (r.ok && S.tour) S.tour.happened('move', { id, column });
  };

  /* ---------- Dragging ---------- */

  let drag = null;
  let justDragged = false;

  function begin(e) {
    if (e.pointerType === 'touch' || e.button !== 0 || S.ui.view !== 'board') return;
    const el = e.target.closest('.bcard.can-drag');
    if (!el || e.target.closest('.btn')) return;
    if (S.tour && !S.tour.allows('drag', { id: el.dataset.card })) return;
    drag = { el, id: el.dataset.card, x: e.clientX, y: e.clientY, ghost: null, over: null };
  }

  function move(e) {
    if (!drag) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      const r = drag.el.getBoundingClientRect();
      drag.dx = drag.x - r.left; drag.dy = drag.y - r.top;
      drag.ghost = drag.el.cloneNode(true);
      drag.ghost.className = 'bcard ghost';
      drag.ghost.style.width = r.width + 'px';
      document.body.append(drag.ghost);
      document.body.classList.add('dragging');
      drag.el.classList.add('lifted');
      getSelection().removeAllRanges();
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px) rotate(1.5deg)`;
    // Only the left and right edges matter, so dropping below a short column still works
    const under = [...document.querySelectorAll('.column')].find(n => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; }) || null;
    if (under !== drag.over) {
      if (drag.over) drag.over.classList.remove('drop');
      if (under) under.classList.add('drop');
      drag.over = under;
    }
    if (e.clientY > innerHeight - 60) scrollBy(0, 12);
    if (e.clientY < 120) scrollBy(0, -12);
  }

  function end(e, cancel) {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.ghost) return;
    d.ghost.remove();
    d.el.classList.remove('lifted');
    if (d.over) d.over.classList.remove('drop');
    document.body.classList.remove('dragging');
    justDragged = true;
    setTimeout(() => { justDragged = false; }, 0);
    if (!cancel && d.over) S.moveCard(d.id, d.over.dataset.column);
  }

  S.dragging = () => justDragged;
  if (typeof document !== 'undefined') {
    document.addEventListener('pointerdown', begin);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', e => end(e, false));
    document.addEventListener('pointercancel', e => end(e, true));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') end(e, true); });
    document.addEventListener('dragstart', e => e.preventDefault());
  }
})(globalThis.SiRA = globalThis.SiRA || {});
