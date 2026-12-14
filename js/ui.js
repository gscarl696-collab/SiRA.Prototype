/* Small pieces of HTML shared by every screen, plus the top bar and toasts. */
(function (S) {
  'use strict';
  const { cal, words: W } = S;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const ICONS = {
    check: '<path d="M4 10.5 8.2 14.5 16 6"/>',
    close: '<path d="M5 5 15 15M15 5 5 15"/>',
    arrow: '<path d="M4 10h12M11 5l5 5-5 5"/>',
    back: '<path d="M16 10H4M9 5l-5 5 5 5"/>',
    flag: '<path d="M5 17V4M5 4.5h9l-2 3 2 3H5"/>',
    help: '<path d="M7.5 7.6a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.8M10 14.6v.1"/>',
    down: '<path d="m5 8 5 5 5-5"/>',
    chat: '<path d="M4 5h12v8H9l-3.5 3v-3H4z"/>',
  };
  const icon = name => `<svg class="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

  /** A round initial. Every name in the studio starts with a different letter. */
  function face(id, extra = '') {
    if (id === 'client') return `<span class="face client ${extra}" aria-hidden="true">${icon('flag')}</span>`;
    return `<span class="face ${extra}" aria-hidden="true">${esc(S.store.st.people[id].name[0])}</span>`;
  }

  const tag = (tone, text) => `<span class="tag ${tone}">${esc(text)}</span>`;
  const stateTone = p => p.state === 'late' ? 'bad' : p.state === 'tight' ? 'warn' : 'ok';
  const spareTag = p => tag(p.done && p.spare >= 0 ? 'ok' : stateTone(p), W.spare(p));

  /** <option> list of working days. */
  function dayOptions(from, to, selected) {
    let out = '';
    for (let d = from; d <= to; d++) out += `<option value="${d}"${d === selected ? ' selected' : ''}>${cal.long(d)}</option>`;
    return out;
  }

  /* ---------- Top bar ---------- */

  const TABS = [['today', 'Today'], ['board', 'Board'], ['timeline', 'Timeline'], ['team', 'Team']];
  const MY_TABS = [['mine', 'My work'], ['board', 'Board']];

  function topBar() {
    const { st } = S.store, ui = S.ui;
    const pm = st.seeAs === 'ayu';
    const current = ui.view === 'fix' ? 'today' : ui.view;
    const tabs = (pm ? TABS : MY_TABS).map(([id, label]) => `<button class="tab" data-do="go" data-view="${id}"${current === id ? ' aria-current="page"' : ''}>${label}</button>`).join('');
    const people = Object.values(st.people).map(p => `<option value="${p.id}"${p.id === st.seeAs ? ' selected' : ''}>${esc(p.name)}, ${esc(p.role)}</option>`).join('');
    return `<div class="bar">
      <button class="brand" data-do="home" aria-label="SiRA, go to the first screen"><img src="assets/icon.svg" alt="" width="26" height="26"><span>SiRA</span></button>
      <nav class="tabs" aria-label="Screens">${tabs}</nav>
      <div class="bar-right">
        <label class="see-as"><span>See as</span><select data-change="seeAs" aria-label="See SiRA as another person">${people}</select></label>
        <div class="day"><span>${esc(cal.short(st.today))} Dec</span><button class="btn small" data-do="nextDay" title="Move the demo one working day forward">Next day</button></div>
        <div class="menu-wrap">
          <button class="btn small icon-btn" data-do="menu" aria-expanded="${ui.menu}" aria-label="Help">${icon('help')}<span>Help</span></button>
          ${ui.menu ? `<div class="menu" role="menu">
            <button role="menuitem" data-do="startTour">Start the tutorial<small>2 minutes, you click along</small></button>
            <button role="menuitem" data-do="words">What do the words mean?<small>Late, tight, on time, and the score</small></button>
            <button role="menuitem" data-do="simulate" aria-pressed="${st.simulate}">Demo team is ${st.simulate ? 'on' : 'off'}<small>${st.simulate ? 'Teammates reply and work by themselves' : 'Nothing happens unless you do it'}</small></button>
            <button role="menuitem" data-do="resetAsk">Start over<small>Back to Monday 14 December</small></button>
          </div>` : ''}
        </div>
      </div>
    </div>
    ${pm ? '' : `<div class="as-banner">You are seeing SiRA the way <b>${esc(st.people[st.seeAs].name)}</b> sees it. <button class="link" data-do="backToAyu">Back to Ayu, the project manager</button></div>`}`;
  }

  /* ---------- Toast ---------- */

  let timer = 0;
  function toast(text, { undo = false, tone = '' } = {}) {
    const el = document.getElementById('toast');
    clearTimeout(timer);
    if (!text) { el.innerHTML = ''; return; }
    if (S.tour && S.tour.active()) undo = false;
    el.innerHTML = `<div class="toast ${tone}"><span>${esc(text)}</span>${undo ? '<button class="link" data-do="undo">Undo</button>' : ''}<button class="toast-x" data-do="closeToast" aria-label="Close">${icon('close')}</button></div>`;
    timer = setTimeout(() => { el.innerHTML = ''; }, undo ? 9000 : 6500);
  }

  S.kit = { esc, icon, face, tag, stateTone, spareTag, dayOptions, topBar, toast };
  S.views = {};     // screen name -> function returning HTML
  S.on = {};        // data-do name -> click handler
  S.change = {};    // data-change name -> change handler
  S.submit = {};    // data-submit name -> form handler
  S.dialogs = {};   // dialog name -> function returning HTML
})(globalThis.SiRA = globalThis.SiRA || {});
