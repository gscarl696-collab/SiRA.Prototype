/* The panel that slides in when you click a card: what it is, what you can do, what happened. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, kit } = S;
  const { esc, face, icon, tag } = kit;

  S.cardPanel = () => {
    const { st, plan } = S.store;
    const c = S.ui.card && E.cardOf(st, S.ui.card);
    if (!c) return '';
    const pm = st.seeAs === 'ayu';
    const mine = pm || c.from === st.seeAs;
    const receiver = pm || c.to === st.seeAs;
    const s = W.cardStatus(st, plan, c);
    const column = E.columnOf(st, c);
    const finish = plan.when[c.id].finish;
    const missing = E.isOpen(c) ? E.missingInputs(st, c) : [];
    const next = st.cards.filter(d => d.needs.includes(c.id));
    const causes = E.causes(st, plan, c);
    const acts = [];
    const add = (label, action, primary) => acts.push(`<button class="btn${primary ? ' primary' : ''}" data-do="${action}" data-id="${c.id}">${esc(label)}</button>`);

    if (column === 'check' && receiver) { add('Yes, it works', 'works', true); add('Not yet', 'notYet'); }
    if (E.isOpen(c)) {
      if (pm && causes.length) add('Fix this', 'fix', true);
      else if (pm && (c.mood === 'risk' || c.due < st.today)) add('Agree new date', 'newDate', true);
      if (mine && c.inParts && c.partDay == null) add(`Send the ${c.split.part}`, 'sendPart');
      if (mine && !c.started && !missing.length) add('Start', 'start', !acts.length);
      if (mine && (c.started || !missing.length)) add(c.to === 'client' ? 'Mark as sent' : `Hand over to ${W.name(st, c.to)}`, 'handOver', c.started && !acts.length);
      if (mine && c.mood === 'stuck') add('Not stuck any more', 'unstick');
      if (mine && column !== 'help') add('Will be late or stuck', 'flagAsk');
      if (pm && c.from !== 'ayu') add(`Message ${W.name(st, c.from)}`, 'write');
      if (pm && !causes.length) add('What if this is late?', 'fix');
      if (pm) add('Give someone a next action', 'giveTask');
    }
    const tasks = st.tasks.filter(t => t.card === c.id);
    const link = d => `<li><button class="link plain" data-do="open" data-id="${d.id}">${esc(d.title)}</button> <span class="soft">${esc(W.Name(st, d.from))}, ${esc(cal.short(plan.when[d.id].finish))}</span></li>`;

    return `<div class="panel-back" data-do="closePanel"></div><aside class="side" role="dialog" aria-modal="true" aria-label="${esc(c.title)}">
      <button class="side-x" data-do="closePanel" aria-label="Close">${icon('close')}</button>
      <p class="soft">${esc(W.project(st, c.project))}</p><h2>${esc(c.title)}</h2>
      <p>${tag(s.tone, s.text)}</p>
      <div class="handover">${face(c.from, 'big')}<div><b>${esc(W.Name(st, c.from))}</b><small>${esc(st.people[c.from].role)}</small></div>${icon('arrow')}${face(c.to, 'big')}<div><b>${esc(W.Name(st, c.to))}</b><small>${c.to === 'client' ? 'Final delivery' : esc(st.people[c.to].role)}</small></div></div>
      <dl><div><dt>Promised</dt><dd>${esc(cal.short(c.due))}${c.due !== c.firstDue ? ` <span class="soft">first ${esc(cal.short(c.firstDue))}</span>` : ''}</dd></div>
        <div><dt>${E.isOpen(c) ? 'Will land' : 'Handed over'}</dt><dd class="${E.isOpen(c) && finish > c.due ? 'bad-text' : ''}">${esc(cal.short(finish))}</dd></div>
        <div><dt>Takes</dt><dd>${W.days(c.days)}</dd></div></dl>
      ${acts.length ? `<div class="side-actions">${acts.join('')}</div>` : ''}
      ${c.needs.length ? `<h3>Needs first</h3><ul class="links">${c.needs.map(id => link(E.cardOf(st, id))).join('')}</ul>` : ''}
      ${next.length ? `<h3>Waiting for this</h3><ul class="links">${next.map(link).join('')}</ul>` : ''}
      ${tasks.length ? `<h3>Next actions</h3><ul class="links">${tasks.map(t => `<li>${t.done ? '<s>' : ''}${esc(W.Name(st, t.who))}: ${esc(t.text)}${t.done ? '</s>' : ''} <span class="soft">by ${esc(cal.short(t.due))}</span></li>`).join('')}</ul>` : ''}
      ${c.log.length ? `<h3>What happened</h3><ul class="log">${c.log.slice().reverse().map(l => `<li><time>${esc(l.w)}</time><span>${esc(l.x)}</span></li>`).join('')}</ul>` : ''}
    </aside>`;
  };

  S.on.open = d => { if (S.dragging()) return; S.ui.card = d.id; S.render(); const x = document.querySelector('.side-x'); if (x) x.focus(); };
  S.on.closePanel = () => { S.ui.card = null; S.render(); };
})(globalThis.SiRA = globalThis.SiRA || {});
