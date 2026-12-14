/* Plays whole situations through the same actions the screens use. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

for (const file of ['calendar', 'sample-data', 'engine', 'words', 'actions', 'todo', 'messages']) require('../js/core/' + file + '.js');
const { cal, seed, engine: E, actions: A, words: W, todos, messages: M } = globalThis.SiRA;

const spare = st => Object.fromEntries(Object.entries(E.schedule(st).projects).map(([id, p]) => [id, p.spare]));
const runUntilDone = st => { for (let i = 0; i < 20 && st.cards.some(E.isOpen); i++) A.nextDay(st); return st; };
const list = st => todos(st, E.schedule(st)).map(t => t.kind + ':' + (t.card || t.task));

test('the first day starts with one clear thing to fix', () => {
  const st = seed();
  assert.deepEqual(list(st), ['fix:K1', 'message:P1', 'date:H3']);
  const head = W.headline(st, E.schedule(st));
  assert.equal(head.title, '2 projects will be late unless you act.');
  assert.match(head.sub, /final logo set from Dina/);
});

test('doing nothing delivers two projects two days late', () => {
  const st = runUntilDone(seed());
  assert.deepEqual(spare(st), { kopi: -2, hotel: -2, keripik: 2, batik: 3 });
});

test('the agreed plan delivers every project on time', () => {
  const st = seed();
  const picks = E.bestFixes(st, E.schedule(st), 'K1');
  const { group } = A.askFor(st, 'K1', picks);
  assert.deepEqual(spare(st).kopi, -2, 'asking alone changes nothing');
  A.everyoneYes(st, group);
  assert.deepEqual(spare(st), { kopi: 1, hotel: 0, keripik: 2, batik: 3 });
  assert.equal(cal.short(E.cardOf(st, 'K1').due), 'Wed 16');
  assert.equal(E.cardOf(st, 'K1').mood, 'ok');
  assert.ok(!list(st).some(x => x.startsWith('fix')), 'nothing left to fix');
  runUntilDone(st);
  assert.deepEqual(spare(st), { kopi: 1, hotel: 0, keripik: 2, batik: 3 });
});

test('a "no" cancels only that part, and the problem comes back on the list', () => {
  const st = seed();
  const { group } = A.askFor(st, 'K1', E.bestFixes(st, E.schedule(st), 'K1'));
  const standIn = A.asksOf(st, group).find(a => a.fix.type === 'standIn');
  A.answer(st, standIn.id, 'nadia', false);
  A.everyoneYes(st, group);
  assert.equal(spare(st).kopi, 1);
  assert.equal(spare(st).hotel, -2);
  assert.equal(list(st)[0], 'fix:H1');
  assert.equal(cal.short(E.cardOf(st, 'H5').due), 'Wed 23', 'the hotel keeps its promise until that part is solved');
  const second = E.bestFixes(st, E.schedule(st), 'H1');
  assert.ok(second.length, 'there is another way out');
  assert.ok(!second.some(f => E.fixKey(f) === 'standIn:H2:'), 'a refused fix is not suggested again');
  const again = A.askFor(st, 'H1', [E.fixesFor(st, E.schedule(st), 'H1').find(f => f.type === 'handOn')]);
  A.everyoneYes(st, again.group);
  assert.equal(spare(st).hotel, 0);
});

test('nobody is blamed for work that reached them late', () => {
  const st = seed();
  for (let i = 0; i < 3; i++) A.nextDay(st);
  const titles = todos(st, E.schedule(st)).map(t => t.title).join('; ');
  assert.match(titles, /The brand guideline layout will not be ready in time/);
  assert.doesNotMatch(titles, /Putri is late/);
});

test('board rules: no skipping ahead', () => {
  const st = seed();
  assert.match(A.moveTo(st, 'K2', 'doing').say, /still needs "Final logo set" from Dina/);
  assert.match(A.moveTo(st, 'P1', 'done').say, /Yoga then says if it works/);
  assert.equal(A.moveTo(st, 'P1', 'check').ok, true);
  assert.equal(E.columnOf(st, E.cardOf(st, 'P1')), 'check');
  assert.match(A.moveTo(st, 'P1', 'done').say, /Sari and Yoga can start now/);
  assert.equal(A.moveTo(st, 'P1', 'next').ok, false);
});

test('rejected work goes back with a new date', () => {
  const st = seed();
  A.deliver(st, 'P1');
  A.reject(st, 'P1', 'Wrong size');
  const c = E.cardOf(st, 'P1');
  assert.equal(E.columnOf(st, c), 'help');
  assert.equal(cal.short(c.newDate), 'Tue 15');
});

test('starting a second job pauses the first', () => {
  const st = seed();
  A.start(st, 'H1');
  assert.equal(E.cardOf(st, 'K1').started, false);
  assert.equal(E.cardOf(st, 'H1').started, true);
});

test('a message to a silent teammate clears the warning', () => {
  const st = seed();
  assert.match(A.message(st, 'bima').say, /Wed 16 as promised/);
  assert.ok(!list(st).includes('message:P1'));
});

test('chat replies are understood', () => {
  const st = seed();
  const [bima, fajar, raka] = M.EXAMPLES.map(x => M.read(st, x.text, x.who));
  assert.deepEqual([bima.card, bima.state, cal.short(bima.date)], ['P1', 'ok', 'Wed 16']);
  assert.deepEqual([fajar.card, fajar.state, cal.short(fajar.date)], ['H3', 'late', 'Mon 21']);
  assert.deepEqual([raka.card, raka.state], ['R4', 'stuck']);
  assert.equal(M.read(st, 'Dina: sent the logo to Putri', '').person, 'dina');
  assert.ok(M.read(st, 'ok will do', '').err);
});

test('a check-in names the work the receiver is waiting to start', () => {
  const st = seed();
  assert.match(M.checkIn(st, E.schedule(st), 'P1'), /Yoga will be waiting to start "Illustrations", with Sari after that/);
});

test('messages never contain missing words', () => {
  const st = seed();
  const plan = E.schedule(st);
  for (const c of st.cards.filter(E.isOpen)) {
    if (c.from === 'ayu') continue;
    assert.doesNotMatch(M.checkIn(st, plan, c.id), /undefined|null|NaN/);
  }
  for (const c of st.cards.filter(E.isOpen)) for (const f of E.fixesFor(st, plan, c.id)) {
    assert.doesNotMatch(W.fixTitle(st, f) + W.fixWhy(st, f), /undefined|null|NaN/);
  }
});
