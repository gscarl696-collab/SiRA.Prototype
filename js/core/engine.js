/*
 * The rules behind SiRA. No screen code in here: every function takes the
 * studio state and returns an answer, so it can be tested on its own
 * (see tests/engine.test.js).
 */
(function (S) {
  'use strict';
  const cal = S.cal;

  const clone = value => JSON.parse(JSON.stringify(value));
  const cardOf = (st, id) => st.cards.find(c => c.id === id);
  const projectOf = (st, id) => st.projects.find(p => p.id === id);
  const isOpen = card => card.status === 'open';
  const isManager = (st, id) => !!(st.people[id] && st.people[id].pm);

  /* ---------- When will everything land? ---------- */

  /**
   * Walks every chain forward from today.
   * Work starts when its inputs have arrived and the person is free, then takes its
   * planned number of working days. Returns expected dates per card and per project.
   */
  function schedule(st) {
    const today = st.today;
    const byId = Object.fromEntries(st.cards.map(c => [c.id, c]));

    // One person does one thing at a time, so each open card waits for that person's previous one.
    const before = {};
    const lastOf = {};
    st.cards
      .filter(c => isOpen(c) && !isManager(st, c.from))
      .sort((a, b) => (b.started - a.started) || (a.due - b.due) || (a.id < b.id ? -1 : 1))
      .forEach(c => {
        if (lastOf[c.from]) before[c.id] = lastOf[c.from];
        lastOf[c.from] = c.id;
      });

    const when = {};
    for (const c of st.cards) {
      when[c.id] = isOpen(c)
        ? { start: c.due - c.days + 1, finish: Math.max(c.due, today), heldBy: null }
        : { start: Math.min(c.startDay, c.doneDay), finish: c.doneDay, heldBy: null };
    }

    const work = c => {
      let ready = -Infinity;      // earliest day the inputs allow a start
      let notBefore = -Infinity;  // cannot finish before this day
      for (const id of c.needs) {
        const input = byId[id];
        const arrives = when[id].finish;
        if (isOpen(input)) notBefore = Math.max(notBefore, arrives);
        if (c.usesStandIn && c.standIn && c.standIn.for === id) continue;
        if (input.inParts) { ready = Math.max(ready, input.partDay ?? today); continue; }
        ready = Math.max(ready, arrives + 1);
      }

      let start, finish, heldBy = null;
      if (c.started) {
        start = c.startDay;
        finish = Math.max(c.due, start + c.days - 1);
        if (c.mood !== 'ok' && c.newDate != null) finish = c.newDate;
      } else {
        const planned = c.due - c.days + 1;
        const free = before[c.id] ? when[before[c.id]].finish + 1 : -Infinity;
        start = Math.max(planned, ready, free, today);
        finish = start + c.days - 1;
        if (free > planned && free >= ready && free > today) heldBy = 'person';
        else if (ready > planned) heldBy = 'input';
        if (c.mood !== 'ok' && c.newDate != null) finish = Math.max(c.newDate, Math.max(ready, free, today) + c.days - 1);
      }
      if (c.mood === 'stuck' && c.newDate == null) finish = Math.max(finish, today) + 2;
      finish = Math.max(finish, notBefore, today);
      return { start: Math.min(start, finish), finish, heldBy };
    };

    for (let pass = 0; pass < 80; pass++) {
      let changed = false;
      for (const c of st.cards) {
        if (!isOpen(c)) continue;
        const next = work(c), prev = when[c.id];
        if (next.start !== prev.start || next.finish !== prev.finish || next.heldBy !== prev.heldBy) { when[c.id] = next; changed = true; }
      }
      if (!changed) break;
    }

    const projects = {};
    for (const p of st.projects) {
      const last = st.cards.filter(c => c.project === p.id && c.to === 'client');
      const finish = Math.max(...last.map(c => when[c.id].finish));
      const done = last.every(c => !isOpen(c));
      let spare = p.clientDate - finish;
      if (p.inPhases && spare < 0) spare = 0;
      projects[p.id] = { finish, spare, done, state: spare < 0 ? 'late' : done ? 'done' : spare <= 2 ? 'tight' : 'ok' };
    }
    return { when, projects, before };
  }

  /** Every open card that moves if this one moves, through inputs or through a shared person. */
  function downstream(st, plan, id) {
    const found = new Set();
    const queue = [id];
    while (queue.length) {
      const from = queue.shift();
      for (const c of st.cards) {
        if (!isOpen(c) || c.id === id || found.has(c.id)) continue;
        const sharedPerson = plan.before[c.id] === from && plan.when[c.id].heldBy === 'person';
        if (c.needs.includes(from) || sharedPerson) { found.add(c.id); queue.push(c.id); }
      }
    }
    return [...found].map(x => cardOf(st, x)).sort((a, b) => plan.when[a.id].start - plan.when[b.id].start || a.due - b.due);
  }

  /* ---------- What looks wrong, and who is first? ---------- */

  /** Warning signs on one card. `strong` ones put the person on today's list. */
  function warnings(st, plan, c) {
    if (!isOpen(c)) return [];
    const out = [];
    if (c.due < st.today) out.push({ key: 'overdue', text: 'Was due ' + cal.short(c.due), level: 'bad', strong: true });
    if (c.mood === 'stuck') out.push({ key: 'stuck', text: 'Stuck', level: 'bad', strong: true });
    if (c.mood === 'risk') out.push({ key: 'risk', text: c.newDate != null ? 'Now says ' + cal.short(c.newDate) : 'Might be late', level: 'warn', strong: true });
    const quiet = cal.daysBetween(c.lastHeard, cal.toIso(st.today));
    if (quiet >= 3 && c.due - st.today <= 5) out.push({ key: 'quiet', text: 'No update for ' + quiet + ' days', level: 'warn', strong: true });
    const kept = st.cards.filter(d => isOpen(d) && !d.started && d.needs.includes(c.id) && d.due - d.days + 1 <= st.today
      && !c.inParts && !(d.usesStandIn && d.standIn && d.standIn.for === c.id));
    if (kept.length) out.push({ key: 'holding', text: kept.map(d => st.people[d.from].name).join(' and ') + ' should have started', level: 'bad', strong: true });
    if (c.revisions >= 2) out.push({ key: 'repeat', text: 'Date moved ' + c.revisions + ' times', level: 'warn', strong: true });
    if (!isManager(st, c.from)) {
      const soon = st.cards.filter(d => isOpen(d) && d.from === c.from && plan.when[d.id].start <= st.today + 4 && plan.when[d.id].finish >= st.today);
      if (new Set(soon.map(d => d.project)).size >= 2) out.push({ key: 'busy', text: 'Busy on 2 projects this week', level: 'info', strong: false });
    }
    return out;
  }

  /** Priority = Reach x Urgency x Signal, the score described in the proposal. */
  function priority(st, plan, c) {
    const next = downstream(st, plan, c.id);
    const waiting = new Set();
    if (c.to !== 'client') waiting.add(c.to);
    next.forEach(d => { if (d.from !== c.from) waiting.add(d.from); });
    const clients = new Set(next.concat(c).filter(d => d.to === 'client').map(d => d.project));
    const exposed = [...clients].filter(p => plan.projects[p].spare <= 0 && !plan.projects[p].done);
    const signs = warnings(st, plan, c);
    const reach = waiting.size + 3 * exposed.length;
    const urgency = c.due <= st.today ? 3 : c.due - st.today <= 2 ? 2 : 1;
    const signal = signs.length ? 2 : 1;
    return { card: c, next, waiting: [...waiting], exposed, signs, reach, urgency, signal, score: reach * urgency * signal };
  }

  /** Late projects that this card is actually causing: they improve if it landed today. */
  function causes(st, plan, c) {
    const late = st.projects.filter(p => plan.projects[p.id].spare < 0 && !plan.projects[p.id].done);
    if (!late.length || !isOpen(c)) return [];
    const trial = clone(st);
    Object.assign(cardOf(trial, c.id), { status: 'done', started: true, startDay: Math.min(c.startDay ?? st.today, st.today), doneDay: st.today });
    const after = schedule(trial);
    return late.filter(p => after.projects[p.id].spare > plan.projects[p.id].spare).map(p => p.id);
  }

  /** People to talk to today, most urgent first. One entry per person, with their worst card on top. */
  function peopleToContact(st, plan) {
    const byPerson = {};
    for (const c of st.cards) {
      if (!isOpen(c) || isManager(st, c.from)) continue;
      const p = priority(st, plan, c);
      if (!p.signs.some(s => s.strong)) continue;
      (byPerson[c.from] = byPerson[c.from] || []).push(p);
    }
    return Object.entries(byPerson).map(([person, items]) => {
      items.sort((a, b) => b.score - a.score);
      return { person, items, top: items[0], score: items[0].score, contacted: st.contacted[person] === st.today };
    }).sort((a, b) => b.score - a.score);
  }

  /* ---------- What can still be saved? ---------- */

  // Lower is cheaper. The client is always the last resort.
  const COST = { parts: 1, standIn: 1, handOn: 2, extraDay: 3, phases: 6, moveDate: 10 };

  const fixKey = f => [f.type, f.card || f.project, f.person || ''].join(':');

  /** Every realistic way to win days back when this card is late. */
  function fixesFor(st, plan, id) {
    const c = cardOf(st, id);
    if (!c || !isOpen(c)) return [];
    const chain = [c, ...downstream(st, plan, id)];
    const late = [...new Set(chain.map(d => d.project))].filter(p => plan.projects[p].spare < 0 && !plan.projects[p].done);
    const fixes = [];
    if (c.split && !c.inParts) fixes.push({ type: 'parts', card: c.id, people: [c.from, c.to] });
    for (const d of chain) {
      if (d.standIn && !d.usesStandIn && !d.started && isOpen(cardOf(st, d.standIn.for))) {
        fixes.push({ type: 'standIn', card: d.id, people: [d.from] });
      }
      if (d.canGoTo && !d.started) for (const person of d.canGoTo) if (person !== d.from) fixes.push({ type: 'handOn', card: d.id, person, people: [person, d.from, d.to] });
    }
    chain.slice(1).filter(d => d.days >= 2 && !d.extraDay && !d.started && !isManager(st, d.from) && late.includes(d.project)).slice(0, 2)
      .forEach(d => fixes.push({ type: 'extraDay', card: d.id, people: [d.from] }));
    for (const p of late) {
      const project = projectOf(st, p);
      if (project.phase && !project.inPhases) fixes.push({ type: 'phases', project: p, people: ['client'] });
      fixes.push({ type: 'moveDate', project: p, date: plan.projects[p].finish, people: ['client'] });
    }
    // Never suggest again what somebody already said no to
    const refused = new Set(st.asks.filter(a => Object.values(a.who).includes('no')).map(a => fixKey(a.fix)));
    return fixes.filter(f => !refused.has(fixKey(f))).sort((a, b) => COST[a.type] - COST[b.type]);
  }

  function applyFix(st, f) {
    const c = f.card && cardOf(st, f.card);
    const p = f.project && projectOf(st, f.project);
    if (f.type === 'parts') { c.inParts = true; c.partDay = null; }
    if (f.type === 'standIn') c.usesStandIn = true;
    if (f.type === 'handOn') Object.assign(c, { from: f.person, mood: 'ok', newDate: null, lastHeard: cal.toIso(st.today) });
    if (f.type === 'extraDay') { c.days = Math.max(1, c.days - 1); c.extraDay = true; }
    if (f.type === 'phases') p.inPhases = true;
    if (f.type === 'moveDate') p.clientDate = Math.max(p.clientDate, f.date);
    if (f.type === 'newDate') { c.due = f.date; c.mood = 'ok'; c.newDate = null; c.revisions++; }
  }

  function tryFixes(st, fixes) {
    const trial = clone(st);
    fixes.forEach(f => applyFix(trial, f));
    return schedule(trial);
  }

  const daysLate = plan => Object.values(plan.projects).reduce((sum, p) => sum + Math.max(0, -p.spare), 0);

  /** The cheapest combination (up to three fixes) that leaves the fewest late days across the whole studio. */
  function bestFixes(st, plan, id) {
    const options = fixesFor(st, plan, id);
    let best = { picks: [], late: daysLate(plan), cost: 0 };
    const walk = (from, picks, cost) => {
      if (picks.length) {
        const late = daysLate(tryFixes(st, picks));
        if (late < best.late || (late === best.late && cost < best.cost)) best = { picks: picks.slice(), late, cost };
      }
      if (picks.length === 3) return;
      for (let i = from; i < options.length; i++) walk(i + 1, picks.concat(options[i]), cost + COST[options[i].type]);
    };
    walk(0, [], 0);
    return best.picks;
  }

  /** A copy of the studio in which this card lands `extra` working days later than expected. */
  function whatIf(st, id, extra) {
    if (!extra) return st;
    const trial = clone(st);
    const c = cardOf(trial, id);
    const now = schedule(st).when[id].finish;
    if (!c.started) { c.started = true; c.startDay = Math.max(schedule(st).when[id].start, 0); }
    c.mood = 'risk';
    c.newDate = now + extra;
    return trial;
  }

  /* ---------- Board columns ---------- */

  const COLUMNS = ['next', 'doing', 'help', 'check', 'done'];

  function columnOf(st, c) {
    if (c.status === 'done') return 'done';
    if (c.status === 'check') return 'check';
    if (c.mood !== 'ok' || c.due < st.today) return 'help';
    return c.started ? 'doing' : 'next';
  }

  /** Inputs that still stop this card from starting. */
  function missingInputs(st, c) {
    return c.needs.map(id => cardOf(st, id)).filter(input => {
      if (input.status === 'done') return false;
      if (c.usesStandIn && c.standIn.for === input.id) return false;
      if (input.inParts && input.partDay != null) return false;
      return true;
    });
  }

  S.engine = {
    clone, cardOf, projectOf, isOpen, isManager,
    schedule, downstream, warnings, priority, causes, peopleToContact,
    fixKey, fixesFor, applyFix, tryFixes, bestFixes, whatIf,
    COLUMNS, columnOf, missingInputs,
  };
})(globalThis.SiRA = globalThis.SiRA || {});
