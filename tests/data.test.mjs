import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadData, validate } from '../tools/validate-data.mjs';
import { LANGUAGES, isCertified } from '../site/js/core.js';

const data = loadData();

test('seed data passes validation', () => {
  assert.deepEqual(validate(data), []);
});

test('about 20 (at least 18) real titles covering every language and OTT shows', () => {
  assert.ok(data.titles.length >= 18 && data.titles.length <= 40, `${data.titles.length} titles`);
  for (const lang of LANGUAGES) {
    assert.ok(data.titles.some((t) => t.language === lang), `no ${lang} title`);
  }
  assert.ok(data.titles.some((t) => t.type === 'show'), 'no OTT show');
});

test('the badge separates titles: some qualify, some do not', () => {
  const certified = data.titles.filter(isCertified).length;
  assert.ok(certified > 0 && certified < data.titles.length);
});

test('festival reviews are accepted only from the world premiere on', () => {
  const base = data.titles.find((t) => !t.premiere);
  const review = { ...base.critic_reviews[0], url: 'https://example.org/festival-review', date: '2023-09-10' };
  const t = { ...base, id: 'fest-test', release_date: '2025-03-07', critic_reviews: [...base.critic_reviews.slice(1).map((r) => ({ ...r, date: '2025-03-07' })), review] };
  const errs = (title) => validate({ titles: [title], demo: {} });
  assert.ok(errs(t).some((e) => e.includes('well before release')), 'a 2023 review of a 2025 release is rejected');
  assert.deepEqual(errs({ ...t, premiere: { date: '2023-09', event: 'Toronto International Film Festival' } }), []);
  assert.ok(errs({ ...t, premiere: { date: '2026-01-01', event: 'X' } }).some((e) => e.includes('premiere must not be after')));
});
