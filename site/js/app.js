// SahiNahi single-page app: hash routing, rendering, events.
import {
  CERTIFIED_RULE_TEXT, CERTIFIED_MIN_PCT, CERTIFIED_MIN_REVIEWS, GENRES, LANGUAGES, REVIEW_MAX, REVIEW_MIN,
  audienceScore, certification, criticScore, filterTitles, formatDate, isCertified, newReleases, trending,
} from './core.js';
import { posterSVG } from './poster.js';
import * as store from './store.js';

const KEY_SHOW_DEMO = 'sahinahi.showDemo.v1';
const app = document.getElementById('app');
let TITLES = [];
let DEMO = {};
const byId = new Map();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// One-click guest account for reviewers and judges: a normal browser-local account with a published password.
const GUEST_USER = 'guest';
const GUEST_PASS = 'sahinahi-guest';
const guestButton = (next) => `<button type="button" class="btn-ghost" data-action="guest" data-next="${esc(next)}" data-testid="guest-login">Try it as guest (one click)</button>`;

function showDemo() {
  return localStorage.getItem(KEY_SHOW_DEMO) !== 'off';
}

/** All audience ratings for a title: ratings made in this browser plus (optionally) labelled demo ratings. */
function audienceOf(t) {
  const real = store.userRatings(t.id);
  const demo = showDemo() ? (DEMO[t.id] || []).map((r) => ({ ...r, demo: true })) : [];
  return [...real, ...demo];
}

// ---------- small view helpers ----------
const ICONS = {
  sahi: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--sahi)"/><path d="M6.5 12.5l3.5 3.5 7.5-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  nahi: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--nahi)"/><path d="M8 8l8 8M16 8l-8 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>',
  none: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="3 3"/></svg>',
  seal: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.6 2 3.2-.3 1 3.1 2.8 1.6-.9 3.1.9 3.1-2.8 1.6-1 3.1-3.2-.3-2.6 2-2.6-2-3.2.3-1-3.1-2.8-1.6.9-3.1-.9-3.1 2.8-1.6 1-3.1 3.2.3z" fill="var(--saffron)"/><path d="M7.5 12.3l3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

function scoreIcon(pct) {
  if (pct == null) return ICONS.none;
  return pct >= 60 ? ICONS.sahi : ICONS.nahi;
}
const pctText = (pct) => (pct == null ? '--' : `${pct}%`);

function badge(t, size = '') {
  return isCertified(t)
    ? `<span class="badge ${size}" title="${esc(CERTIFIED_RULE_TEXT)}" data-testid="certified-badge">${ICONS.seal}Certified Sahi</span>`
    : '';
}

function card(t) {
  const c = criticScore(t);
  const a = audienceScore(audienceOf(t));
  return `<a class="card" href="#/title/${t.id}" data-id="${t.id}">
    <div class="poster">${posterSVG(t)}${isCertified(t) ? `<span class="corner-seal" title="Certified Sahi">${ICONS.seal}</span>` : ''}</div>
    <div class="card-body">
      <h3>${esc(t.title)}</h3>
      <p class="meta">${t.release_date.slice(0, 4)} · ${esc(t.language)}${t.type === 'show' ? ' · Series' : ''}</p>
      <p class="scores"><span title="Critic Sahi%">${scoreIcon(c.pct)}<b>${pctText(c.pct)}</b><small>Critics</small></span>
      <span title="Audience Sahi%">${scoreIcon(a.pct)}<b>${pctText(a.pct)}</b><small>Audience</small></span></p>
      ${badge(t, 'small')}
    </div></a>`;
}

function row(title, items, link) {
  return `<section class="row"><div class="row-head"><h2>${title}</h2>${link ? `<a href="${link}">See all</a>` : ''}</div>
    <div class="rail">${items.map(card).join('')}</div></section>`;
}

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(qs || '') };
}

function setTitle(text) {
  document.title = text ? `${text} · SahiNahi` : 'SahiNahi · Indian movie and OTT reviews, Sahi or Nahi';
}

