/* Run with: npm test   (or: node --test) */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

require('../js/core/calendar.js');
require('../js/core/sample-data.js');
require('../js/core/engine.js');

const { cal, seed, engine: E } = globalThis.SiRA;

const fresh = () => { const st = seed(); return { st, plan: E.schedule(st) }; };
const spare = plan => Object.fromEntries(Object.entries(plan.projects).map(([id, p]) => [id, p.spare]));
const fix = (st, plan, card, type, on) => E.fixesFor(st, plan, card).find(f => f.type === type && (!on || (f.card || f.project) === on));

test('weekends and public holidays are skipped', () => {
  assert.equal(cal.toIndex('2026-12-28') - cal.toIndex('2026-12-24'), 1);
  assert.equal(cal.toIndex('2026-12-25'), cal.toIndex('2026-12-28'));
  assert.equal(cal.short(cal.toIndex('2026-12-18')), 'Fri 18');
});

test('one late logo makes two projects late', () => {
  const { plan } = fresh();
  assert.deepEqual(spare(plan), { kopi: -2, hotel: -2, keripik: 2, batik: 3 });
  assert.equal(cal.short(plan.projects.kopi.finish), 'Tue 22');
  assert.equal(cal.short(plan.projects.hotel.finish), 'Mon 28');
});

test('a late card moves everyone after it, including through a shared person', () => {
  const { st, plan } = fresh();
  const ids = E.downstream(st, plan, 'K1').map(c => c.id).sort();
  assert.deepEqual(ids, ['H1', 'H2', 'H4', 'H5', 'K2', 'K3']);
});

test('the most important person to contact comes first', () => {
  const { st, plan } = fresh();
  const list = E.peopleToContact(st, plan).map(p => [p.person, p.score]);
  assert.deepEqual(list, [['dina', 60], ['bima', 12], ['fajar', 10]]);
});

test('only the card that really causes the delay is blamed', () => {
  const { st, plan } = fresh();
  assert.deepEqual(E.causes(st, plan, E.cardOf(st, 'K1')), ['kopi', 'hotel']);
  assert.deepEqual(E.causes(st, plan, E.cardOf(st, 'H3')), []);
  assert.deepEqual(E.causes(st, plan, E.cardOf(st, 'P1')), []);
});

test('each fix wins back the days it promises', () => {
  const { st, plan } = fresh();
  const gain = (type, on, project) => E.tryFixes(st, [fix(st, plan, 'K1', type, on)]).projects[project].spare - plan.projects[project].spare;
  assert.equal(gain('parts', 'K1', 'kopi'), 3);
  assert.equal(gain('standIn', 'H2', 'hotel'), 2);
  assert.equal(gain('handOn', 'H1', 'hotel'), 2);
  assert.equal(gain('extraDay', 'K2', 'kopi'), 1);
  assert.equal(gain('extraDay', 'H2', 'hotel'), 1);
  assert.equal(gain('moveDate', 'kopi', 'kopi'), 2);
  assert.equal(gain('moveDate', 'hotel', 'hotel'), 2);
  assert.equal(gain('phases', 'kopi', 'kopi'), 2);
});

test('the recommended plan saves both projects without asking the client', () => {
  const { st, plan } = fresh();
  const picks = E.bestFixes(st, plan, 'K1');
  assert.deepEqual(picks.map(E.fixKey).sort(), ['parts:K1:', 'standIn:H2:']);
  assert.deepEqual(spare(E.tryFixes(st, picks)), { kopi: 1, hotel: 0, keripik: 2, batik: 3 });
});

test('"what if it is even later" makes things worse, never better', () => {
  const { st, plan } = fresh();
  const later = E.schedule(E.whatIf(st, 'K1', 2));
  assert.ok(later.projects.kopi.spare < plan.projects.kopi.spare);
  assert.ok(later.projects.hotel.spare < plan.projects.hotel.spare);
  assert.equal(later.projects.batik.spare, plan.projects.batik.spare);
});

test('nobody works on two things at once', () => {
  const { st, plan } = fresh();
  const people = Object.keys(st.people).filter(id => !E.isManager(st, id));
  for (const who of people) {
    const mine = st.cards.filter(c => E.isOpen(c) && c.from === who).sort((a, b) => plan.when[a.id].start - plan.when[b.id].start);
    for (let i = 1; i < mine.length; i++) assert.ok(plan.when[mine[i].id].start > plan.when[mine[i - 1].id].finish, who + ' overlaps');
  }
});

test('cards sit in the right board column', () => {
  const { st } = fresh();
  const column = id => E.columnOf(st, E.cardOf(st, id));
  assert.equal(column('K0'), 'done');
  assert.equal(column('K1'), 'help');
  assert.equal(column('P1'), 'doing');
  assert.equal(column('K2'), 'next');
});
