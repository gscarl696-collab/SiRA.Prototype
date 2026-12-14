/* Team: what each person owes, who is waiting for them, and what they are waiting for. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, kit } = S;
  const { esc, face, tag } = kit;

  S.views.team = () => {
    const { st, plan } = S.store;
    const rows = Object.values(st.people).filter(p => !p.pm).map(p => {
      const mine = st.cards.filter(c => E.isOpen(c) && c.from === p.id).sort((a, b) => plan.when[a.id].finish - plan.when[b.id].finish);
      const now = mine[0];
      const waiting = [...new Set(mine.flatMap(c => E.priority(st, plan, c).waiting))].filter(x => x !== p.id);
      const needs = [...new Set(mine.flatMap(c => E.missingInputs(st, c)))];
      const late = mine.some(c => E.columnOf(st, c) === 'help');
      const quiet = now ? cal.daysBetween(now.lastHeard, cal.toIso(st.today)) : 0;
      return { p, mine, now, waiting, needs, late, quiet };
    }).sort((a, b) => b.late - a.late || b.waiting.length - a.waiting.length);

    const body = rows.map(({ p, mine, now, waiting, needs, quiet }) => {
      const s = now && W.cardStatus(st, plan, now);
      return `<tr>
        <th scope="row"><span class="person">${face(p.id)}<span><b>${esc(p.name)}</b><small>${esc(p.role)}</small></span></span></th>
        <td data-label="Has to hand over">${now ? `<button class="link plain" data-do="open" data-id="${now.id}">${esc(now.title)}</button> <span class="soft">by ${esc(cal.short(plan.when[now.id].finish))}</span>${mine.length > 1 ? `<small class="soft">then ${esc(W.list(mine.slice(1).map(c => W.lower(c.title))))}</small>` : ''}` : '<span class="soft">Nothing open</span>'}</td>
        <td data-label="Status">${s ? tag(s.tone, s.text) : ''}</td>
        <td data-label="Who waits for them">${waiting.length ? `<span class="faces">${waiting.map(x => face(x)).join('')}</span><small class="soft">${esc(W.list(waiting.map(x => W.Name(st, x))))}</small>` : '<span class="soft">Nobody</span>'}</td>
        <td data-label="They are waiting for">${needs.length ? needs.map(c => `<span class="need">${esc(c.title)} <span class="soft">from ${esc(W.name(st, c.from))}</span></span>`).join('') : '<span class="soft">Nothing</span>'}</td>
        <td data-label="Last update">${now ? (quiet === 0 ? 'Today' : W.days(quiet) + ' ago') : '<span class="soft">No open work</span>'}</td>
        <td class="right">${now ? `<button class="btn small" data-do="write" data-id="${now.id}">Message</button>` : ''}</td></tr>`;
    }).join('');

    return `<section class="page-head"><div><h1>Team</h1><p>Who has to hand over what, and who is waiting for it.</p></div></section>
      <div class="table-wrap"><table class="team"><thead><tr><th>Person</th><th>Has to hand over</th><th>Status</th><th>Who waits for them</th><th>They are waiting for</th><th>Last update</th><th><span class="sr">Message</span></th></tr></thead><tbody>${body}</tbody></table></div>`;
  };
})(globalThis.SiRA = globalThis.SiRA || {});
