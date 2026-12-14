/*
 * Builds the project manager's list for today: one line per thing to do,
 * most important first, each with exactly one button.
 */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W } = S;

  function todos(st, plan) {
    const out = [];
    const covered = new Set();     // late projects that already have a line
    const handled = new Set();     // cards that already have a line
    const contacts = E.peopleToContact(st, plan);

    // 1. Plans waiting for answers
    for (const g of st.plans) {
      if (g.closed) continue;
      const c = E.cardOf(st, g.card);
      const waiting = [...new Set(S.actions.asksOf(st, g.id).flatMap(a => Object.keys(a.who).filter(w => a.who[w] === 'wait')))];
      out.push({ kind: 'asking', rank: 900, card: g.card, group: g.id, title: `Waiting for ${W.list(waiting.map(w => W.name(st, w)))} to say yes`, text: `Your plan for the ${W.lower(c.title)}. Dates change as soon as they agree.`, button: 'See answers' });
      handled.add(g.card);
      E.causes(st, plan, c).forEach(p => covered.add(p));
    }

    // 2. Cards that are making a project late
    const blame = (c, causes, score) => {
      causes.forEach(p => covered.add(p));
      handled.add(c.id);
      const next = E.missingInputs ? st.cards.filter(d => E.isOpen(d) && !d.started && d.needs.includes(c.id)) : [];
      const waits = next.length ? `${W.list([...new Set(next.map(d => W.Name(st, d.from)))])} can't start. ` : '';
      const worst = Math.max(...causes.map(p => -plan.projects[p].spare));
      const same = causes.every(p => -plan.projects[p].spare === worst);
      const names = W.list(causes.map(p => W.project(st, p)));
      out.push({
        kind: 'fix', rank: 1000 + score, card: c.id, person: c.from, score,
        // Only name a person when the delay is theirs, not when their work arrived late
        title: c.mood !== 'ok' || (c.due < st.today && c.started && c.startDay + c.days - 1 <= c.due) ? `${W.Name(st, c.from)} is late with the ${W.lower(c.title)}` : `The ${W.lower(c.title)} will not be ready in time`,
        text: waits + `${names} will ${causes.length > 1 ? 'both ' : ''}be ${same ? '' : 'up to '}${W.days(worst)} late.`,
        button: 'Fix this',
      });
    };
    for (const p of contacts) {
      for (const item of p.items) {
        const causes = E.causes(st, plan, item.card).filter(x => !covered.has(x));
        if (causes.length && !handled.has(item.card.id)) { blame(item.card, causes, item.score); break; }
      }
    }
    for (const p of st.projects) {
      if (plan.projects[p.id].spare >= 0 || plan.projects[p.id].done || covered.has(p.id)) continue;
      const root = st.cards.filter(c => E.isOpen(c) && E.causes(st, plan, c).includes(p.id))
        .sort((a, b) => (a.project !== p.id) - (b.project !== p.id) || plan.when[a.id].finish - plan.when[b.id].finish)[0];
      if (root) blame(root, [p.id], E.priority(st, plan, root).score);
    }

    // 3. Late but harmless, or silent
    const busyFixing = new Set(out.filter(t => t.kind === 'fix').map(t => t.person));
    for (const p of contacts) {
      if (busyFixing.has(p.person)) continue;
      const item = p.items.find(i => !handled.has(i.card.id));
      if (!item) continue;
      const c = item.card;
      if (st.plans.some(g => !g.closed && g.chain.includes(c.id) && E.cardOf(st, g.card).from === c.from)) continue;
      if (c.mood === 'risk' && c.newDate != null) {
        const extra = c.newDate - c.due;
        out.push({
          kind: 'date', rank: 100 + item.score, card: c.id, person: p.person, score: item.score,
          title: extra > 0 ? `${W.Name(st, c.from)} needs ${extra} more ${extra === 1 ? 'day' : 'days'} for the ${W.lower(c.title)}` : `${W.Name(st, c.from)} is worried about the ${W.lower(c.title)}`,
          text: `Promised ${cal.short(c.due)}, now says ${cal.short(c.newDate)}. No client is affected by this alone.`,
          button: 'Agree new date',
        });
      } else if (!p.contacted) {
        const quiet = item.signs.find(s => s.key === 'quiet');
        const next = st.cards.filter(d => E.isOpen(d) && d.needs.includes(c.id));
        out.push({
          kind: 'message', rank: 100 + item.score, card: c.id, person: p.person, score: item.score,
          title: quiet ? `${W.Name(st, c.from)}: ${W.lower(quiet.text)}` : `Check in with ${W.name(st, c.from)} about the ${W.lower(c.title)}`,
          text: `"${c.title}" is due ${cal.short(c.due)}.` + (next.length ? ` ${W.list([...new Set(next.map(d => W.Name(st, d.from)))])} ${next.length > 1 ? 'start' : 'starts'} right after.` : ''),
          button: 'Write message',
        });
      }
    }

    // 4. Work that landed with Ayu, Ayu's own work, and next actions
    for (const c of st.cards) {
      if (c.status === 'check' && (c.to === 'ayu' || c.to === 'client')) {
        const client = c.to === 'client';
        out.push({ kind: 'check', rank: 400, card: c.id, title: client ? `Did the client approve the ${W.lower(c.title)}?` : `Check the ${W.lower(c.title)} from ${W.name(st, c.from)}`, text: `${W.project(st, c.project)}. It only counts as done when ${client ? 'the client says yes' : 'it really works'}.`, button: 'Yes', second: 'No' });
      }
      if (E.isOpen(c) && c.from === 'ayu' && !E.missingInputs(st, c).length) {
        out.push({ kind: 'send', rank: 300, card: c.id, title: `Send the ${W.lower(c.title)} to ${W.name(st, c.to)}`, text: `${W.project(st, c.project)}, promised ${cal.short(c.due)}.`, button: 'Mark as sent' });
      }
    }
    for (const t of st.tasks) {
      if (t.done) continue;
      const mine = t.who === 'ayu';
      if (!mine && t.due > st.today) continue;
      out.push({ kind: 'task', rank: mine ? 250 : 50, task: t.id, card: t.card, title: mine ? t.text : `Did ${W.name(st, t.who)} do this? ${t.text}`, text: 'Next action, due ' + cal.short(t.due) + '.', button: 'Done' });
    }
    return out.sort((a, b) => b.rank - a.rank);
  }

  S.todos = todos;
})(globalThis.SiRA = globalThis.SiRA || {});