// ---------- pages ----------
function homePage() {
  setTitle('');
  const certified = filterTitles(TITLES, { certified: true, sort: 'critic' });
  const shows = filterTitles(TITLES, { type: 'show', sort: 'newest' });
  const reviewCount = TITLES.reduce((n, t) => n + t.critic_reviews.length, 0);
  const outletCount = new Set(TITLES.flatMap((t) => t.critic_reviews.map((r) => r.outlet))).size;
  app.innerHTML = `
    <section class="hero">
      <h1>Is it <span class="sahi-text">Sahi</span> or <span class="nahi-text">Nahi</span>?</h1>
      <p>Critic and audience verdicts on Indian films and OTT shows: Bollywood, Tamil, Telugu, Malayalam, Kannada, Bengali and Marathi. A title's score is simply the share of reviews that say Sahi.</p>
      <form class="search" role="search" data-action="search">
        <label class="sr-only" for="home-q">Search titles, cast or director</label>
        <input id="home-q" name="q" type="search" placeholder="Search titles, cast, director..." autocomplete="off">
        <button type="submit">Search</button>
      </form>
      <nav class="lang-chips" aria-label="Browse by language">${LANGUAGES.map((l) => `<a class="chip" href="#/browse?lang=${l}">${l} <small>${TITLES.filter((t) => (t.languages || [t.language]).includes(l)).length}</small></a>`).join('')}</nav>
      <p class="stats" data-testid="stats"><b>${TITLES.length}</b> titles · <b>${reviewCount}</b> real critic reviews from <b>${outletCount}</b> outlets · <b>${TITLES.filter(isCertified).length}</b> Certified Sahi</p>
    </section>
    ${row('Trending on SahiNahi', trending(TITLES, audienceOf), '#/browse?sort=critic')}
    ${row('New releases', newReleases(TITLES), '#/browse?sort=newest')}
    ${row('Certified Sahi', certified, '#/browse?cert=1&sort=critic')}
    ${row('OTT shows', shows, '#/browse?type=show')}
    <p class="note">Trending = titles from the latest two years with the most reviews (critic + audience). Posters are original SahiNahi cards, not official artwork. <a href="#/about">How scores work</a></p>`;
}

function browsePage(params) {
  setTitle('Browse');
  const opts = {
    q: params.get('q') || '', language: params.get('lang') || '', genre: params.get('genre') || '',
    type: params.get('type') || '', certified: params.get('cert') === '1', sort: params.get('sort') || 'newest',
  };
  const list = filterTitles(TITLES, opts, audienceOf);
  const opt = (v, label, cur) => `<option value="${v}"${v === cur ? ' selected' : ''}>${label}</option>`;
  const active = [opts.q && `"${esc(opts.q)}"`, opts.language, opts.genre, opts.type && (opts.type === 'show' ? 'Shows' : 'Movies'), opts.certified && 'Certified Sahi'].filter(Boolean);
  app.innerHTML = `
    <h1 class="page-h">Browse titles</h1>
    <form class="filters" data-action="filter" aria-label="Search and filters">
      <div class="f-q"><label for="f-q">Search</label><input id="f-q" name="q" type="search" value="${esc(opts.q)}" placeholder="Title, cast, director..."></div>
      <div><label for="f-lang">Language</label><select id="f-lang" name="lang">${opt('', 'All languages', opts.language)}${LANGUAGES.map((l) => opt(l, l, opts.language)).join('')}</select></div>
      <div><label for="f-genre">Genre</label><select id="f-genre" name="genre">${opt('', 'All genres', opts.genre)}${GENRES.map((g) => opt(g, g, opts.genre)).join('')}</select></div>
      <div><label for="f-type">Type</label><select id="f-type" name="type">${opt('', 'Movies and shows', opts.type)}${opt('movie', 'Movies', opts.type)}${opt('show', 'OTT shows', opts.type)}</select></div>
      <div><label for="f-sort">Sort</label><select id="f-sort" name="sort">${opt('newest', 'Newest', opts.sort)}${opt('critic', 'Critic Sahi%', opts.sort)}${opt('audience', 'Audience Sahi%', opts.sort)}${opt('az', 'A to Z', opts.sort)}</select></div>
      <div class="f-check"><input id="f-cert" name="cert" type="checkbox" value="1"${opts.certified ? ' checked' : ''}><label for="f-cert">Certified Sahi only</label></div>
      <div class="f-actions"><button type="submit">Apply</button><a class="btn-ghost" href="#/browse">Reset</a></div>
    </form>
    <p class="result-count" aria-live="polite" data-testid="result-count">${list.length} title${list.length === 1 ? '' : 's'}${active.length ? ' for ' + active.join(' · ') : ''}</p>
    ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : '<p class="empty">No titles match. Try another language or genre, or <a href="#/browse">reset the filters</a>.</p>'}`;
}

