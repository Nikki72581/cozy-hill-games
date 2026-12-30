// The app's home screen and pop-up sheets: zoom, text size and focus basics that are easy to undo by accident.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
const html = read('index.html');

test('the page can be zoomed', () => {
  assert.doesNotMatch(html, /user-scalable|maximum-scale/);
});

test('text sizes follow the reader\'s setting', () => {
  assert.doesNotMatch(read('style.css'), /font-size:\s*[\d.]+px/);
});

test('every sheet is a named dialog whose title can take the focus', () => {
  const sheets = [...html.matchAll(/role="dialog"([^>]*)>/g)].map((m) => m[1]);
  assert.equal(sheets.length, 4);
  for (const s of sheets) {
    assert.match(s, /aria-modal="true"/);
    const title = /aria-labelledby="(\w+)"/.exec(s)[1];
    assert.match(html, new RegExp(`<h2 id="${title}" tabindex="-1">`));
  }
});

test('sheets open and close only through openSheet and closeSheet', () => {
  assert.doesNotMatch(read('home.js'), /\$\('(paywall|settings|gameCenter|countsNote)'\)\.hidden = /);
});
