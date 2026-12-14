/* Small windows that ask one question: welcome, message, new date, what is wrong, next action. */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W, actions: A, messages: M, kit } = S;
  const { esc } = kit;

  const frame = (title, body, wide) => `<div class="modal-back" data-do="closeModal"></div><div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">${esc(title)}</h2>${body}</div>`;
  const cancel = '<button type="button" class="btn" data-do="closeModal">Cancel</button>';
  const D = S.dialogs;

  D.welcome = () => frame('Work gets stuck between people. SiRA shows you where.', `
    <p class="soft name-means">SiRA is short for Smart Interdependency &amp; Risk Analysis.</p>
    <p class="lead">You are Ayu, project manager at a small design studio. It is Monday morning, four projects are running, and one late logo is about to hit two clients.</p>
    <ol class="how"><li><b>See</b> who is holding things up</li><li><b>Fix</b> it with the smallest change</li><li><b>Check</b> that the work really arrived</li></ol>
    <div class="modal-actions"><button class="btn" data-do="lookAround">Look around myself</button><button class="btn primary" data-do="startTour" data-autofocus>Show me how (2 minutes)</button></div>`, true);

  D.words = () => frame('What the words mean', `
    <dl class="glossary">
      <div><dt>SiRA</dt><dd>Smart Interdependency &amp; Risk Analysis. It follows who depends on whom, and warns you early when a date is at risk.</dd></div>
      <div><dt>Hand over</dt><dd>Giving finished work to the person who needs it next.</dd></div>
      <div><dt>${kit.tag('ok', '3 days to spare')}</dt><dd>The client gets it on time, with 3 working days left over.</dd></div>
      <div><dt>${kit.tag('warn', '1 day to spare')}</dt><dd>Still on time, but two days or less are left. Keep an eye on it.</dd></div>
      <div><dt>${kit.tag('bad', '2 days late')}</dt><dd>At this pace the client gets it 2 working days late.</dd></div>
      <div><dt>Needs help</dt><dd>Late, stuck, or past the promised day.</dd></div>
      <div><dt>Done</dt><dd>Only when the person who received it says it works.</dd></div>
      <div><dt>The score</dt><dd>Who is affected × how soon × warning signs. Teammates count 1 and a client at risk counts 3. Highest first.</dd></div>
    </dl><div class="modal-actions"><button class="btn primary" data-do="closeModal" data-autofocus>Got it</button></div>`, true);

  D.reset = () => frame('Start over?', `<p>Everything goes back to Monday 14 December. What you changed will be gone.</p><div class="modal-actions">${cancel}<button class="btn primary" data-do="reset" data-autofocus>Start over</button></div>`);

  D.message = m => {
    const { st, plan } = S.store;
    const text = m.group ? M.planMessage(st, m.group, m.who) : M.checkIn(st, plan, m.card);
    const who = m.group ? m.who : E.cardOf(st, m.card).from;
    return frame(`Message to ${W.name(st, who)}`, `<textarea rows="${m.group ? 7 : 6}" id="msg" aria-label="Message" data-autofocus>${esc(text)}</textarea>
      <p class="soft small-note">SiRA writes it, you send it from your own chat.</p>
      <div class="modal-actions"><button class="btn" data-do="copy">Copy</button>${m.group ? '<button class="btn primary" data-do="closeModal">Close</button>' : `<button class="btn primary" data-do="sent" data-id="${who}">Mark as sent</button>`}</div>`);
  };

  D.newDate = m => {
    const { st, plan } = S.store;
    const c = E.cardOf(st, m.card);
    const date = m.date ?? Math.max(c.newDate ?? plan.when[c.id].finish, st.today);
    const before = E.schedule(st);
    const after = E.tryFixes(st, [{ type: 'newDate', card: c.id, date }]);
    const broken = st.projects.filter(p => after.projects[p.id].spare < 0 && after.projects[p.id].spare < before.projects[p.id].spare);
    const people = [c.from, c.to].filter(x => x !== 'ayu');
    return frame(`New date for the ${W.lower(c.title)}`, `<form data-submit="newDate" data-id="${c.id}">
      <label class="field"><span>${esc(W.Name(st, c.from))} hands it over on</span><select name="date" data-change="newDatePick" data-autofocus>${kit.dayOptions(st.today, st.today + 12, date)}</select></label>
      <p class="effect ${broken.length ? 'bad' : 'ok'}">${broken.length ? esc(W.list(broken.map(p => `${p.name} would be ${W.spare(after.projects[p.id])}`))) + '.' : 'No client date is affected.'}</p>
      ${!broken.length && E.causes(st, plan, c).length ? `<p class="soft small-note">A new date alone does not solve that. "Fix this" shows ways to win days back.</p>` : ''}
      <p class="soft small-note">${esc(W.list(people.map(x => W.Name(st, x))))} ${people.length > 1 ? 'both have' : 'has'} to say yes.</p>
      <div class="modal-actions">${cancel}<button class="btn primary">Ask ${esc(W.list(people.map(x => W.name(st, x))))}</button></div></form>`);
  };

  D.flag = m => {
    const { st, plan } = S.store;
    const c = E.cardOf(st, m.card);
    const from = Math.max(st.today, c.due) + 1;
    return frame(`What is wrong with the ${W.lower(c.title)}?`, `<form data-submit="flag" data-id="${c.id}">
      <label class="radio"><input type="radio" name="kind" value="late" checked><span><b>It will be late</b><small>New day: <select name="date" aria-label="New day">${kit.dayOptions(st.today + 1, st.today + 13, Math.max(from, plan.when[c.id].finish))}</select></small></span></label>
      <label class="radio"><input type="radio" name="kind" value="stuck"><span><b>It is stuck</b><small>No date yet, someone has to help</small></span></label>
      <label class="field"><span>Reason, if you know it</span><input name="reason" maxlength="120" placeholder="Waiting for the client's photos"></label>
      <div class="modal-actions">${cancel}<button class="btn primary">Save</button></div></form>`);
  };

  D.reject = m => {
    const { st } = S.store;
    const c = E.cardOf(st, m.card);
    return frame('What is not right yet?', `<form data-submit="reject" data-id="${c.id}">
      <label class="field"><span>${esc(W.Name(st, c.from))} will see this</span><input name="reason" maxlength="120" required placeholder="The barcode panel is missing" data-autofocus></label>
      <div class="modal-actions">${cancel}<button class="btn primary">Send it back</button></div></form>`);
  };

  D.task = m => {
    const { st } = S.store;
    const c = E.cardOf(st, m.card);
    const people = Object.values(st.people).map(p => `<option value="${p.id}"${p.id === c.from ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
    return frame('Give someone a next action', `<form data-submit="task" data-id="${c.id}">
      <label class="field"><span>What needs to happen</span><input name="text" maxlength="120" required placeholder="Call the printer about the paper" data-autofocus></label>
      <div class="two"><label class="field"><span>Who</span><select name="who">${people}</select></label><label class="field"><span>By</span><select name="due">${kit.dayOptions(st.today, st.today + 8, st.today + 1)}</select></label></div>
      <div class="modal-actions">${cancel}<button class="btn primary">Give it</button></div></form>`);
  };

  const STATES = { ok: 'On track', sent: 'Handed over', late: 'Will be late', stuck: 'Stuck' };

  D.paste = m => {
    const { st } = S.store;
    const people = Object.values(st.people).filter(p => !p.pm).map(p => `<option value="${p.id}"${p.id === m.who ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
    const r = m.read;
    let out = '';
    if (r && r.err) out = `<p class="effect bad">${esc(r.err)}</p>`;
    else if (r) {
      const c = E.cardOf(st, r.card);
      out = `<div class="read"><h3>SiRA understood</h3><dl><div><dt>Who</dt><dd>${esc(W.Name(st, r.person))}</dd></div><div><dt>What</dt><dd>${esc(c.title)}</dd></div><div><dt>Status</dt><dd>${STATES[r.state]}${r.date != null && r.state !== 'sent' && r.state !== 'stuck' ? ', ' + esc(cal.short(r.date)) : ''}</dd></div></dl></div>`;
    }
    return frame('Paste an update from chat', `<form data-submit="read">
      <label class="field"><span>Message</span><textarea name="text" rows="3" data-autofocus placeholder="All good, sending it on Wednesday">${esc(m.text || '')}</textarea></label>
      <div class="try"><span class="soft">Try one:</span>${M.EXAMPLES.map((x, i) => `<button type="button" class="chip" data-do="example" data-n="${i}">${esc(W.Name(st, x.who))}</button>`).join('')}</div>
      <label class="field"><span>From</span><select name="who"><option value="">Find the name in the message</option>${people}</select></label>${out}
      <div class="modal-actions">${cancel}${r && !r.err ? '<button class="btn">Read again</button><button type="button" class="btn primary" data-do="useRead">Use this update</button>' : '<button class="btn primary">Read it</button>'}</div>
      <p class="soft small-note">This demo looks for simple words such as "stuck" or "Friday". It is not AI.</p></form>`);
  };

  /* ---------- Opening and closing ---------- */

  let returnTo = null;
  S.openDialog = (name, data = {}) => {
    if (!S.ui.modal) returnTo = document.activeElement;
    S.ui.modal = { name, ...data };
    S.ui.menu = false;
    S.render();
    const el = document.querySelector('#modal [data-autofocus]') || document.querySelector('#modal .modal button, #modal .modal input, #modal .modal select');
    if (el) el.focus({ preventScroll: true });
  };
  S.closeDialog = () => {
    S.storage.set('sira-seen', true);
    S.ui.modal = null;
    S.render();
    if (returnTo && returnTo.isConnected) returnTo.focus({ preventScroll: true });
  };
  /** Runs an action from a dialog, closes it and shows the answer. */
  S.run = (fn, undo = true) => {
    const r = S.store.act(fn);
    if (r.ok && S.ui.modal) S.ui.modal = null;
    S.render();
    if (r.say) kit.toast(r.say, { undo: undo && r.ok && r.changed, tone: r.ok ? '' : 'warn' });
    return r;
  };

  Object.assign(S.on, {
    closeModal: () => S.closeDialog(),
    words: () => S.openDialog('words'),
    resetAsk: () => S.openDialog('reset'),
    write: d => S.openDialog('message', { card: d.id }),
    planMessage: d => S.openDialog('message', { group: d.id, who: d.who }),
    newDate: d => S.openDialog('newDate', { card: d.id }),
    flagAsk: d => S.openDialog('flag', { card: d.id }),
    notYet: d => S.openDialog('reject', { card: d.id }),
    giveTask: d => S.openDialog('task', { card: d.id }),
    paste: () => S.openDialog('paste'),
    example: d => { const x = M.EXAMPLES[+d.n]; S.openDialog('paste', { text: x.text, who: x.who, read: M.read(S.store.st, x.text, x.who) }); },
    useRead: () => {
      const r = S.ui.modal.read;
      S.run(st => r.state === 'sent' ? A.deliver(st, r.card) : r.state === 'stuck' ? A.flag(st, r.card, null) : r.state === 'late' ? A.flag(st, r.card, r.date) : A.backOnTrack(st, r.card));
    },
    copy: async () => {
      const box = document.getElementById('msg');
      try { await navigator.clipboard.writeText(box.value); } catch { box.select(); document.execCommand('copy'); }
      kit.toast('Copied.');
    },
    sent: d => S.run(st => A.message(st, d.id)),
  });

  S.change.newDatePick = el => { S.ui.modal.date = +el.value; S.render(); };

  Object.assign(S.submit, {
    newDate: (f, d) => {
      const date = +f.get('date');
      const r = S.run(st => { const c = E.cardOf(st, d.id); return A.askFor(st, d.id, [{ type: 'newDate', card: d.id, date, people: [c.from, c.to] }]); });
      S.on.answers({ id: r.group });
    },
    flag: (f, d) => S.run(st => A.flag(st, d.id, f.get('kind') === 'late' ? +f.get('date') : null, f.get('reason').trim())),
    reject: (f, d) => S.run(st => A.reject(st, d.id, f.get('reason').trim())),
    task: (f, d) => S.run(st => A.addTask(st, { who: f.get('who'), text: f.get('text'), due: +f.get('due'), card: d.id })),
    read: f => S.openDialog('paste', { text: f.get('text'), who: f.get('who'), read: M.read(S.store.st, f.get('text'), f.get('who')) }),
  });
})(globalThis.SiRA = globalThis.SiRA || {});