function reviewItem(r) {
  return `<li class="review ${r.verdict}">
    <div class="rv-head">${ICONS[r.verdict]}<div><b>${esc(r.critic)}</b><span>${esc(r.outlet)}</span></div>
    <span class="rv-tag ${r.verdict}">${r.verdict === 'sahi' ? 'Sahi' : 'Nahi'}</span></div>
    <p>${esc(r.summary)}</p>
    <p class="rv-meta">${r.rating ? `Rating ${esc(r.rating)} · ` : 'No star rating; verdict from the review\'s tone · '}${formatDate(r.date)} · <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Read the full review</a></p>
  </li>`;
}

function audienceItem(r, me) {
  return `<li class="review ${r.verdict}${r.demo ? ' demo' : ''}">
    <div class="rv-head">${ICONS[r.verdict]}<div><b>${esc(r.user)}${r.user === me ? ' (you)' : ''}</b><span>${r.demo ? 'Demo rating, not a real user' : 'Rated in this browser'}</span></div>
    <span class="rv-tag ${r.verdict}">${r.verdict === 'sahi' ? 'Sahi' : 'Nahi'}</span></div>
    <p>${esc(r.text)}</p>${r.date ? `<p class="rv-meta">${formatDate(r.date.slice(0, 10))}</p>` : ''}
  </li>`;
}

function scoreBlock(t) {
  const c = criticScore(t);
  const a = audienceScore(audienceOf(t));
  const cert = certification(t);
  return `<div class="scoreboard">
    <div class="score" data-testid="critic-score">${scoreIcon(c.pct)}<div><b>${pctText(c.pct)}</b><span>Critic Sahi%</span><small>${c.sahi} of ${c.count} critic reviews say Sahi</small></div></div>
    <div class="score" data-testid="audience-score" aria-live="polite">${scoreIcon(a.pct)}<div><b>${pctText(a.pct)}</b><span>Audience Sahi%</span><small>${a.count ? `${a.sahi} of ${a.count} ratings say Sahi${a.demo ? ` (${a.demo} demo)` : ''}` : 'No audience ratings yet'}</small></div></div>
    <div class="cert ${cert.certified ? 'yes' : 'no'}" data-testid="cert-status">${cert.certified ? `${ICONS.seal}<div><b>Certified Sahi</b>` : `<div><b>Not Certified Sahi</b>`}<small>${esc(cert.reason)} Rule: ${CERTIFIED_MIN_PCT}%+ from ${CERTIFIED_MIN_REVIEWS}+ critic reviews.</small></div></div>
  </div>`;
}

function rateForm(t) {
  const me = store.currentUser();
  if (!me) {
    return `<div class="rate-box"><p><a class="btn" href="#/login?next=${encodeURIComponent('/title/' + t.id)}">Sign in</a> or <a href="#/signup?next=${encodeURIComponent('/title/' + t.id)}">create an account</a> to rate this title Sahi or Nahi.</p>
      <p class="guest-line">${guestButton('/title/' + t.id)} <span class="hint">Username <code>${GUEST_USER}</code>, password <code>${GUEST_PASS}</code>.</span></p><p class="form-error" role="alert"></p></div>`;
  }
  const mine = store.myRating(t.id);
  const v = mine?.verdict || '';
  return `<form class="rate-box" data-action="rate" data-id="${t.id}">
    <fieldset><legend>${mine ? 'Update your rating' : 'Your rating'}, ${esc(me)}</legend>
      <div class="vote">
        <input type="radio" id="v-sahi" name="verdict" value="sahi"${v === 'sahi' ? ' checked' : ''}><label for="v-sahi" class="v-sahi">${ICONS.sahi} Sahi</label>
        <input type="radio" id="v-nahi" name="verdict" value="nahi"${v === 'nahi' ? ' checked' : ''}><label for="v-nahi" class="v-nahi">${ICONS.nahi} Nahi</label>
      </div>
      <label for="rv-text">Short review (${REVIEW_MIN}-${REVIEW_MAX} characters)</label>
      <textarea id="rv-text" name="text" maxlength="${REVIEW_MAX}" rows="3" required placeholder="What worked, what didn't?">${esc(mine?.text || '')}</textarea>
      <p class="form-error" role="alert"></p>
      <div class="f-actions"><button type="submit">${mine ? 'Update rating' : 'Post rating'}</button>${mine ? '<button type="button" class="btn-ghost" data-action="unrate">Remove my rating</button>' : ''}</div>
    </fieldset></form>`;
}

