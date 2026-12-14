/*
 * Studio Arunika: a fictional creative studio in Bandung.
 * Four projects, nine people, and one late handover that quietly hits two clients.
 *
 * A card is one handover: `from` finishes something that `to` needs.
 * `needs` lists the cards that must arrive before this one can start.
 */
(function (S) {
  'use strict';
  const day = S.cal.toIndex;

  const PEOPLE = [
    ['ayu', 'Ayu', 'Project manager', true],
    ['dina', 'Dina', 'Senior brand designer'],
    ['putri', 'Putri', 'Junior designer'],
    ['bima', 'Bima', 'Packaging designer'],
    ['yoga', 'Yoga', 'Illustrator'],
    ['sari', 'Sari', 'Copywriter'],
    ['nadia', 'Nadia', 'UI designer'],
    ['raka', 'Raka', 'Front-end developer'],
    ['fajar', 'Fajar', 'Back-end developer'],
  ];

  const PROJECTS = [
    { id: 'kopi', name: 'Kopi Senja', kind: 'Brand identity for a coffee chain', deliverable: 'brand guidelines', client: '2026-12-18',
      phase: { core: 'the main brand guidelines', extras: 'the colour versions' } },
    { id: 'hotel', name: 'Hotel Samudra', kind: 'Website for a boutique hotel', deliverable: 'website preview', client: '2026-12-23',
      phase: { core: 'the 4 main pages', extras: 'the other 2 pages' } },
    { id: 'keripik', name: 'Keripik Nusantara', kind: 'Packaging for a snack brand', deliverable: 'printer proof', client: '2026-12-24' },
    { id: 'batik', name: 'Rupa Batik', kind: 'Launch page for a batik label', deliverable: 'launch page', client: '2026-12-28' },
  ];

  function seed() {
    const people = {};
    for (const [id, name, role, pm] of PEOPLE) people[id] = { id, name, role, pm: !!pm };

    const projects = PROJECTS.map(p => {
      const clientDate = day(p.client);
      return { id: p.id, name: p.name, kind: p.kind, deliverable: p.deliverable, phase: p.phase || null, clientDate, firstClientDate: clientDate };
    });

    const cards = [];
    const add = (id, project, from, to, title, days, due, extra = {}) => {
      const card = {
        id, project, from, to, title, days,
        due: day(due), firstDue: day(due), firstDays: days,
        needs: [], status: 'open', started: false, startDay: null,
        mood: 'ok', newDate: null, lastHeard: '2026-12-14',
        revisions: 0, log: [], ...extra,
      };
      for (const key of ['newDate', 'startDay', 'doneDay']) if (typeof card[key] === 'string') card[key] = day(card[key]);
      if (card.status === 'done') card.startDay = card.doneDay - days + 1;
      cards.push(card);
    };
    const finished = iso => ({ status: 'done', started: true, startDay: iso, doneDay: iso, lastHeard: iso });

    add('K0', 'kopi', 'dina', 'ayu', 'Logo concepts', 3, '2026-12-04', finished('2026-12-04'));
    add('K1', 'kopi', 'dina', 'putri', 'Final logo set', 3, '2026-12-11', {
      needs: ['K0'], started: true, startDay: '2026-12-09', mood: 'risk', newDate: '2026-12-16', lastHeard: '2026-12-13',
      split: { part: 'main logo', rest: 'colour versions' },
      log: [{ w: 'Fri 11', x: 'Not delivered on the promised day.' }, { w: 'Sun 13', x: 'Dina: "Still finishing the colour versions, probably Wednesday."' }],
    });
    add('K2', 'kopi', 'putri', 'ayu', 'Brand guideline layout', 3, '2026-12-16', { needs: ['K1'] });
    add('K3', 'kopi', 'ayu', 'client', 'Brand guidelines', 1, '2026-12-17', { needs: ['K2'] });

    add('H1', 'hotel', 'dina', 'nadia', 'Hotel icons', 1, '2026-12-15', { lastHeard: '2026-12-10', canGoTo: ['yoga'] });
    add('H2', 'hotel', 'nadia', 'raka', 'Page designs', 3, '2026-12-18', { needs: ['H1'], standIn: { for: 'H1', use: 'placeholder icons', real: 'real icons' } });
    add('H3', 'hotel', 'fajar', 'raka', 'Booking system', 3, '2026-12-17', {
      started: true, startDay: '2026-12-14', mood: 'risk', newDate: '2026-12-18',
      log: [{ w: 'Mon 14', x: 'Fajar: "The payment test account is slow. Friday is safer."' }],
    });
    add('H4', 'hotel', 'raka', 'ayu', 'Website build', 2, '2026-12-22', { needs: ['H2', 'H3'], standIn: { for: 'H3', use: 'a dummy booking system', real: 'real one' } });
    add('H5', 'hotel', 'ayu', 'client', 'Website preview', 1, '2026-12-23', { needs: ['H4'] });

    add('P4', 'keripik', 'putri', 'bima', 'Nutrition and barcode panels', 2, '2026-12-10', finished('2026-12-10'));
    add('P1', 'keripik', 'bima', 'yoga', 'Packaging templates', 3, '2026-12-16', { started: true, startDay: '2026-12-14', lastHeard: '2026-12-11' });
    add('P2', 'keripik', 'sari', 'bima', 'Pack text', 2, '2026-12-18', { needs: ['P1'] });
    add('P3', 'keripik', 'yoga', 'bima', 'Illustrations', 2, '2026-12-18', { needs: ['P1'] });
    add('P5', 'keripik', 'bima', 'ayu', 'Print-ready files', 1, '2026-12-21', { needs: ['P2', 'P3', 'P4'] });
    add('P6', 'keripik', 'ayu', 'client', 'Printer proof', 1, '2026-12-22', { needs: ['P5'] });

    add('R1', 'batik', 'sari', 'nadia', 'Launch text', 2, '2026-12-09', finished('2026-12-09'));
    add('R2', 'batik', 'yoga', 'nadia', 'Launch animation', 2, '2026-12-10', finished('2026-12-10'));
    add('R3', 'batik', 'nadia', 'raka', 'Launch page design', 3, '2026-12-11', { ...finished('2026-12-11'), needs: ['R1', 'R2'] });
    add('R4', 'batik', 'raka', 'ayu', 'Launch page build', 3, '2026-12-18', { needs: ['R3'] });
    add('R5', 'batik', 'ayu', 'client', 'Launch page', 1, '2026-12-22', { needs: ['R4'] });

    return {
      version: 5,
      today: day('2026-12-14'),
      people, projects, cards,
      asks: [],      // changes waiting for people to say yes
      plans: [],     // groups of asks made together in "Fix this"
      tasks: [],     // next actions given to someone
      contacted: {}, // person id -> day Ayu last messaged them
      news: [{ d: day('2026-12-14'), x: 'SiRA checked every project against the latest updates.' }],
      simulate: true,
      seeAs: 'ayu',
      nextId: 1,
    };
  }

  S.seed = seed;
})(globalThis.SiRA = globalThis.SiRA || {});
