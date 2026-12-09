// Validate site/data/titles.json and site/data/demo-audience.json.
// Usage: node tools/validate-data.mjs   (exit code 1 on any problem)
// Also imported by tests/data.test.mjs.
import { readFileSync } from 'node:fs';
import { GENRES, LANGUAGES, ratingFraction, verdictFromRating } from '../site/js/core.js';

const root = new URL('../site/data/', import.meta.url);

export function loadData() {
  const titles = JSON.parse(readFileSync(new URL('titles.json', root), 'utf8')).titles;
  const demo = JSON.parse(readFileSync(new URL('demo-audience.json', root), 'utf8')).ratings;
  return { titles, demo };
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function validate({ titles, demo }) {
  const problems = [];
  const ids = new Set();
  const bad = (t, msg) => problems.push(`${t.id || t.title || '?'}: ${msg}`);
  for (const t of titles) {
    if (!/^[a-z0-9-]+$/.test(t.id || '')) bad(t, 'id must be kebab-case');
    if (ids.has(t.id)) bad(t, 'duplicate id');
    ids.add(t.id);
    for (const k of ['title', 'type', 'language', 'release_date', 'director', 'synopsis', 'source_url']) {
      if (!t[k] || typeof t[k] !== 'string') bad(t, `missing ${k}`);
    }
    if (!['movie', 'show'].includes(t.type)) bad(t, 'type must be movie or show');
    if (t.type === 'show' && !t.platform) bad(t, 'a show needs its OTT platform');
    if (!LANGUAGES.includes(t.language)) bad(t, `language ${t.language} not in the list`);
    if (!Array.isArray(t.languages) || !t.languages.includes(t.language)) bad(t, 'languages must include language');
    if (!ISO.test(t.release_date || '')) bad(t, 'release_date must be YYYY-MM-DD');
    if (!Array.isArray(t.cast) || t.cast.length < 2) bad(t, 'cast needs at least 2 names');
    if (!Array.isArray(t.genres) || !t.genres.length || t.genres.some((g) => !GENRES.includes(g))) bad(t, `genres ${t.genres} not in the list`);
    if (!/^https:\/\//.test(t.source_url || '')) bad(t, 'source_url must be https');
    // Optional festival world premiere before the Indian release: festival reviews may date from it.
    let earliest = t.release_date;
    if (t.premiere != null) {
      if (!/^\d{4}-\d{2}(-\d{2})?$/.test(t.premiere.date || '') || !t.premiere.event) bad(t, 'premiere needs date (YYYY-MM[-DD]) and event');
      else if (t.premiere.date > t.release_date) bad(t, 'premiere must not be after release_date');
      else earliest = t.premiere.date.length === 7 ? t.premiere.date + '-01' : t.premiere.date;
    }
    const reviews = t.critic_reviews || [];
    if (reviews.length < 3) bad(t, 'needs at least 3 verified critic reviews');
    const urls = new Set();
    for (const r of reviews) {
      for (const k of ['outlet', 'critic', 'verdict', 'basis', 'date', 'url', 'summary']) if (!r[k]) bad(t, `review missing ${k}: ${r.url}`);
      if (!/^https:\/\//.test(r.url || '')) bad(t, `review url must be https: ${r.url}`);
      if (urls.has(r.url)) bad(t, `duplicate review url ${r.url}`);
      urls.add(r.url);
      if (!ISO.test(r.date || '')) bad(t, `review date must be YYYY-MM-DD: ${r.url}`);
      if (r.date < shiftDays(earliest, -45)) bad(t, `review dated well before release: ${r.url}`);
      if (!['sahi', 'nahi'].includes(r.verdict)) bad(t, `bad verdict ${r.verdict}`);
      if (r.rating != null) {
        if (ratingFraction(r.rating) == null) bad(t, `unreadable rating ${r.rating}`);
        else if (r.basis !== 'rating') bad(t, `rated review must have basis "rating": ${r.url}`);
        else if (verdictFromRating(r.rating) !== r.verdict) bad(t, `verdict ${r.verdict} contradicts rating ${r.rating}: ${r.url}`);
      } else if (r.basis !== 'tone') bad(t, `unrated review must have basis "tone": ${r.url}`);
      if ((r.summary || '').split(/\s+/).length > 40) bad(t, `summary too long (keep it a short paraphrase): ${r.url}`);
    }
  }
  for (const [id, list] of Object.entries(demo)) {
    if (!ids.has(id)) problems.push(`demo ratings for unknown title ${id}`);
    for (const r of list) {
      if (!['sahi', 'nahi'].includes(r.verdict)) problems.push(`${id}: demo verdict ${r.verdict}`);
      if (!/^demo_/.test(r.user)) problems.push(`${id}: demo users must be named demo_*`);
    }
  }
  return problems;
}

function shiftDays(iso, days) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = loadData();
  const problems = validate(data);
  const reviews = data.titles.reduce((n, t) => n + t.critic_reviews.length, 0);
  console.log(`${data.titles.length} titles, ${reviews} critic reviews`);
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('data OK');
}
