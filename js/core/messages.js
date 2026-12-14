/*
 * Ready-to-send messages, plus a small reader that turns a chat reply
 * ("All good, sending it Wednesday") into an update.
 * The reader uses simple word rules, not a language model.
 */
(function (S) {
  'use strict';
  const { cal, engine: E, words: W } = S;

  /** A check-in about one card. */
  function checkIn(st, plan, id) {
    const c = E.cardOf(st, id);
    const p = E.projectOf(st, c.project);
    const late = c.due < st.today;
    const next = st.cards.find(d => E.isOpen(d) && d.needs.includes(c.id) && d.from === c.to);
    const others = E.priority(st, plan, c).waiting.filter(x => x !== c.to && x !== 'ayu').map(x => st.people[x].name);
    return `Hi ${st.people[c.from].name}, quick check on "${c.title}" for ${p.name} (promised ${cal.short(c.due)}). `
      + `${W.Name(st, c.to)} ${late ? 'is already' : 'will be'} waiting${next ? ' to start "' + next.title + '"' : ''}`
      + (others.length ? `, with ${W.list(others)} after that` : '') + '. '
      + 'Where does it stand, and when is the earliest you can send it?'
      + (c.split && !c.inParts ? ` If the ${c.split.part} is final, you could send that first.` : '') + ' Thanks!';
  }

  /** One message per person covering everything the plan asks of them. */
  function planMessage(st, groupId, who) {
    const asks = S.actions.asksOf(st, groupId).filter(a => who in a.who);
    const g = st.plans.find(x => x.id === groupId);
    const projects = W.list([...new Set([E.cardOf(st, g.card).project, ...asks.map(a => a.fix.project || E.cardOf(st, a.fix.card).project)])].map(p => W.project(st, p)));
    const points = asks.map(a => '- ' + W.fixTitle(st, a.fix)).join('\n');
    return who === 'client'
      ? `Hi, a quick update on ${projects}. To keep the quality right, we would like to:\n${points}\nIs that okay with you?`
      : `Hi ${st.people[who].name}, to keep ${projects} on time, here is the plan:\n${points}\nIs that okay with you? If not, tell me today.`;
  }

  const TITLES = ['logo', 'layout', 'guideline', 'icon', 'page', 'booking', 'build', 'template', 'text', 'illustration', 'print', 'design'];
  const SENT = [' sent ', ' delivered ', ' uploaded ', ' done ', ' finished '];
  const STUCK = [' blocked ', ' stuck ', ' waiting for ', ' cant ', ' cannot '];
  const LATE = [' still ', ' revision', ' delay', ' late', ' maybe ', ' need more ', ' needs more ', ' probably ', ' not before ', ' push ', ' slipping '];
  const WEEK = [[' monday ', ' mon '], [' tuesday ', ' tue '], [' wednesday ', ' wed '], [' thursday ', ' thu '], [' friday ', ' fri ']];

  /** Chat text to { person, card, state, date } or { err }. */
  function read(st, text, sender) {
    if (!text.trim()) return { err: 'Paste a message first.' };
    const s = ' ' + text.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/ +/g, ' ') + ' ';
    const has = words => words.some(w => s.includes(w));
    const named = Object.values(st.people).filter(p => {
      const n = p.name.toLowerCase();
      return !p.pm && s.includes(' ' + n + ' ') && !s.includes(' to ' + n + ' ') && !s.includes(' for ' + n + ' ') && !s.includes(' from ' + n + ' ');
    });
    const person = sender || (named[0] && named[0].id);
    if (!person) return { err: 'SiRA can\'t tell who sent this. Pick the sender.' };
    const mine = st.cards.filter(c => E.isOpen(c) && c.from === person).sort((a, b) => (b.started - a.started) || (a.due - b.due));
    if (!mine.length) return { err: st.people[person].name + ' has nothing open right now.' };
    const word = TITLES.find(w => s.includes(w) && mine.some(c => c.title.toLowerCase().includes(w)));
    const card = word ? mine.find(c => c.title.toLowerCase().includes(word)) : mine[0];

    let date = null;
    if (has([' tomorrow '])) date = st.today + 1;
    else if (has([' today ', ' tonight '])) date = st.today;
    else WEEK.forEach((names, i) => {
      if (date != null || !has(names)) return;
      // "Not before Monday" said on a Monday means next Monday
      for (let d = st.today + (has(LATE) ? 1 : 0); d < st.today + 10; d++) if (cal.weekdayOf(d) === i + 1) { date = d; break; }
    });

    let state = 'ok';
    if (has(SENT)) state = 'sent';
    else if (has(STUCK)) state = 'stuck';
    else if (has(LATE) || (date != null && date > card.due)) state = 'late';
    if (state === 'late' && date == null) date = Math.max(card.due, st.today) + 1;
    if (state === 'late' && date <= card.due) state = 'ok';
    return { person, card: card.id, state, date };
  }

  const EXAMPLES = [
    { who: 'bima', text: 'All good with the templates, sending them to Yoga on Wednesday afternoon' },
    { who: 'fajar', text: 'Payment still has errors, booking won\'t be ready before Monday' },
    { who: 'raka', text: 'Stuck on the launch page, waiting for hosting access' },
  ];

  S.messages = { checkIn, planMessage, read, EXAMPLES };
})(globalThis.SiRA = globalThis.SiRA || {});
