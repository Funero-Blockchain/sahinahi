import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CERTIFIED_MIN_PCT, CERTIFIED_MIN_REVIEWS, audienceScore, certification, criticScore, filterTitles, formatDate, isCertified,
  matchesQuery, newReleases, ratingFraction, sahiPercent, trending, validatePassword, validateReview,
  validateUsername, verdictFromRating,
} from '../site/js/core.js';
import { posterSVG, wrapTitle } from '../site/js/poster.js';

const rv = (verdict) => ({ verdict });
const mk = (id, extra = {}) => ({
  id, title: id, type: 'movie', language: 'Hindi', languages: ['Hindi'], release_date: '2024-01-01',
  genres: ['Drama'], cast: ['A', 'B'], director: 'D', critic_reviews: [], ...extra,
});

test('ratings convert to verdicts at 3/5', () => {
  assert.equal(ratingFraction('3.5/5'), 0.7);
  assert.equal(ratingFraction('7 / 10'), 0.7);
  assert.equal(ratingFraction('abc'), null);
  assert.equal(ratingFraction('6/5'), null);
  assert.equal(verdictFromRating('3/5'), 'sahi');
  assert.equal(verdictFromRating('2.5/5'), 'nahi');
  assert.equal(verdictFromRating('6/10'), 'sahi');
  assert.equal(verdictFromRating(null), null);
});

test('Sahi percentage is the share of sahi reviews', () => {
  assert.equal(sahiPercent([]), null);
  assert.equal(sahiPercent([rv('sahi'), rv('nahi'), rv('sahi')]), 67);
  assert.equal(sahiPercent([rv('sahi')]), 100);
  assert.deepEqual(criticScore(mk('a', { critic_reviews: [rv('sahi'), rv('nahi')] })), { pct: 50, count: 2, sahi: 1 });
  const a = audienceScore([rv('sahi'), { verdict: 'nahi', demo: true }]);
  assert.deepEqual(a, { pct: 50, count: 2, sahi: 1, demo: 1 });
});

test('audience score updates when a rating is added', () => {
  const ratings = [rv('nahi')];
  assert.equal(audienceScore(ratings).pct, 0);
  ratings.push(rv('sahi'));
  assert.equal(audienceScore(ratings).pct, 50);
});

test('Certified Sahi needs both the percentage and the review count', () => {
  const n = CERTIFIED_MIN_REVIEWS;
  const many = (sahi, total) => mk('x', { critic_reviews: [...Array(total)].map((_, i) => rv(i < sahi ? 'sahi' : 'nahi')) });
  assert.equal(isCertified(many(n - 1, n - 1)), false, '100% but too few reviews');
  assert.equal(isCertified(many(n, n)), true);
  // exactly at the threshold
  const total = 4 * n; // 75% is reachable exactly
  const atPct = Math.ceil((CERTIFIED_MIN_PCT / 100) * total);
  assert.equal(isCertified(many(atPct, total)), true);
  assert.equal(isCertified(many(atPct - 1, total)), false);
  assert.match(certification(many(1, n)).reason, /below/);
  assert.match(certification(many(0, 0)).reason, /Only 0/);
});

test('search matches title, cast and director, case and punctuation insensitive', () => {
  const t = mk('kalki', { title: 'Kalki 2898 AD', cast: ['Prabhas', 'Deepika Padukone'], director: 'Nag Ashwin' });
  assert.ok(matchesQuery(t, 'kalki'));
  assert.ok(matchesQuery(t, 'KALKI 2898-ad'));
  assert.ok(matchesQuery(t, 'prabhas'));
  assert.ok(matchesQuery(t, 'nag ashwin'));
  assert.ok(!matchesQuery(t, 'rajinikanth'));
  assert.ok(matchesQuery(t, ''));
});

test('filters by language, genre, type and certified', () => {
  const list = [
    mk('a', { language: 'Tamil', languages: ['Tamil'], genres: ['Action'] }),
    mk('b', { language: 'Hindi', languages: ['Hindi', 'Telugu'], genres: ['Drama'], type: 'show', platform: 'Netflix' }),
    mk('c', { language: 'Telugu', languages: ['Telugu'], genres: ['Action', 'Drama'],
      critic_reviews: [...Array(CERTIFIED_MIN_REVIEWS)].map(() => rv('sahi')) }),
  ];
  const ids = (o) => filterTitles(list, o).map((t) => t.id).sort();
  assert.deepEqual(ids({ language: 'Tamil' }), ['a']);
  assert.deepEqual(ids({ language: 'Telugu' }), ['b', 'c'], 'multilingual titles match every language');
  assert.deepEqual(ids({ genre: 'Action' }), ['a', 'c']);
  assert.deepEqual(ids({ genre: 'Action', language: 'Telugu' }), ['c']);
  assert.deepEqual(ids({ type: 'show' }), ['b']);
  assert.deepEqual(ids({ certified: true }), ['c']);
  assert.deepEqual(ids({ language: 'Bengali' }), []);
});

test('sorting and home rows', () => {
  const list = [mk('old', { release_date: '2016-04-29' }), mk('new', { release_date: '2024-11-01' }),
    mk('mid', { release_date: '2024-02-22', critic_reviews: [rv('sahi')] })];
  assert.deepEqual(newReleases(list, 2).map((t) => t.id), ['new', 'mid']);
  assert.deepEqual(filterTitles(list, { sort: 'az' }).map((t) => t.id), ['mid', 'new', 'old']);
  assert.deepEqual(filterTitles(list, { sort: 'critic' }).map((t) => t.id)[0], 'mid');
  const aud = (t) => (t.id === 'new' ? [rv('sahi'), rv('sahi')] : []);
  assert.deepEqual(trending(list, aud).map((t) => t.id), ['new', 'mid'], 'old title is outside the two-year window');
});

test('account and review validation', () => {
  assert.equal(validateUsername('priya_92'), null);
  assert.ok(validateUsername('ab'));
  assert.ok(validateUsername('Has Space'));
  assert.ok(validatePassword('short'));
  assert.equal(validatePassword('longenough'), null);
  assert.ok(validateReview('', 'a fine review text'));
  assert.ok(validateReview('sahi', 'too short'));
  assert.ok(validateReview('nahi', 'x'.repeat(281)));
  assert.equal(validateReview('sahi', 'Loved the performances.'), null);
});

test('poster cards are original SVG with escaped text', () => {
  const svg = posterSVG(mk('t', { title: 'Tom & <Jerry>', release_date: '2023-10-27' }));
  assert.match(svg, /^<svg/);
  assert.match(svg, /Tom &amp; &lt;Jerry&gt;/);
  assert.match(svg, /2023/);
  assert.match(svg, /not the official poster/);
  assert.ok(!/<image|href=/.test(svg), 'no external images');
  assert.deepEqual(wrapTitle('Scam 1992: The Harshad Mehta Story', 11).length <= 4, true);
});

test('dates format with or without a day', () => {
  assert.equal(formatDate('2024-10-31'), '31 Oct 2024');
  assert.equal(formatDate('2023-09'), 'Sep 2023');
});
