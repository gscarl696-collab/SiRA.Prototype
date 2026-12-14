/* My work: what a teammate sees. Three short lists and big buttons. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, actions: A, kit } = S;
  const { esc, face } = kit;

  const answers = (groupId, me) => `<button class="btn" data-do="answerAll" data-id="${groupId}" data-who="${me}" data-yes="0">No</button><button class="btn primary" data-do="answerAll" data-id="${groupId}" data-who="${me}" data-yes="1">Yes, I can</button>`;

  S.views.mine = () => {
    const { st, plan } = S.store;
    const me = st.seeAs, who = st.people[me];
    const asked = st.plans.filter(g => A.asksOf(st, g.id).some(a => a.who[me] === 'wait'));
    const check = st.cards.filter(c => c.status === 'check' && c.to === me);
    const mine = st.cards.filter(c => E.isOpen(c) && c.from === me).sort((a, b) => (b.started - a.started) || plan.when[a.id].start - plan.when[b.id].start);
    const coming = st.cards.filter(c => E.isOpen(c) && c.to === me).sort((a, b) => plan.when[a.id].finish - plan.when[b.id].finish);
    const tasks = st.tasks.filter(t => !t.done && t.who === me);
    const todo = asked.length + check.length;

    const work = c => {
      const s = W.cardStatus(st, plan, c);
      const missing = E.missingInputs(st, c);
      const next = st.cards.filter(d => E.isOpen(d) && d.needs.includes(c.id)).map(d => W.Name(st, d.from));
      const acts = [];
      if (c.inParts && c.partDay == null) acts.push(`<button class="btn primary" data-do="sendPart" data-id="${c.id}">Send the ${esc(c.split.part)}</button>`);
      if (!c.started && !missing.length) acts.push(`<button class="btn primary" data-do="start" data-id="${c.id}">Start</button>`);
      if (c.started) acts.push(`<button class="btn${c.inParts && c.partDay == null ? '' : ' primary'}" data-do="handOver" data-id="${c.id}">Hand over to ${esc(W.name(st, c.to))}</button>`);
      acts.push(`<button class="btn" data-do="flagAsk" data-id="${c.id}">I'll be late or I'm stuck</button>`);
      return `<li class="work"><div><p class="soft">${esc(W.project(st, c.project))}</p><h3><button data-do="open" data-id="${c.id}">${esc(c.title)}</button></h3>
        <p>${kit.tag(s.tone, s.text)} <span>Due ${esc(cal.short(c.due))}.</span> ${next.length ? `<span>${esc(W.list([...new Set(next)]))} ${new Set(next).size > 1 ? 'are' : 'is'} waiting for this.</span>` : ''}</p></div><div class="todo-actions">${acts.join('')}</div></li>`;
    };

    return `<section class="headline"><h1>Hi ${esc(who.name)}.</h1><p>${todo ? `${todo} ${todo === 1 ? 'thing needs' : 'things need'} your answer.` : mine.length ? `Next up: ${esc(W.lower(mine[0].title))}, due ${esc(cal.short(mine[0].due))}.` : 'Nothing open. Enjoy the quiet.'}</p></section>
    <div class="mine">
      ${asked.map(g => `<section class="question"><h2>Ayu asks: can you do this?</h2><ul>${A.asksOf(st, g.id).filter(a => a.who[me] === 'wait').map(a => `<li><b>${esc(W.fixTitle(st, a.fix))}</b><span>${esc(W.fixWhy(st, a.fix))}</span></li>`).join('')}</ul><div class="todo-actions">${answers(g.id, me)}</div></section>`).join('')}
      ${check.map(c => `<section class="question"><h2>${esc(W.Name(st, c.from))} handed you the ${esc(W.lower(c.title))}. Does it work?</h2><div class="todo-actions"><button class="btn" data-do="notYet" data-id="${c.id}">Not yet</button><button class="btn primary" data-do="works" data-id="${c.id}">Yes, it works</button></div></section>`).join('')}
      ${tasks.length ? `<section><h2>Ayu asked you to</h2><ul class="todo">${tasks.map(t => `<li class="todo-row"><div><h3>${esc(t.text)}</h3><p>By ${esc(cal.short(t.due))}</p></div><button class="btn" data-do="taskDone" data-id="${t.id}">Done</button></li>`).join('')}</ul></section>` : ''}
      <section><h2>Your work</h2>${mine.length ? `<ul class="works">${mine.map(work).join('')}</ul>` : '<p class="soft">Nothing open.</p>'}</section>
      <section><h2>Coming to you</h2>${coming.length ? `<ul class="coming">${coming.map(c => `<li>${face(c.from)}<span><b>${esc(c.title)}</b> from ${esc(W.name(st, c.from))}</span><time>${esc(cal.short(plan.when[c.id].finish))}</time></li>`).join('')}</ul>` : '<p class="soft">Nothing on its way.</p>'}</section>
    </div>`;
  };
})(globalThis.SiRA = globalThis.SiRA || {});
