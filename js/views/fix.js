/* Fix this: see what the delay breaks, pick a fix, ask the people involved. Three steps. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, actions: A, kit } = S;
  const { esc, face, icon } = kit;

  const STEPS = ['What happens', 'Choose a fix', 'Ask the team'];

  /** The studio as it looks in this screen: today's facts, plus an optional "what if it is later". */
  function scene() {
    const f = S.ui.fix;
    const st = E.whatIf(S.store.st, f.card, f.extra);
    const plan = E.schedule(st);
    const options = E.fixesFor(st, plan, f.card);
    const best = E.bestFixes(st, plan, f.card).map(E.fixKey);
    if (!f.picks) f.picks = best.slice();
    const picked = options.filter(o => f.picks.includes(E.fixKey(o)));
    return { f, st, plan, options, best, picked, after: E.tryFixes(st, picked), card: E.cardOf(st, f.card) };
  }

  const result = (st, before, after) => `<ul class="result">${W.changes(st, before, after).map(x => `<li><b>${esc(x.name)}</b><span class="result-line">${kit.tag(kit.stateTone(x.from), W.spare(x.from))}${icon('arrow')}${kit.tag(kit.stateTone(x.to), W.spare(x.to))}</span></li>`).join('')}</ul>`;

  /** "Fri 18 → Tue 22, 2 days late", or just the day when nothing slips. */
  function landing(promised, finish, plus) {
    const by = finish - promised;
    return `<div class="hit-dates">${by > 0 ? `<s>${esc(cal.short(promised))}</s>` : ''}<strong>${esc(cal.short(finish))}</strong></div><em class="${by > 0 ? 'bad-text' : 'soft'}">${by > 0 ? (plus ? plus + W.days(by) : W.days(by) + ' late') : 'on time'}</em>`;
  }

  function stepHappens({ f, st, plan, card }) {
    const chain = [card, ...E.downstream(st, plan, card.id)];
    const expected = plan.when[card.id].finish;
    const moved = chain.filter(c => c === card || plan.when[c.id].finish > c.due);
    const projects = [...new Set(chain.map(c => c.project))];
    const what = [0, 1, 2, 3].map(n => `<button class="chip" data-do="extra" data-n="${n}" aria-pressed="${f.extra === n}">${n === 0 ? (card.mood !== 'ok' || card.due < st.today ? 'As it stands' : 'On time') : n + (n === 1 ? ' day later' : ' days later')}</button>`).join('');
    const tables = projects.map(id => {
      const p = E.projectOf(st, id), info = plan.projects[id];
      const rows = moved.filter(c => c.project === id);
      return `<section class="hit"><header><h3>${esc(p.name)}</h3>${kit.spareTag(info)}</header>
        <ol>${rows.map(c => {
          const finish = plan.when[c.id].finish;
          return `<li>${face(c.from)}<div><b>${esc(W.Name(st, c.from))}</b><span>${esc(c.title)}</span></div>${landing(c.due, finish, '+')}</li>`;
        }).join('')}
        <li class="hit-client">${face('client')}<div><b>Client</b><span>Gets the ${esc(p.deliverable)}</span></div>${landing(p.clientDate, p.inPhases ? p.clientDate : info.finish, '')}</li></ol></section>`;
    }).join('');
    const late = projects.some(id => plan.projects[id].spare < 0);
    const lead = expected > card.due
      ? `${W.Name(st, card.from)} promised the ${W.lower(card.title)} for ${cal.short(card.due)}. It will land on ${cal.short(expected)}, and this is what moves with it.`
      : late ? `The ${W.lower(card.title)} lands on ${cal.short(expected)}, as agreed, but the work behind it is still late.`
        : `The ${W.lower(card.title)} lands on ${cal.short(expected)}, as promised. Try a later day to see what would move.`;
    return `<p class="lead">${esc(lead)}</p>
      <div class="extra"><span>What if it comes even later?</span><div class="chips">${what}</div></div>
      <div class="hits" data-tour="damage">${tables}</div>
      <div class="step-actions">${late ? `<button class="btn primary" data-do="step" data-n="2">Show me how to fix it</button>` : `<p class="soft">No client date breaks, so there is nothing to fix.</p><button class="btn" data-do="leaveFix">Back to Today</button>`}</div>`;
  }

  function stepChoose(x) {
    const { f, st, plan, options, best, picked, after } = x;
    const option = o => {
      const key = E.fixKey(o), on = f.picks.includes(key);
      return `<label class="option${on ? ' on' : ''}"><input type="checkbox" data-change="pick" value="${esc(key)}"${on ? ' checked' : ''}><span><b>${esc(W.fixTitle(st, o))}</b><small>${esc(W.fixWhy(st, o))}</small></span></label>`;
    };
    const top = options.filter(o => best.includes(E.fixKey(o)));
    const others = options.filter(o => !best.includes(E.fixKey(o)));
    const open = f.all || others.some(o => f.picks.includes(E.fixKey(o)));
    const stillLate = st.projects.filter(p => after.projects[p.id].spare < 0);
    const verdict = !picked.length ? 'Nothing chosen yet.' : stillLate.length ? `${W.list(stillLate.map(p => p.name))} would still be late.` : 'Every client gets their work on time.';
    return `<p class="lead">${top.length ? 'SiRA tried every combination. This is the smallest change that loses the fewest days.' : 'There is no small fix left. Pick what you can live with.'}</p>
      <div class="choose"><div>
        ${top.length ? `<h3 class="group-title">Recommended</h3><div class="options" data-tour="recommended">${top.map(option).join('')}</div>` : ''}
        ${others.length ? `<button class="link" data-do="otherFixes" aria-expanded="${open}">${icon('down')}${open ? 'Other ways' : `Show ${others.length} other ways`}</button>${open ? `<div class="options">${others.map(option).join('')}</div>` : ''}` : ''}
      </div>
      <aside class="outcome" data-tour="outcome"><h3 class="group-title">What you get</h3>${result(st, plan, after)}<p class="verdict ${!picked.length || stillLate.length ? '' : 'good'}">${esc(verdict)}</p>
        <button class="btn primary wide" data-do="ask"${picked.length ? '' : ' disabled'}>Ask the team</button><p class="soft small-note">Nothing changes until they say yes.</p></aside></div>
      <div class="step-actions"><button class="btn" data-do="step" data-n="1">Back</button></div>`;
  }

  function stepAsk() {
    const { st } = S.store;
    const g = st.plans.find(p => p.id === S.ui.fix.group);
    if (!g) return '<p class="lead">This plan was undone.</p><div class="step-actions"><button class="btn" data-do="leaveFix">Back to Today</button></div>';
    const asks = A.asksOf(st, g.id);
    if (g.closed) return finished(st, g, asks);
    const people = [...new Set(asks.flatMap(a => Object.keys(a.who)))];
    const waiting = people.filter(w => asks.some(a => a.who[w] === 'wait'));
    const team = waiting.filter(w => w !== 'client');
    return `<p class="lead">Each person gets one message with their part of the plan. Dates change as soon as everyone has said yes.</p>
      <ul class="asks" data-tour="asks">${people.map(w => {
        const mine = asks.filter(a => w in a.who);
        const state = mine.some(a => a.who[w] === 'wait') ? 'wait' : mine.some(a => a.who[w] === 'no') ? 'no' : 'yes';
        return `<li>${face(w)}<div class="ask-body"><b>${esc(W.Name(st, w))}</b><ul>${mine.map(a => `<li>${esc(W.fixTitle(st, a.fix))}</li>`).join('')}</ul></div>
          <div class="ask-actions">${state === 'wait'
            ? `<button class="link" data-do="planMessage" data-id="${g.id}" data-who="${w}">See message</button><button class="btn small" data-do="answerAll" data-id="${g.id}" data-who="${w}" data-yes="0">Said no</button><button class="btn small" data-do="answerAll" data-id="${g.id}" data-who="${w}" data-yes="1">Said yes</button>`
            : kit.tag(state === 'yes' ? 'ok' : 'bad', state === 'yes' ? 'Yes' : 'No')}</div></li>`;
      }).join('')}</ul>
      <div class="step-actions"><button class="btn primary" data-do="everyone" data-id="${g.id}">Demo: everyone says yes</button>${team.length ? `<button class="link" data-do="seeAs" data-id="${team[0]}">See what ${esc(W.name(st, team[0]))} sees</button>` : ''}</div>`;
  }

  function finished(st, g, asks) {
    const refused = asks.filter(a => A.askState(a) === 'no');
    const lines = st.projects.filter(p => g.before[p.id] !== g.after[p.id]).map(p => {
      const a = { spare: g.before[p.id], state: g.before[p.id] < 0 ? 'late' : g.before[p.id] <= 2 ? 'tight' : 'ok' };
      const b = { spare: g.after[p.id], state: g.after[p.id] < 0 ? 'late' : g.after[p.id] <= 2 ? 'tight' : 'ok' };
      return `<li><b>${esc(p.name)}</b><span class="result-line">${kit.tag(kit.stateTone(a), W.spare(a))}${icon('arrow')}${kit.tag(kit.stateTone(b), W.spare(b))}</span></li>`;
    }).join('');
    const dates = g.chain.map(id => E.cardOf(st, id)).filter(c => E.isOpen(c) && c.due !== c.firstDue);
    const stillLate = st.projects.some(p => S.store.plan.projects[p.id].spare < 0);
    const nextFix = S.todos(st, S.store.plan).find(t => t.kind === 'fix');
    return `<div class="finish" data-tour="finish">
      <h2>${refused.length ? 'Part of the plan was refused.' : 'Agreed. Everyone works with the same dates again.'}</h2>
      ${refused.length ? `<p class="lead">Off the table: ${esc(W.list(refused.map(a => W.lower(W.fixTitle(st, a.fix)))))}.</p>` : ''}
      ${lines ? `<ul class="result">${lines}</ul>` : ''}
      ${dates.length ? `<h3 class="group-title">New promised dates</h3><ul class="new-dates">${dates.map(c => `<li><span>${esc(W.Name(st, c.from))}: ${esc(W.lower(c.title))}</span><span><s>${esc(cal.short(c.firstDue))}</s> <b>${esc(cal.short(c.due))}</b></span></li>`).join('')}</ul>` : ''}
      <div class="step-actions">${stillLate && refused.length ? `<button class="btn primary" data-do="fix" data-id="${nextFix ? nextFix.card : g.card}">Find another fix</button>` : ''}<button class="btn ${stillLate && refused.length ? '' : 'primary'}" data-do="leaveFix">Back to Today</button><button class="btn" data-do="go" data-view="board">See it on the board</button></div></div>`;
  }

  S.views.fix = () => {
    const f = S.ui.fix;
    const card = E.cardOf(S.store.st, f.card);
    const body = f.step === 3 ? stepAsk() : f.step === 2 ? stepChoose(scene()) : stepHappens(scene());
    return `<section class="fix">
      <button class="link back" data-do="leaveFix">${icon('back')}Today</button>
      <h1>${esc(card.title)} <span>${esc(W.project(S.store.st, card.project))}</span></h1>
      <ol class="steps">${STEPS.map((s, i) => `<li class="${f.step === i + 1 ? 'on' : f.step > i + 1 ? 'past' : ''}"${f.step === i + 1 ? ' aria-current="step"' : ''}><span>${i + 1}</span>${s}</li>`).join('')}</ol>
      ${body}</section>`;
  };

  S.on.fix = d => { Object.assign(S.ui, { view: 'fix', card: null, modal: null, fix: { card: d.id, step: 1, extra: 0, picks: null, all: false, group: null } }); S.render(true); };
  S.on.leaveFix = () => { Object.assign(S.ui, { view: 'today', fix: null }); S.render(true); };
  S.on.step = d => { S.ui.fix.step = +d.n; S.render(true); };
  S.on.extra = d => { S.ui.fix.extra = +d.n; S.ui.fix.picks = null; S.render(); };
  S.on.otherFixes = () => { S.ui.fix.all = !S.ui.fix.all; S.render(); };
  S.on.answers = d => {
    const g = S.store.st.plans.find(p => p.id === d.id);
    Object.assign(S.ui, { view: 'fix', card: null, modal: null, fix: { card: g.card, step: 3, extra: 0, picks: [], all: false, group: g.id } });
    S.render(true);
  };
  S.change.pick = el => {
    const f = S.ui.fix;
    f.picks = el.checked ? f.picks.concat(el.value) : f.picks.filter(k => k !== el.value);
    S.render();
  };
  S.on.ask = () => {
    const x = scene();
    const r = S.store.act(st => {
      if (x.f.extra) A.flag(st, x.f.card, x.plan.when[x.f.card].finish);
      return A.askFor(st, x.f.card, x.picked);
    });
    Object.assign(S.ui.fix, { step: 3, group: r.group });
    S.render(true);
    kit.toast(r.say, { undo: true });
  };
  S.on.everyone = d => { S.store.act(st => A.everyoneYes(st, d.id)); kit.toast(''); S.render(true); };
  S.on.answerAll = d => {
    const r = S.store.act(st => {
      let last;
      for (const a of A.asksOf(st, d.id)) if (a.who[d.who] === 'wait') last = A.answer(st, a.id, d.who, d.yes === '1');
      return last;
    });
    S.render();
    kit.toast(r.say, { undo: true });
  };
})(globalThis.SiRA = globalThis.SiRA || {});
