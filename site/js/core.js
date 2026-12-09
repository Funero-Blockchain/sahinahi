// SahiNahi core logic: pure functions, no DOM, no storage.
// Imported by the browser app (js/app.js) and by the Node tests (tests/*.test.mjs).

/** Certified Sahi rule. Shown verbatim on the About page and on every title page. */
export const CERTIFIED_MIN_PCT = 75;
export const CERTIFIED_MIN_REVIEWS = 5;
export const CERTIFIED_RULE_TEXT =
  `Certified Sahi: critic Sahi score of ${CERTIFIED_MIN_PCT}% or higher, ` +
  `from at least ${CERTIFIED_MIN_REVIEWS} verified critic reviews.`;

/** A critic review is Sahi when its own rating is at least this share of the scale (3/5). */
export const SAHI_RATING_THRESHOLD = 0.6;

export const LANGUAGES = ['Hindi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Bengali', 'Marathi'];
export const GENRES = ['Action', 'Biography', 'Comedy', 'Crime', 'Drama', 'Family', 'Fantasy', 'Horror',
  'Mystery', 'Mythology', 'Period', 'Romance', 'Satire', 'Sci-Fi', 'Sports', 'Survival', 'Thriller'];

/** Parse "3.5/5", "4 / 5", "7/10" into a 0..1 fraction; null when absent or unreadable. */
export function ratingFraction(rating) {
  if (rating == null) return null;
  const m = String(rating).match(/^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/);
  if (!m) return null;
  const value = Number(m[1]);
  const scale = Number(m[2]);
  if (!(scale > 0) || value < 0 || value > scale) return null;
  return value / scale;
}

/** Verdict implied by a numeric rating ("sahi" / "nahi"), or null when there is no usable rating. */
export function verdictFromRating(rating) {
  const f = ratingFraction(rating);
  if (f == null) return null;
  return f + 1e-9 >= SAHI_RATING_THRESHOLD ? 'sahi' : 'nahi';
}

/** Percentage of "sahi" verdicts, rounded; null when there are no reviews. */
export function sahiPercent(reviews) {
  const list = (reviews || []).filter((r) => r && (r.verdict === 'sahi' || r.verdict === 'nahi'));
  if (list.length === 0) return null;
  const sahi = list.filter((r) => r.verdict === 'sahi').length;
  return Math.round((sahi / list.length) * 100);
}

export function criticScore(title) {
  const reviews = title.critic_reviews || [];
  return { pct: sahiPercent(reviews), count: reviews.length,
    sahi: reviews.filter((r) => r.verdict === 'sahi').length };
}

/** Audience score from a list of audience ratings ({verdict}). */
export function audienceScore(ratings) {
  const list = ratings || [];
  return { pct: sahiPercent(list), count: list.length,
    sahi: list.filter((r) => r.verdict === 'sahi').length,
    demo: list.filter((r) => r.demo).length };
}

/** Certified Sahi status, with the reason, for a title. */
export function certification(title) {
  const { pct, count } = criticScore(title);
  if (count < CERTIFIED_MIN_REVIEWS) {
    return { certified: false, reason: `Only ${count} verified critic review${count === 1 ? '' : 's'}; ` +
      `${CERTIFIED_MIN_REVIEWS} are needed.` };
  }
  if (pct < CERTIFIED_MIN_PCT) {
    return { certified: false, reason: `Critic Sahi score is ${pct}%, below ${CERTIFIED_MIN_PCT}%.` };
  }
  return { certified: true, reason: `Critic Sahi score is ${pct}% from ${count} reviews.` };
}

export function isCertified(title) {
  return certification(title).certified;
}

/** Lowercase, strip accents and punctuation so "Kalki 2898-AD" matches "kalki 2898 ad". */
export function normalise(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ऀ-෿]+/g, ' ')
    .trim();
}

/** Does a title match a free-text query? Every query word must appear in title, cast, director, languages or genres. */
export function matchesQuery(title, query) {
  const q = normalise(query);
  if (!q) return true;
  const hay = normalise([title.title, ...(title.aka || []), ...(title.cast || []), title.director,
    ...(title.languages || [title.language]), ...(title.genres || []), title.platform].join(' '));
  return q.split(' ').every((word) => hay.includes(word));
}

/**
 * Filter and sort titles.
 * opts: { q, language, genre, type ('movie'|'show'), certified (bool), sort ('newest'|'critic'|'audience'|'az') }
 * audienceOf(title) -> list of audience ratings; needed for the audience sort.
 */
export function filterTitles(titles, opts = {}, audienceOf = () => []) {
  const { q = '', language = '', genre = '', type = '', certified = false, sort = 'newest' } = opts;
  const out = titles.filter((t) =>
    matchesQuery(t, q) &&
    (!language || (t.languages || [t.language]).includes(language)) &&
    (!genre || (t.genres || []).includes(genre)) &&
    (!type || t.type === type) &&
    (!certified || isCertified(t)));
  const byDate = (a, b) => b.release_date.localeCompare(a.release_date);
  const nz = (v) => (v == null ? -1 : v);
  const sorters = {
    newest: byDate,
    critic: (a, b) => nz(criticScore(b).pct) - nz(criticScore(a).pct) || byDate(a, b),
    audience: (a, b) => nz(audienceScore(audienceOf(b)).pct) - nz(audienceScore(audienceOf(a)).pct) || byDate(a, b),
    az: (a, b) => a.title.localeCompare(b.title),
  };
  return out.sort(sorters[sort] || byDate);
}

/** New releases: newest first. */
export function newReleases(titles, n = 8) {
  return filterTitles(titles, { sort: 'newest' }).slice(0, n);
}

/**
 * Trending on SahiNahi: titles released in the 24 months before the newest title, ranked by
 * review activity (critic reviews + audience ratings, so new ratings move a title up), then by date.
 */
export function trending(titles, audienceOf = () => [], n = 8) {
  if (!titles.length) return [];
  const newest = titles.map((t) => t.release_date).sort().at(-1);
  const cutoff = new Date(newest + 'T00:00:00Z');
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 24);
  const cut = cutoff.toISOString().slice(0, 10);
  const activity = (t) => (t.critic_reviews || []).length + audienceOf(t).length;
  return titles
    .filter((t) => t.release_date >= cut)
    .sort((a, b) => activity(b) - activity(a) || b.release_date.localeCompare(a.release_date))
    .slice(0, n);
}

/** Username rules for the browser-local accounts. */
export function validateUsername(name) {
  if (!/^[a-z0-9_]{3,20}$/.test(name || '')) {
    return 'Username must be 3-20 characters: lowercase letters, digits or underscore.';
  }
  return null;
}

export function validatePassword(pw) {
  if (!pw || pw.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export const REVIEW_MIN = 10;
export const REVIEW_MAX = 280;

export function validateReview(verdict, text) {
  if (verdict !== 'sahi' && verdict !== 'nahi') return 'Choose Sahi or Nahi.';
  const len = String(text || '').trim().length;
  if (len < REVIEW_MIN) return `Write a short review (at least ${REVIEW_MIN} characters).`;
  if (len > REVIEW_MAX) return `Keep the review under ${REVIEW_MAX} characters.`;
  return null;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return d ? `${d} ${months[m - 1]} ${y}` : `${months[m - 1]} ${y}`; // "YYYY-MM" when only the month is known
}

/** Small deterministic hash (FNV-1a) used for poster colours and demo data. */
export function hash(str) {
  let h = 0x811c9dc5;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
