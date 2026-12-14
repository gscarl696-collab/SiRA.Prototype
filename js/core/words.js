/*
 * All the plain-language sentences in one place.
 * If a line in SiRA sounds like project-management jargon, fix it here.
 */
(function (S) {
  'use strict';
  const { cal, engine: E } = S;

  const name = (st, id) => id === 'client' ? 'the client' : st.people[id].name;
  const Name = (st, id) => id === 'client' ? 'The client' : st.people[id].name;
  const lower = text => /^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text;
  const list = items => items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  const days = n => n + (n === 1 ? ' day' : ' days');
  const project = (st, id) => E.projectOf(st, id).name;

  /** "2 days late", "1 day to spare" */
  function spare(p) {
    if (p.done) return p.spare > 0 ? 'Done, ' + days(p.spare) + ' early' : p.spare === 0 ? 'Done, on time' : 'Done, ' + days(-p.spare) + ' late';
    if (p.spare < 0) return days(-p.spare) + ' late';
    if (p.spare === 0) return 'On time, nothing to spare';
    return days(p.spare) + ' to spare';
  }

  function headline(st, plan) {
    const late = st.projects.filter(p => plan.projects[p.id].state === 'late' && !plan.projects[p.id].done);
    const open = st.projects.filter(p => !plan.projects[p.id].done);
    if (!open.length) return { bad: false, title: 'Everything is delivered.', sub: 'All four projects are with their clients.' };
    if (!late.length) return { bad: false, title: 'Every project is on time.', sub: 'Keep it that way: the list below is what still needs you today.' };
    const title = (late.length === 1 ? late[0].name + ' will be late' : late.length + ' projects will be late') + ' unless you act.';
    const asking = st.plans.find(g => !g.closed);
    if (asking) return { bad: true, title, sub: 'You already asked the team. The dates move as soon as they say yes.' };
    const guilty = E.peopleToContact(st, plan).map(x => x.items.map(i => i.card)).flat()
      .find(c => E.causes(st, plan, c).length === late.length);
    const sub = guilty
      ? `${late.length > 1 ? (late.length === 2 ? 'Both are' : 'They are all') : 'It is'} waiting for one thing: the ${lower(guilty.title)} from ${name(st, guilty.from)}.`
      : 'Start with the first item below.';
    return { bad: true, title, sub };
  }

  /** What is going on with one card, in a few words. */
  function cardStatus(st, plan, c) {
    if (c.status === 'done') return { tone: 'done', text: 'Done ' + cal.short(c.doneDay) };
    if (c.status === 'check') return { tone: 'info', text: `${Name(st, c.to)} needs to check it` };
    const sign = E.warnings(st, plan, c).find(s => ['stuck', 'overdue', 'risk', 'quiet'].includes(s.key));
    if (sign) {
      if (sign.key === 'overdue' && c.newDate != null) return { tone: 'bad', text: `Late, now says ${cal.short(c.newDate)}` };
      return { tone: sign.level === 'bad' ? 'bad' : 'warn', text: sign.text };
    }
    if (c.started) return { tone: 'info', text: 'In progress' };
    const missing = E.missingInputs(st, c);
    const finish = plan.when[c.id].finish;
    if (missing.length) return { tone: finish > c.due ? 'bad' : 'quiet', text: 'Waits for ' + name(st, missing[0].from) + (missing.length > 1 ? ' +' + (missing.length - 1) : '') };
    const busy = !E.isManager(st, c.from) && st.cards.some(d => d !== c && E.isOpen(d) && d.started && d.from === c.from);
    if (busy) return { tone: finish > c.due ? 'bad' : 'quiet', text: `${Name(st, c.from)} is on another job` };
    return { tone: finish > c.due ? 'warn' : 'ok', text: 'Ready to start' };
  }

  /* ---------- Fixes ---------- */

  function fixTitle(st, f) {
    const c = f.card && E.cardOf(st, f.card);
    const p = f.project && E.projectOf(st, f.project);
    switch (f.type) {
      case 'parts': return `Send the ${c.split.part} now, the ${c.split.rest} ${f.date != null ? 'by ' + cal.short(f.date) : 'later'}`;
      case 'standIn': return `Start the ${lower(c.title)} with ${c.standIn.use}`;
      case 'handOn': return `Let ${name(st, f.person)} do the ${lower(c.title)}`;
      case 'extraDay': return `${Name(st, c.from)} puts in extra hours on the ${lower(c.title)}`;
      case 'phases': return `Give the client ${p.phase.core} first, ${p.phase.extras} later`;
      case 'moveDate': return `Ask the client to accept ${cal.short(f.date)}`;
      case 'newDate': return `Move the ${lower(c.title)} to ${cal.short(f.date)}`;
    }
  }

  function fixWhy(st, f) {
    const c = f.card && E.cardOf(st, f.card);
    switch (f.type) {
      case 'parts': return `${Name(st, c.to)} only needs the ${c.split.part} to begin, so nobody sits waiting.`;
      case 'standIn': return `${Name(st, c.from)} starts now and swaps in the ${c.standIn.real} when ${/s$/.test(c.standIn.real) ? 'they arrive' : 'it arrives'}.`;
      case 'handOn': return `${name(st, f.person)} has room this week. ${name(st, c.from)} stays on the other job.`;
      case 'extraDay': return 'Saves one day, but costs someone an evening or a Saturday.';
      case 'phases': return 'The client gets the important part on time. Needs their yes.';
      case 'moveDate': return 'Last resort. Protects the team, not the promise.';
      case 'newDate': return 'So everyone works with the same date again.';
    }
  }

  /** "Kopi Senja 2 days late → 1 day to spare" pairs for a trial plan. */
  function changes(st, before, after) {
    return st.projects.filter(p => before.projects[p.id].spare !== after.projects[p.id].spare || before.projects[p.id].spare < 0)
      .map(p => ({ id: p.id, name: p.name, from: before.projects[p.id], to: after.projects[p.id] }));
  }

  /* ---------- Why someone is first on the list ---------- */

  function whyFirst(st, plan, card) {
    const s = E.priority(st, plan, card);
    const people = s.waiting.length, clients = s.exposed.length;
    const when = card.due < st.today ? 'It was due ' + cal.short(card.due) : card.due === st.today ? 'It is due today' : 'It is due ' + cal.short(card.due);
    return {
      score: s.score,
      rows: [
        { label: 'Who is affected', text: `${people} ${people === 1 ? 'teammate' : 'teammates'}${clients ? ' and ' + clients + (clients === 1 ? ' client' : ' clients') : ''}`, points: s.reach, how: clients ? `${people} + 3 for each client` : 'one point each' },
        { label: 'How soon', text: when, points: s.urgency, how: '3 = now, 2 = within 2 days, 1 = later' },
        { label: 'Warning signs', text: s.signs.length ? s.signs.map(x => x.text).join('. ') : 'none', points: s.signal, how: '2 = yes, 1 = no' },
      ],
    };
  }

  S.words = { name, Name, lower, list, days, project, spare, headline, cardStatus, fixTitle, fixWhy, changes, whyFirst };
})(globalThis.SiRA = globalThis.SiRA || {});