function titlePage(id) {
  const t = byId.get(id);
  if (!t) return notFound();
  setTitle(t.title);
  const me = store.currentUser();
  const aud = audienceOf(t);
  const langs = (t.languages || [t.language]);
  app.innerHTML = `
    <article class="title-page">
      <div class="tp-top">
        <div class="poster big">${posterSVG(t)}</div>
        <div class="tp-info">
          <p class="crumbs"><a href="#/browse?lang=${encodeURIComponent(t.language)}">${esc(t.language)}</a> · ${t.type === 'show' ? 'OTT series' : 'Film'}</p>
          <h1>${esc(t.title)} <span class="year">(${t.release_date.slice(0, 4)})</span></h1>
          ${badge(t)}
          <dl class="facts">
            <dt>Language</dt><dd data-testid="language">${langs.map(esc).join(', ')}</dd>
            <dt>${t.type === 'show' ? 'Premiered' : 'Released'}</dt><dd data-testid="release-date">${formatDate(t.release_date)}${t.platform ? ` on ${esc(t.platform)}` : ''}</dd>
            ${t.premiere ? `<dt>World premiere</dt><dd>${formatDate(t.premiere.date)}, ${esc(t.premiere.event)}</dd>` : ''}
            <dt>Genre</dt><dd>${t.genres.map((g) => `<a href="#/browse?genre=${encodeURIComponent(g)}">${esc(g)}</a>`).join(', ')}</dd>
            <dt>${t.type === 'show' ? 'Created / directed by' : 'Director'}</dt><dd>${esc(t.director)}</dd>
            <dt>Cast</dt><dd data-testid="cast">${t.cast.map(esc).join(', ')}</dd>
          </dl>
          <p class="synopsis">${esc(t.synopsis)}</p>
          <p class="source">Facts checked against <a href="${esc(t.source_url)}" target="_blank" rel="noopener noreferrer">${esc(new URL(t.source_url).hostname)}</a>. Poster: original SahiNahi card, not the official artwork.</p>
        </div>
      </div>
      ${scoreBlock(t)}
      <div class="tp-cols">
        <section><h2>Critic reviews <small>(${t.critic_reviews.length})</small></h2>
          <p class="hint">Real published reviews. Sahi when the outlet's own rating is 3/5 or higher (or the unrated review is clearly positive). Summaries are paraphrased; follow the link for the full review.</p>
          <ul class="reviews">${t.critic_reviews.slice().sort((a, b) => a.date.localeCompare(b.date)).map(reviewItem).join('')}</ul></section>
        <section><h2>Audience reviews <small>(${aud.length})</small></h2>
          ${rateForm(t)}
          <label class="demo-toggle"><input type="checkbox" data-action="toggle-demo"${showDemo() ? ' checked' : ''}> Include demo ratings in the audience score</label>
          ${aud.length ? `<ul class="reviews">${aud.map((r) => audienceItem(r, me)).join('')}</ul>` : '<p class="empty">No audience ratings yet. Be the first.</p>'}
        </section>
      </div>
    </article>`;
}

function authPage(mode, params) {
  setTitle(mode === 'login' ? 'Sign in' : 'Create account');
  const next = params.get('next') || '/';
  const other = mode === 'login'
    ? `New here? <a href="#/signup?next=${encodeURIComponent(next)}">Create an account</a>`
    : `Already have an account? <a href="#/login?next=${encodeURIComponent(next)}">Sign in</a>`;
  app.innerHTML = `<section class="auth">
    <h1>${mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
    <p class="hint">Demo accounts live only in this browser (localStorage). Your password is stored as a salted SHA-256 hash, never in plain text. <a href="#/about">Why?</a></p>
    <form data-action="${mode}" data-next="${esc(next)}">
      <label for="a-user">Username</label><input id="a-user" name="username" autocomplete="username" required pattern="[a-z0-9_]{3,20}" title="3-20 lowercase letters, digits or underscore">
      <label for="a-pass">Password</label><input id="a-pass" name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="8">
      <p class="form-error" role="alert"></p>
      <button type="submit">${mode === 'login' ? 'Sign in' : 'Create account'}</button>
    </form><p>${other}</p>
    <p class="guest-line">${guestButton(next)} <span class="hint">or sign in with username <code>${GUEST_USER}</code> and password <code>${GUEST_PASS}</code> after the first click.</span></p></section>`;
}

