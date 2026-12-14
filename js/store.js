/*
 * Holds the studio state, saves it in the browser, and remembers earlier
 * versions so every change can be undone.
 */
(function (S) {
  'use strict';
  const KEY = 'sira-v5';
  const E = S.engine;

  const storage = {
    get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: run without saving */ } },
  };

  const saved = storage.get(KEY);
  const store = {
    st: saved && saved.version === S.seed().version ? saved : S.seed(),
    plan: null,
    history: [],
    paused: false,   // the tutorial runs on its own copy and is never saved

    refresh() { store.plan = E.schedule(store.st); },
    save() { if (!store.paused) storage.set(KEY, store.st); },

    /** Runs an action, keeps an undo copy, and returns the action's answer. */
    act(fn) {
      const before = JSON.stringify(store.st);
      const result = fn(store.st) || { ok: true, say: '' };
      if (JSON.stringify(store.st) !== before) {
        store.history.push(before);
        if (store.history.length > 30) store.history.shift();
        result.changed = true;
      }
      store.refresh();
      store.save();
      return result;
    },

    undo() {
      const last = store.history.pop();
      if (!last) return false;
      const seeAs = store.st.seeAs;
      store.st = JSON.parse(last);
      store.st.seeAs = seeAs;
      store.refresh();
      store.save();
      return true;
    },

    replace(st) {
      store.st = st;
      store.history = [];
      store.refresh();
      store.save();
    },
  };
  store.refresh();

  S.storage = storage;
  S.store = store;

  /** What is on screen right now. Never saved. */
  S.ui = {
    view: 'today', project: 'all', card: null, modal: null, fix: null,
    why: false, allNews: false, original: false, menu: false, expanded: {}, moved: null,
  };
})(globalThis.SiRA = globalThis.SiRA || {});
