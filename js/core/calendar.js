/*
 * Working-day calendar.
 * Every date in SiRA is an index into a list of working days, so "two days late"
 * always means two working days and weekends or holidays are skipped for free.
 */
(function (S) {
  'use strict';

  const DAY = 864e5;
  const HOLIDAYS = ['2026-12-25', '2027-01-01'];
  const FIRST = Date.UTC(2026, 10, 30);
  const LAST = Date.UTC(2027, 0, 29);

  const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const working = [];
  const weekdays = [];
  for (let t = FIRST; t <= LAST; t += DAY) {
    const date = new Date(t);
    const dow = date.getUTCDay();
    if (dow === 0 || dow === 6) continue;
    const iso = date.toISOString().slice(0, 10);
    weekdays.push(iso);
    if (!HOLIDAYS.includes(iso)) working.push(iso);
  }

  const parse = iso => new Date(iso + 'T00:00:00Z');

  /** ISO date to working-day index. A weekend or holiday moves to the next working day. */
  function toIndex(iso) {
    const exact = working.indexOf(iso);
    if (exact >= 0) return exact;
    const next = working.findIndex(day => day > iso);
    return next >= 0 ? next : working.length - 1;
  }

  const toIso = i => working[Math.max(0, Math.min(working.length - 1, i))];
  const weekdayOf = i => parse(toIso(i)).getUTCDay();

  /** "Fri 18" */
  function short(i) {
    const d = parse(toIso(i));
    return SHORT[d.getUTCDay()] + ' ' + d.getUTCDate();
  }
  /** "Friday 18 December" */
  function long(i) {
    const d = parse(toIso(i));
    return LONG[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()];
  }

  /** Calendar days (weekends included) between two ISO dates. */
  const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);

  S.cal = { weekdays, HOLIDAYS, toIndex, toIso, weekdayOf, short, long, daysBetween, parse, SHORT };
})(globalThis.SiRA = globalThis.SiRA || {});