function accountPage() {
  const me = store.currentUser();
  if (!me) { location.hash = '#/login?next=/account'; return; }
  setTitle('My ratings');
  const mine = store.myRatings().filter((r) => byId.has(r.titleId));
  app.innerHTML = `<section class="account"><h1>Hi, ${esc(me)}</h1>
    <h2>Your ratings (${mine.length})</h2>
    ${mine.length ? `<ul class="reviews">${mine.map((r) => `<li class="review ${r.verdict}"><div class="rv-head">${ICONS[r.verdict]}<div><b><a href="#/title/${r.titleId}">${esc(byId.get(r.titleId).title)}</a></b><span>${formatDate(r.date.slice(0, 10))}</span></div><span class="rv-tag ${r.verdict}">${r.verdict === 'sahi' ? 'Sahi' : 'Nahi'}</span></div><p>${esc(r.text)}</p></li>`).join('')}</ul>` : '<p class="empty">You have not rated anything yet. <a href="#/browse">Find a title</a>.</p>'}
    <div class="f-actions"><button type="button" data-action="logout">Sign out</button><button type="button" class="btn-danger" data-action="delete-account">Delete account and ratings</button></div></section>`;
}

function aboutPage() {
  setTitle('About');
  const total = TITLES.reduce((n, t) => n + t.critic_reviews.length, 0);
  const certified = TITLES.filter(isCertified).length;
  app.innerHTML = `<section class="about prose">
    <h1>About SahiNahi</h1>
    <p>SahiNahi is an Indian take on review aggregation. Every review of a film or OTT show is either <b class="sahi-text">Sahi</b> (fresh, positive) or <b class="nahi-text">Nahi</b> (rotten, negative). A title's score is the percentage of its reviews that are Sahi.</p>
    <h2>How the scores work</h2>
    <ul>
      <li><b>Critic Sahi%</b>: share of published critic reviews that are Sahi. A critic review is Sahi when the outlet's own rating is at least 3 out of 5 (other scales converted, e.g. 6/10). Reviews without a star rating count as Sahi only if they are clearly positive overall.</li>
      <li><b>Audience Sahi%</b>: share of audience ratings that are Sahi. It updates the moment you rate.</li>
      <li><b>Certified Sahi</b>: ${esc(CERTIFIED_RULE_TEXT.replace(/^Certified Sahi: /, ''))} Titles with fewer reviews never get the badge, however positive they are. Today ${certified} of ${TITLES.length} titles qualify.</li>
      <li>The icon next to a score is green (Sahi) at 60% or above and red (Nahi) below it.</li>
      <li><b>Trending</b> lists titles from the latest two years with the most reviews (critic reviews plus audience ratings), so new ratings move titles up.</li>
    </ul>
    <h2>Where the data comes from</h2>
    <ul>
      <li>${TITLES.length} real titles. Language, release date, genre, director and cast were checked against each title's Wikipedia page (linked on every title page and stored in <code>data/titles.json</code>).</li>
      <li>${total} critic reviews, each a real published review that we opened: outlet, critic, rating (when shown), date and a link. The one-line summaries are our own paraphrase; read the full review at the source. If a review could not be verified it was left out.</li>
      <li>Posters are original SahiNahi cards (title, year, language and a colour gradient). We do not copy or hotlink official posters.</li>
      <li>Demo audience ratings are clearly labelled samples to show how the audience score behaves; they are not real users. Switch them off on any title page and the score is computed from real ratings in this browser only.</li>
    </ul>
    <h2>Accounts in this demo are browser-local</h2>
    <p>SahiNahi is hosted as a static site on GitHub Pages, so there is no server. Sign-up, sign-in and ratings are stored in your browser's localStorage. Passwords are kept as a SHA-256 hash with a random 16-byte salt (Web Crypto API). Your ratings are visible to you in this browser only and are not shared with other visitors.</p>
    <p class="demo-toggle"><label><input type="checkbox" data-action="toggle-demo"${showDemo() ? ' checked' : ''}> Include demo ratings in audience scores</label></p>
    <h2>How a backend would replace it</h2>
    <p>All storage goes through one small module (<code>js/store.js</code>: <code>signUp</code>, <code>logIn</code>, <code>rate</code>, <code>userRatings</code>...). In production those functions would call an API (for example a small Node or Python service with PostgreSQL, or a hosted backend such as Supabase or Firebase) that stores users with a slow password hash (Argon2 or bcrypt), issues HTTP-only session cookies, enforces one rating per user per title, and returns aggregated audience scores to every visitor. The pages and scoring code would not need to change.</p>
    <p><a href="https://github.com/Funero-Blockchain/sahinahi" target="_blank" rel="noopener noreferrer">Source code on GitHub</a></p>
  </section>`;
}

