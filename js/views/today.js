/* Today: one sentence about how things are, one list of what to do, and the projects. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, kit } = S;
  const { esc, face, icon } = kit;

  function buttons(t, big) {
    const main = big ? 'btn primary' : 'btn';
    const attrs = {
      fix: `data-do="fix" data-id="${t.card}"`,
      asking: `data-do="answers" data-id="${t.group}"`,
      date: `data-do="newDate" data-id="${t.card}"`,
      message: `data-do="write" data-id="${t.card}"`,
      check: `data-do="works" data-id="${t.card}"`,
      send: `data-do="handOver" data-id="${t.card}"`,
      task: `data-do="taskDone" data-id="${t.task}"`,
    }[t.kind];
    return `${t.second ? `<button class="btn" data-do="notYet" data-id="${t.card}">${esc(t.second)}</button>` : ''}<button class="${main}" ${attrs}>${esc(t.button)}</button>`;
  }

  function why(card) {
    const w = W.whyFirst(S.store.st, S.store.plan, card);
    return `<div class="why"><table>
      ${w.rows.map(r => `<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.text)}</td><td class="num">${r.points}</td></tr>`).join('')}
      <tr class="sum"><th scope="row">Score</th><td>${w.rows.map(r => r.points).join(' × ')}</td><td class="num">${w.score}</td></tr>
    </table><p>The highest score goes to the top of your list.</p></div>`;
  }

  function firstItem(t) {
    const card = t.card && E.cardOf(S.store.st, t.card);
    const scored = t.kind === 'fix' || t.kind === 'message' || t.kind === 'date';
    return `<article class="first" data-tour="first">
      <p class="first-label">Do this first</p>
      <h3>${esc(t.title)}</h3>
      <p class="first-text">${esc(t.text)}</p>
      <div class="first-actions">${buttons(t, true)}${scored ? `<button class="link on-dark" data-do="why" aria-expanded="${S.ui.why}">${S.ui.why ? 'Hide the reason' : 'Why is this first?'}</button>` : ''}</div>
      ${scored && S.ui.why ? why(card) : ''}
    </article>`;
  }

  const row = t => `<li class="todo-row"><div><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></div><div class="todo-actions">${buttons(t)}</div></li>`;

  /** One project as a relay: each person hands over to the next until it reaches the client. */
  function track(p) {
    const { st, plan } = S.store;
    const info = plan.projects[p.id];
    const cards = st.cards.filter(c => c.project === p.id).sort((a, b) => plan.when[a.id].finish - plan.when[b.id].finish || a.due - b.due);
    const runners = cards.filter(c => E.isOpen(c) && (c.started || !E.missingInputs(st, c).length));
    const holder = runners.find(c => E.causes(st, plan, c).includes(p.id)) || runners[0];
    const node = c => {
      const s = W.cardStatus(st, plan, c);
      const finish = plan.when[c.id].finish;
      const kind = c.status === 'done' ? 'done' : c === holder && info.state === 'late' && E.causes(st, plan, c).includes(p.id) ? 'bad' : runners.includes(c) || c.status === 'check' ? 'now' : 'later';
      return `<li class="${kind}"><button data-do="open" data-id="${c.id}" title="${esc(c.title)}: ${esc(s.text)}" aria-label="${esc(W.Name(st, c.from))}, ${esc(c.title)}, ${esc(s.text)}">
        <span class="dot">${c.status === 'done' ? icon('check') : esc(st.people[c.from].name[0])}</span>
        <b>${esc(st.people[c.from].name)}</b><small class="${finish > c.due && E.isOpen(c) ? 'moved' : ''}">${esc(cal.short(finish))}</small></button></li>`;
    };
    return `<article class="track-box">
      <header><div><h3>${esc(p.name)}</h3><p>${info.done ? 'With the client' : holder ? `Now with ${esc(W.name(st, holder.from))}: ${esc(W.lower(holder.title))}` : 'Waiting to be checked'}</p></div>${kit.spareTag(info)}</header>
      <ol class="track">${cards.map(node).join('')}
        <li class="end ${info.done ? 'done' : info.state === 'late' ? 'bad' : ''}"><div><span class="dot">${icon('flag')}</span><b>Client</b><small>${esc(cal.short(p.clientDate))}</small></div></li>
      </ol></article>`;
  }

  S.views.today = () => {
    const { st, plan } = S.store;
    const head = W.headline(st, plan);
    const list = S.todos(st, plan);
    const news = S.ui.allNews ? st.news : st.news.slice(0, 4);
    const order = st.projects.slice().sort((a, b) => plan.projects[a.id].done - plan.projects[b.id].done || plan.projects[a.id].spare - plan.projects[b.id].spare || a.clientDate - b.clientDate);
    return `<section class="headline"><h1>${esc(head.title)}</h1><p>${esc(head.sub)}</p></section>
    <div class="today">
      <section aria-labelledby="h-list">
        <div class="section-head"><h2 id="h-list">Your list</h2><button class="link" data-do="paste">${icon('chat')}Paste an update from chat</button></div>
        ${list.length ? firstItem(list[0]) + (list.length > 1 ? `<ul class="todo">${list.slice(1).map(row).join('')}</ul>` : '')
          : `<div class="empty"><h3>Nothing needs you today.</h3><p>Press "Next day" at the top to see what tomorrow brings.</p></div>`}
        <div class="news"><h2>Latest</h2><ul>${news.map(n => `<li><time>${esc(cal.short(n.d))}</time><span>${esc(n.x)}</span></li>`).join('')}</ul>
          ${st.news.length > 4 ? `<button class="link" data-do="allNews">${S.ui.allNews ? 'Show less' : 'Show all ' + st.news.length}</button>` : ''}</div>
      </section>
      <section aria-labelledby="h-projects" data-tour="projects">
        <div class="section-head"><h2 id="h-projects">Projects</h2><span class="hint">Each circle hands work to the next one</span></div>
        <div class="tracks">${order.map(track).join('')}</div>
        <ul class="legend"><li class="k-done">Done</li><li class="k-now">Their turn</li><li class="k-bad">Holding things up</li><li class="k-later">Not started</li></ul>
      </section>
    </div>`;
  };

  S.on.why = () => { S.ui.why = !S.ui.why; S.render(); };
  S.on.allNews = () => { S.ui.allNews = !S.ui.allNews; S.render(); };
})(globalThis.SiRA = globalThis.SiRA || {});
