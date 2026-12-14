/*
 * Everything a person can do in SiRA. Each action changes the studio state and
 * returns { ok, say }, where `say` is the sentence shown to the user.
 * A refused action explains itself the same way.
 */
(function (S) {
  'use strict';
  const { cal, engine: E } = S;

  const no = say => ({ ok: false, say });
  const yes = (say, more) => ({ ok: true, say, ...more });
  const name = (st, id) => id === 'client' ? 'The client' : st.people[id].name;
  const joinNames = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];

  function note(st, card, text) { card.log.push({ w: cal.short(st.today), x: text }); }
  function tell(st, text) { st.news.unshift({ d: st.today, x: text }); st.news.length = Math.min(st.news.length, 40); }
  function heardFrom(st, person) {
    for (const c of st.cards) if (E.isOpen(c) && c.from === person) c.lastHeard = cal.toIso(st.today);
  }

  /* ---------- Moving a card along ---------- */

  function start(st, id) {
    const c = E.cardOf(st, id);
    if (c.started && E.isOpen(c)) return no(name(st, c.from) + ' has already started this.');
    const missing = E.missingInputs(st, c);
    if (missing.length) {
      const m = missing[0];
      return no(`Can't start yet. ${name(st, c.from)} still needs "${m.title}" from ${name(st, m.from)}.`);
    }
    const other = E.isManager(st, c.from) ? null : st.cards.find(d => E.isOpen(d) && d.started && d.from === c.from && d.id !== id);
    if (other) { other.started = false; other.startDay = null; note(st, other, 'Paused for "' + c.title + '".'); }
    Object.assign(c, { started: true, startDay: st.today, lastHeard: cal.toIso(st.today) });
    note(st, c, name(st, c.from) + ' started.');
    tell(st, `${name(st, c.from)} started "${c.title}".`);
    return yes(other ? `${name(st, c.from)} does one thing at a time, so "${other.title}" is paused.` : `${name(st, c.from)} is now working on "${c.title}".`);
  }

  function pause(st, id) {
    const c = E.cardOf(st, id);
    Object.assign(c, { started: false, startDay: null });
    note(st, c, 'Put back in Up next.');
    return yes(`"${c.title}" is back in Up next.`);
  }

  /** Someone says it will be late (with a date) or that they are stuck (without one). */
  function flag(st, id, date, reason) {
    const c = E.cardOf(st, id);
    if (!E.isOpen(c)) return no('This was already handed over.');
    Object.assign(c, { mood: date == null ? 'stuck' : 'risk', newDate: date ?? null, lastHeard: cal.toIso(st.today) });
    const text = date == null ? `${name(st, c.from)} is stuck on "${c.title}"` : `${name(st, c.from)} now expects "${c.title}" on ${cal.short(date)}`;
    note(st, c, text + (reason ? ': "' + reason + '"' : '.'));
    tell(st, text + '.');
    return yes(text + '. SiRA updated every date that depends on it.');
  }

  function backOnTrack(st, id) {
    const c = E.cardOf(st, id);
    Object.assign(c, { mood: 'ok', newDate: null, lastHeard: cal.toIso(st.today) });
    note(st, c, 'Back on track for ' + cal.short(c.due) + '.');
    tell(st, `"${c.title}" is back on track.`);
    return yes(`"${c.title}" is back on track for ${cal.short(c.due)}.`);
  }

  function deliver(st, id) {
    const c = E.cardOf(st, id);
    if (!E.isOpen(c)) return no('This was already handed over.');
    const missing = c.started ? [] : E.missingInputs(st, c);
    if (missing.length) return no(`Can't hand this over yet. It still needs "${missing[0].title}" from ${name(st, missing[0].from)}.`);
    if (!c.started) { c.started = true; c.startDay = st.today; }
    Object.assign(c, { status: 'check', doneDay: st.today, mood: 'ok', newDate: null, lastHeard: cal.toIso(st.today) });
    if (c.inParts && c.partDay == null) c.partDay = st.today;
    note(st, c, `${name(st, c.from)} handed it to ${name(st, c.to).toLowerCase() === 'the client' ? 'the client' : name(st, c.to)}.`);
    tell(st, `${name(st, c.from)} handed over "${c.title}".`);
    return yes(c.to === 'client' ? 'Sent. It counts as done once the client approves it.' : `Handed over. It counts as done once ${name(st, c.to)} says it works.`);
  }

  function deliverPart(st, id) {
    const c = E.cardOf(st, id);
    if (!c.inParts || c.partDay != null) return no('Nothing to send early on this one.');
    c.partDay = st.today;
    c.lastHeard = cal.toIso(st.today);
    note(st, c, `Sent the ${c.split.part}. The ${c.split.rest} follow by ${cal.short(c.due)}.`);
    tell(st, `${name(st, c.from)} sent the ${c.split.part} to ${name(st, c.to)}.`);
    return yes(`${name(st, c.to)} has the ${c.split.part} and can start.`);
  }

  /** The receiver says it works. Only now is the card done. */
  function confirm(st, id) {
    const c = E.cardOf(st, id);
    if (c.status !== 'check') return no('It has to be handed over first.');
    c.status = 'done';
    note(st, c, name(st, c.to) + (c.to === 'client' ? ' approved it.' : ' checked it. It works.'));
    tell(st, c.to === 'client' ? `The client approved "${c.title}".` : `${name(st, c.to)} checked "${c.title}". It works.`);
    const free = st.cards.filter(d => E.isOpen(d) && !d.started && d.needs.includes(id) && !E.missingInputs(st, d).length);
    return yes(free.length ? `Done. ${joinNames([...new Set(free.map(d => name(st, d.from)))])} can start now.` : 'Done.');
  }

  function reject(st, id, reason) {
    const c = E.cardOf(st, id);
    if (c.status !== 'check') return no('It has to be handed over first.');
    Object.assign(c, { status: 'open', mood: 'risk', newDate: st.today + 1, revisions: c.revisions + 1 });
    delete c.doneDay;
    note(st, c, `${name(st, c.to)}: not right yet${reason ? ', "' + reason + '"' : ''}.`);
    tell(st, `"${c.title}" went back to ${name(st, c.from)}.`);
    return yes(`Sent back to ${name(st, c.from)} with your note.`);
  }

  /**
   * Dropping a card on a board column. Returns `need` when the move has to ask
   * something first (a new date, or what is wrong with the work).
   */
  function moveTo(st, id, column) {
    const c = E.cardOf(st, id);
    const now = E.columnOf(st, c);
    if (now === column) return { ok: false, say: '' };
    if (now === 'done') return no('This one is finished. Finished work stays finished.');
    if (column === 'done') return now === 'check' ? confirm(st, id) : no(`Put it in "Handed over" first. ${name(st, c.to)} then says if it works.`);
    if (column === 'check') return deliver(st, id);
    if (now === 'check') return { ok: false, need: 'reject', say: '' };
    if (column === 'help') return { ok: false, need: 'flag', say: '' };
    if (column === 'doing') return now === 'help' ? { ok: false, need: 'newDate', say: '' } : start(st, id);
    if (now === 'help') return no('It needs an answer first: agree a new date, or find a fix.');
    return pause(st, id);
  }

  /* ---------- Asking people to agree ---------- */

  /** Sends a group of fixes out for a yes. Nothing changes until the people involved agree. */
  function askFor(st, cardId, fixes) {
    const c = E.cardOf(st, cardId);
    const plan = E.schedule(st);
    const expected = plan.when[cardId].finish;
    // "Main logo now, the rest by Wednesday" already contains the new date
    const all = fixes.map(f => f.type === 'parts' && f.card === cardId ? { ...f, date: expected } : f);
    const covered = fixes.some(f => ['handOn', 'newDate', 'parts'].includes(f.type) && f.card === cardId);
    if (c.mood === 'risk' && expected > c.due && !covered) {
      all.push({ type: 'newDate', card: cardId, date: expected, people: [c.from, c.to] });
    }
    const group = { id: 'G' + st.nextId++, card: cardId, day: st.today, chain: [cardId, ...E.downstream(st, plan, cardId).map(d => d.id)], before: spareOf(plan), closed: false };
    st.plans.push(group);
    for (const f of all) {
      const who = {};
      f.people.forEach(p => { if (p !== 'ayu') who[p] = 'wait'; });
      st.asks.push({ id: 'A' + st.nextId++, group: group.id, fix: f, who, applied: false });
    }
    tell(st, `Ayu asked the team to agree a plan for "${c.title}".`);
    finishAgreed(st);
    return yes('Asked. Nothing changes until they say yes.', { group: group.id });
  }

  const spareOf = plan => Object.fromEntries(Object.entries(plan.projects).map(([id, p]) => [id, p.spare]));
  const asksOf = (st, groupId) => st.asks.filter(a => a.group === groupId);
  const askState = a => Object.values(a.who).includes('no') ? 'no' : Object.values(a.who).every(v => v === 'yes') ? 'yes' : 'wait';

  function answer(st, askId, who, agreed) {
    const a = st.asks.find(x => x.id === askId);
    if (!a || a.who[who] !== 'wait') return no('This was already answered.');
    a.who[who] = agreed ? 'yes' : 'no';
    if (who !== 'client') heardFrom(st, who);
    tell(st, `${name(st, who)} said ${agreed ? 'yes' : 'no'}.`);
    finishAgreed(st);
    return yes(agreed ? `${name(st, who)} said yes.` : `${name(st, who)} said no, so that part of the plan is off.`);
  }

  function everyoneYes(st, groupId) {
    for (const a of asksOf(st, groupId)) for (const who of Object.keys(a.who)) if (a.who[who] === 'wait') answer(st, a.id, who, true);
    return yes('Everyone said yes.');
  }

  /** Applies every ask that now has all its yeses, then settles the dates once a whole plan is answered. */
  function finishAgreed(st) {
    for (const a of st.asks) {
      if (a.applied || askState(a) !== 'yes') continue;
      E.applyFix(st, a.fix);
      a.applied = true;
      if (a.fix.card) note(st, E.cardOf(st, a.fix.card), 'Agreed: ' + S.words.fixTitle(st, a.fix) + '.');
    }
    for (const g of st.plans) {
      if (g.closed || asksOf(st, g.id).some(a => askState(a) === 'wait')) continue;
      g.closed = true;
      g.day = st.today;
      const asks = asksOf(st, g.id);
      const refusedDate = asks.some(a => !a.applied && a.fix.card === g.card && a.fix.date != null);
      if (asks.some(a => a.applied)) settleDates(st, refusedDate ? g.chain.slice(1) : g.chain);
      g.after = spareOf(E.schedule(st));
    }
  }

  /**
   * Once people have agreed, the expected dates become the new promised dates.
   * Projects that are still late keep their old dates: that problem is not solved yet.
   */
  function settleDates(st, ids) {
    const plan = E.schedule(st);
    for (const id of ids) {
      const c = E.cardOf(st, id);
      if (!E.isOpen(c) || c.mood === 'stuck') continue;
      if (id !== ids[0] && plan.projects[c.project].spare < 0) continue;
      const finish = plan.when[id].finish;
      if (finish > c.due) { note(st, c, `New promised date: ${cal.short(finish)} (was ${cal.short(c.due)}).`); c.due = finish; }
      if (c.mood === 'risk' && c.newDate != null && c.newDate <= c.due) { c.mood = 'ok'; c.newDate = null; }
    }
  }

  /* ---------- Talking to people ---------- */

  function message(st, person) {
    st.contacted[person] = st.today;
    for (const c of st.cards) if (E.isOpen(c) && c.from === person) note(st, c, 'Ayu sent a message.');
    tell(st, `Ayu messaged ${name(st, person)}.`);
    if (!st.simulate) return yes('Marked as sent.');
    const reply = replyOf(st, person);
    heardFrom(st, person);
    tell(st, `${name(st, person)} replied: "${reply}"`);
    return yes(`${name(st, person)} replied: "${reply}"`);
  }

  /** What a teammate would plausibly answer in the demo. */
  function replyOf(st, person) {
    const mine = st.cards.filter(c => E.isOpen(c) && c.from === person).sort((a, b) => a.due - b.due);
    const c = mine[0];
    if (!c) return 'All done on my side.';
    if (c.split && !c.inParts && c.mood !== 'ok') return `The ${c.split.part} is final, I can send that first. The rest by ${cal.short(c.newDate ?? st.today + 2)}.`;
    if (c.mood === 'risk' && c.newDate != null) return `${cal.short(c.newDate)} is certain now.`;
    if (c.mood === 'stuck') return 'Still stuck, can we talk?';
    return `All good, ${cal.short(Math.max(c.due, st.today))} as promised.`;
  }

  function addTask(st, { who, text, due, card }) {
    if (!text.trim()) return no('Write what needs to happen.');
    st.tasks.push({ id: 'T' + st.nextId++, who, text: text.trim(), due, card: card || null, done: false });
    if (card) note(st, E.cardOf(st, card), `Next action for ${name(st, who)}: ${text.trim()} (by ${cal.short(due)}).`);
    tell(st, `${name(st, who)} has a next action: ${text.trim()}.`);
    return yes(`Given to ${name(st, who)}, due ${cal.short(due)}.`);
  }

  function doneTask(st, id) {
    const t = st.tasks.find(x => x.id === id);
    t.done = true;
    tell(st, `${name(st, t.who)} finished: ${t.text}.`);
    return yes('Ticked off.');
  }

  /* ---------- The next working day ---------- */

  const quietDays = (st, c) => cal.daysBetween(c.lastHeard, cal.toIso(st.today));

  /** One working day passes. With the demo team switched on, everybody does what the plan expects. */
  function nextDay(st) {
    const today = st.today;
    const events = [];
    const startReady = () => {
      const plan = E.schedule(st);
      for (const c of st.cards) {
        if (E.isOpen(c) && !c.started && c.mood !== 'stuck' && plan.when[c.id].start <= st.today && !E.missingInputs(st, c).length) {
          const busy = !E.isManager(st, c.from) && st.cards.some(d => d !== c && E.isOpen(d) && d.started && d.from === c.from);
          if (busy) continue;
          Object.assign(c, { started: true, startDay: st.today, lastHeard: cal.toIso(st.today) });
          note(st, c, name(st, c.from) + ' started.');
        }
      }
    };
    if (st.simulate) {
      for (const a of st.asks) for (const who of Object.keys(a.who)) if (who !== 'client' && a.who[who] === 'wait') answer(st, a.id, who, true);
      for (const c of st.cards) if (E.isOpen(c) && c.inParts && c.partDay == null) { deliverPart(st, c.id); events.push(`${name(st, c.from)} sent the ${c.split.part}`); }
      startReady();
      const plan = E.schedule(st);
      for (const c of st.cards) {
        if (E.isOpen(c) && c.started && plan.when[c.id].finish <= today) { deliver(st, c.id); events.push(`${name(st, c.from)} handed over "${c.title}"`); }
      }
      for (const c of st.cards) if (c.status === 'check') confirm(st, c.id);
      for (const t of st.tasks) if (!t.done && t.who !== 'ayu' && t.due <= today) doneTask(st, t.id);
    }
    const talking = st.simulate ? st.cards.filter(c => E.isOpen(c) && quietDays(st, c) < 3) : [];
    st.today++;
    if (st.simulate) {
      for (const c of talking) c.lastHeard = cal.toIso(st.today);
      startReady();
    }
    return yes(`${cal.long(st.today)}. ${events.length ? joinNames(events) + '.' : st.simulate ? 'The team kept working. Nothing was due.' : 'Nothing moved by itself.'}`);
  }

  S.actions = {
    start, pause, flag, backOnTrack, deliver, deliverPart, confirm, reject, moveTo,
    askFor, answer, everyoneYes, asksOf, askState,
    message, addTask, doneTask, nextDay, joinNames,
  };
})(globalThis.SiRA = globalThis.SiRA || {});
