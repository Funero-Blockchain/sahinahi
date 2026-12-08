import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData, validate } from '../tools/validate-data.mjs';
import { LANGUAGES, isCertified } from '../site/js/core.js';

const data = loadData();

test('seed data passes validation', () => {
  assert.deepEqual(validate(data), []);
});

test('about 20 real titles covering every language and OTT shows', () => {
  assert.ok(data.titles.length >= 18 && data.titles.length <= 25, `${data.titles.length} titles`);
  for (const lang of LANGUAGES) {
    assert.ok(data.titles.some((t) => t.language === lang), `no ${lang} title`);
  }
  assert.ok(data.titles.some((t) => t.type === 'show'), 'no OTT show');
});

test('the badge separates titles: some qualify, some do not', () => {
  const certified = data.titles.filter(isCertified).length;
  assert.ok(certified > 0 && certified < data.titles.length);
});