function notFound() {
  setTitle('Not found');
  app.innerHTML = '<section class="prose"><h1>Not found</h1><p>That page does not exist. <a href="#/">Go home</a>.</p></section>';
}

// ---------- router ----------
function renderNav() {
  const me = store.currentUser();
  document.getElementById('nav-user').innerHTML = me
    ? `<a href="#/account" data-testid="nav-account">${esc(me)}</a>`
    : `<a href="#/login" data-testid="nav-login">Sign in</a>`;
}

function render() {
  const { parts, params } = parseHash();
  renderNav();
  const [page, arg] = parts;
  if (!page) homePage();
  else if (page === 'browse') browsePage(params);
  else if (page === 'title') titlePage(decodeURIComponent(arg || ''));
  else if (page === 'login' || page === 'signup') authPage(page, params);
  else if (page === 'account') accountPage();
  else if (page === 'about') aboutPage();
  else notFound();
}

function navigate(hash) {
  if (location.hash === hash) render(); else location.hash = hash;
}

// ---------- events ----------
document.addEventListener('submit', async (e) => {
  const form = e.target;
  const action = form.dataset.action;
  if (!action) return;
  e.preventDefault();
  const data = new FormData(form);
  const err = form.querySelector('.form-error');
  try {
    if (action === 'search') {
      navigate(`#/browse?q=${encodeURIComponent(data.get('q') || '')}`);
    } else if (action === 'filter') {
      const p = new URLSearchParams();
      for (const k of ['q', 'lang', 'genre', 'type', 'sort']) if (data.get(k)) p.set(k, data.get(k));
      if (data.get('cert')) p.set('cert', '1');
      navigate(`#/browse?${p}`);
    } else if (action === 'login' || action === 'signup') {
      const fn = action === 'login' ? store.logIn : store.signUp;
      await fn(data.get('username'), data.get('password'));
      navigate('#' + (form.dataset.next || '/'));
    } else if (action === 'rate') {
      store.rate(form.dataset.id, data.get('verdict'), data.get('text'));
      render();
      document.querySelector('[data-testid="audience-score"]')?.classList.add('flash');
    }
  } catch (ex) {
    if (err) err.textContent = ex.message; else alert(ex.message);
  }
});

// Filters apply immediately when a select or checkbox changes (the Apply button is for keyboard users).
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.action === 'toggle-demo') {
    localStorage.setItem(KEY_SHOW_DEMO, el.checked ? 'on' : 'off');
    render();
    return;
  }
  const form = el.closest('form[data-action="filter"]');
  if (form && el.name !== 'q') form.requestSubmit();
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el || el.tagName === 'FORM' || el.type === 'checkbox') return;
  const action = el.dataset.action;
  if (action === 'logout') { store.logOut(); navigate('#/'); }
  else if (action === 'delete-account') {
    if (confirm('Delete your account and all your ratings from this browser?')) { store.deleteAccount(); navigate('#/'); }
  } else if (action === 'guest') {
    const next = el.dataset.next || '/';
    store.logIn(GUEST_USER, GUEST_PASS)
      .catch(() => store.signUp(GUEST_USER, GUEST_PASS))
      .then(() => navigate('#' + next))
      .catch((ex) => {
        const err = el.closest('section, .rate-box')?.querySelector('.form-error');
        if (err) err.textContent = ex.message; else alert(ex.message);
      });
  } else if (action === 'unrate') {
    store.removeRating(el.closest('form').dataset.id); render();
  }
});

window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
// Another tab signed in or rated: re-render so scores stay in sync.
window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('sahinahi.')) render(); });

async function boot() {
  try {
    const [titles, demo] = await Promise.all([
      fetch('data/titles.json').then((r) => r.json()),
      fetch('data/demo-audience.json').then((r) => r.json()),
    ]);
    TITLES = titles.titles;
    DEMO = demo.ratings;
    for (const t of TITLES) byId.set(t.id, t);
    render();
  } catch (ex) {
    app.innerHTML = `<p class="empty">Could not load the title data (${esc(ex.message)}).</p>`;
  }
}
boot();
