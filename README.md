# SahiNahi

**An Indian take on review aggregation.** Every review of an Indian film or OTT show is either **Sahi** (fresh, positive) or **Nahi** (rotten, negative), and a title's score is the percentage of Sahi reviews.

- **Live site:** https://funero-blockchain.github.io/sahinahi/
- **Source:** https://github.com/Funero-Blockchain/sahinahi

## Features

- **Home page** with rows for Trending, New releases, Certified Sahi and OTT shows, plus a search box and language chips.
- **Title pages** show an original poster card, the title, its language(s) and release date (with the platform for OTT shows), genres, director, cast and a synopsis. Each also shows:
  - the **critic Sahi%** and the **audience Sahi%**;
  - the Certified Sahi status, with the reason it applies or not;
  - every critic review, linked to the original.
- **Search** across title, cast, director, language, genre and platform. **Filters** for language (Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali, Marathi), genre, type (movie or OTT show) and Certified-only. Sort by newest, critic %, audience % or A to Z. Filter state lives in the URL, so a filtered view can be shared.
- **User accounts:** sign up, sign in, sign out, and delete your account. Signed-in users rate a title **Sahi or Nahi with a short review** of 10 to 280 characters.
  - Each user has one rating per title and can change or remove it.
  - The audience Sahi% and the review list update immediately.
  - A "My ratings" page lists everything you rated.
- **Certified Sahi badge**, only on titles that meet the rule below.
- **Responsive design** for phones (checked at 390 px) and desktop (checked at 1280 px). Pages are keyboard accessible and announce score changes with aria-live.
- **About page** explaining the scoring, the badge rule, the data sources and the demo limits.

## Scoring rules

| | Rule |
|---|---|
| Critic review verdict | **Sahi** when the outlet's own rating is at least 3/5 (other scales are converted, e.g. 6/10). A review with no star rating is Sahi only if it is clearly positive overall; mixed or negative counts as Nahi. |
| Critic Sahi% | Sahi critic reviews ÷ all critic reviews, rounded |
| Audience Sahi% | Sahi audience ratings ÷ all audience ratings, rounded. Updates the moment a user rates. |
| **Certified Sahi** | **Critic Sahi% ≥ 75 from at least 5 verified critic reviews.** A title with fewer reviews never gets the badge, however positive they are. Example: Amaran is at 75% but has only 4 verified reviews, so it is not certified. |
| Trending | Titles released in the 24 months before the newest title, ranked by review activity (critic reviews plus audience ratings) |

The rule lives in one place, `site/js/core.js` (`CERTIFIED_MIN_PCT`, `CERTIFIED_MIN_REVIEWS`). Tests check the edge cases. With the current data, 8 of the 20 titles qualify.

## Seed data: 20 real titles and 106 real critic reviews

`site/data/titles.json` holds 20 real titles: 17 films (Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali and Marathi) plus 3 Hindi OTT series. They are 12th Fail, Laapataa Ladies, Stree 2, Jawan, Animal, Adipurush, Jailer, Maharaja, Amaran, RRR, Kalki 2898 AD, Manjummel Boys, Aavesham, Bramayugam, Kantara, Aparajito (Bengali), Sairat (Marathi), Panchayat Season 3 (Prime Video), Scam 1992 (SonyLIV) and Heeramandi (Netflix).

- **Facts.** Language, release date, director, cast and genres were checked against each title's Wikipedia page. The page is stored as `source_url` and linked on the title page.
- **Critic reviews.** All 106 are real published reviews, opened and checked on 2026-12-08. Sources include Scroll, Film Companion, The Quint, Rediff, Outlook, The Week, The News Minute, Onmanorama, Gulf News, Khaleej Times, Deccan Chronicle, Pinkvilla, The Wire and Screen International.
  - Each review stores the outlet, the critic's byline, the rating if one is shown, the verdict and its basis (`rating` or `tone`), the date shown on the page, and the URL.
  - The one-sentence summary is our own paraphrase; there are no long quotes. Read the full review at the link.
  - A review was left out if its page could not be opened, or if it had no named critic or no date.
  - Negative and mixed reviews were kept, so the scores reflect the real reception. Adipurush has 0%, Heeramandi 40% and Animal 50%.
- **Posters.** These are original SVG cards drawn by `site/js/poster.js`: title, year, language and a colour gradient. No official artwork is copied or hotlinked.
- **Demo audience ratings.** `site/data/demo-audience.json` holds 3 ratings per title from users named `demo_viewer_*`. They are clearly labelled as demo ratings and contain no real opinions; they exist only so the audience score is not empty on a first visit. Untick "Include demo ratings" on any title page or on the About page to exclude them.

`node tools/validate-data.mjs` checks the data and fails on any problem. It checks the required fields, that languages and genres come from the allowed lists, and that URLs use https. It also checks that each verdict matches its rating under the 3/5 rule, that rated and unrated reviews carry the right basis, and that no review URL appears twice.

## Accounts are browser-local in this demo (honest note)

GitHub Pages serves static files only, so this demo has no server. Accounts and ratings are stored in your browser's `localStorage`:

- The password is never stored. We keep a random 16-byte salt and `SHA-256(salt + password)`, computed with the Web Crypto API.
- Your ratings count toward the audience score **in your browser only**. Other visitors do not see them.
- Clearing site data removes your account.

**How a backend would replace it.** All storage goes through one module, `site/js/store.js`, which provides `signUp`, `logIn`, `logOut`, `rate`, `removeRating`, `userRatings` and `myRatings`. To make accounts real, re-implement those functions as calls to an API, for example:

- a small Node or Python service with PostgreSQL, or a hosted backend such as Supabase or Firebase Auth with Firestore;
- users stored with a slow password hash (Argon2id or bcrypt) and HTTP-only session cookies;
- a `ratings(user_id, title_id, verdict, text, created_at)` table with a unique key on `(user_id, title_id)`;
- aggregated audience scores served to every visitor.

The pages, the scoring code and the tests would not change.

## Run locally

```bash
npm start            # serves site/ on http://localhost:8080 (python3 http.server)
npm test             # data validation + unit tests (node --test, Node 20+)
```

The browser acceptance check runs Playwright against a local or the live site. It covers every acceptance point at 390 px and 1280 px and saves screenshots.

```bash
npm i -D playwright && npx playwright install chromium
node tests/e2e/acceptance.mjs https://funero-blockchain.github.io/sahinahi/ screenshots/
```

## Project layout

```
site/                 static site deployed to GitHub Pages
  index.html          shell: header, <main id="app">, footer
  css/style.css       responsive styles (phone, tablet, desktop)
  js/core.js          pure logic: verdicts, Sahi%, Certified rule, search, filters, trending
  js/store.js         browser-local accounts and ratings (swap for a backend)
  js/poster.js        original SVG poster cards
  js/app.js           hash router and views
  data/titles.json    20 titles with sources and verified critic reviews
  data/demo-audience.json   labelled demo ratings
tools/validate-data.mjs     data checks
tests/                unit and data tests; tests/e2e/acceptance.mjs browser check
.github/workflows/pages.yml test, then deploy to GitHub Pages
```

## Known limits

- Accounts and audience ratings are per browser (see above).
- Some outlets, including The Hindu, Indian Express, NDTV, Times of India and Hindustan Times, could not be opened by our checker. We used no review from them rather than unverified ones. Several titles therefore have 4 to 6 reviews, not dozens.
- Some outlets show only an "updated" date. That is the date we store.

## License

The code is released under the MIT License. The review summaries are our own paraphrases. The reviews themselves belong to their publishers, and the links point to them.
