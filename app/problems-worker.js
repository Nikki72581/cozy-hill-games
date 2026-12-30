/* Watches for freezes, for problems.js. The page says "still here" every second.
 * If it goes quiet for 5 seconds while in front, it's frozen.
 *
 * A frozen page may never come back, and can't save anything itself. So a note
 * goes into this worker's own storage right away, and the next page to open reads it.
 */
'use strict';
const FREEZE = 5000, CHECK = 1000;
let front = false, heard = Date.now(), checked = Date.now(), frozen = false;

// One note, "freeze", in IndexedDB. Any failure counts as no note.
const box = new Promise((ok) => {
  try {
    const r = indexedDB.open('cozy-problems', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('notes');
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => ok(null);
  } catch { ok(null); }
});
const notes = async (how, f) => {
  const db = await box;
  if (!db) return undefined;
  return new Promise((ok) => {
    try {
      const t = db.transaction('notes', how), r = f(t.objectStore('notes'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => ok(undefined);
    } catch { ok(undefined); }
  });
};

onmessage = ({ data }) => {
  const now = Date.now();
  if (frozen) {
    postMessage({ frozen: now - heard });
    frozen = false;
    notes('readwrite', (s) => s.delete('freeze'));
  }
  front = !!data.front;
  heard = now;
};

setInterval(() => {
  const now = Date.now();
  // This worker was paused too, so the phone paused the whole app. That isn't a freeze.
  if (now - checked > CHECK * 2.5) heard = now;
  checked = now;
  if (front && !frozen && now - heard >= FREEZE) {
    frozen = true;
    notes('readwrite', (s) => s.put(true, 'freeze'));
  }
}, CHECK);

// Did the last page freeze and never come back?
notes('readwrite', (s) => { const r = s.get('freeze'); s.delete('freeze'); return r; }).then((v) => postMessage({ before: v === true }));
