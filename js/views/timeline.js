/* Timeline: when each piece of work is expected to land, day by day. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, kit } = S;
  const { esc } = kit;

  S.views.timeline = () => {
    const { st, plan } = S.store;
    const first = cal.toIndex('2026-12-07');
    const last = Math.max(...st.projects.map(p => Math.max(p.clientDate, plan.projects[p.id].finish))) + 1;
    const span = last - first + 1;
    const at = (from, to) => `grid-column:${Math.max(from, first) - first + 2} / ${Math.max(to, first) - first + 3}`;

    const heads = [];
    for (let d = first; d <= last; d++) {
      const [weekday, num] = cal.short(d).split(' ');
      heads.push(`<div class="tl-day${d === st.today ? ' is-today' : ''}${cal.weekdayOf(d) === 1 ? ' monday' : ''}" style="${at(d, d)}"><small>${weekday}</small><b>${num}</b></div>`);
    }

    const groups = st.projects.map(p => {
      const cards = st.cards.filter(c => c.project === p.id && (E.isOpen(c) || c.doneDay >= first)).sort((a, b) => plan.when[a.id].start - plan.when[b.id].start || a.due - b.due);
      const rows = cards.map(c => {
        const w = plan.when[c.id];
        const s = W.cardStatus(st, plan, c);
        // The bar turns red where it runs past the promised day
        const from = Math.max(w.start, first), length = w.finish - from + 1;
        const onTime = Math.max(0, Math.min(length, c.due - from + 1)) / length * 100;
        const people = `${W.Name(st, c.from)} → ${c.to === 'client' ? 'Client' : W.Name(st, c.to)}`;
        return `<div class="tl-row"><button class="tl-label" data-do="open" data-id="${c.id}"><b>${esc(c.title)}</b><small>${esc(people)}</small></button>
          ${S.ui.original ? `<span class="tl-original" style="${at(c.firstDue - c.firstDays + 1, c.firstDue)}"></span>` : ''}
          <button class="tl-bar${E.isOpen(c) ? '' : ' done'}" data-do="open" data-id="${c.id}" style="${at(w.start, w.finish)};--ok:${onTime}%" title="${esc(c.title)}: ${esc(cal.short(Math.max(w.start, first)))} to ${esc(cal.short(w.finish))}. ${esc(s.text)}" aria-label="${esc(c.title)}, lands ${esc(cal.short(w.finish))}"></button></div>`;
      }).join('');
      const info = plan.projects[p.id];
      return `<section class="tl-project"><div class="tl-row tl-title"><div class="tl-label"><b>${esc(p.name)}</b></div><span class="tl-client ${info.state === 'late' ? 'bad' : ''}" style="${at(p.clientDate, p.clientDate)}">${kit.icon('flag')}<em>Client</em></span><span class="tl-state">${kit.spareTag(info)}</span></div>${rows}</section>`;
    }).join('');

    return `<section class="page-head"><div><h1>Timeline</h1><p>When each piece of work will land. Red is the part after the promised day. The flag is the client's date.</p></div>
      <label class="switch"><input type="checkbox" data-change="original"${S.ui.original ? ' checked' : ''}><span>Show the original plan</span></label></section>
      <div class="tl-scroll"><div class="timeline" style="--days:${span};--today:${st.today - first}">
        <div class="tl-row tl-head"><div class="tl-label"></div>${heads.join('')}</div>${groups}
      </div></div>`;
  };

  S.change.original = el => { S.ui.original = el.checked; S.render(); };
})(globalThis.SiRA = globalThis.SiRA || {});
