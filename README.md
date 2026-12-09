# SahiNahi

**An Indian take on review aggregation.** Every review of an Indian film or OTT show is either **Sahi** (fresh, positive) or **Nahi** (rotten, negative), and a title's score is the percentage of Sahi reviews.

- **Live site:** https://funero-blockchain.github.io/sahinahi/
- **Source:** https://github.com/Funero-Blockchain/sahinahi
- **Try it in one click:** open any title and press **Try it as guest** (username `guest`, password `sahinahi-guest`), or create your own account.

| Home (desktop) | Title page after rating | Phone |
|---|---|---|
| ![Home page with Trending and New releases](docs/screenshots/home-desktop.png) | ![Homebound: critic and audience Sahi%, Certified Sahi, rating form](docs/screenshots/rated-desktop.png) | ![Amaran on a phone: 75% but Not Certified, only 4 reviews](docs/screenshots/title-phone.png) |

More screenshots: [title page](docs/screenshots/title-desktop.png), [filters](docs/screenshots/browse-filters-desktop.png), [home on a phone](docs/screenshots/home-phone.png).

## Features

- **Home page** with rows for Trending, New releases, Certified Sahi and OTT shows, plus a search box, language chips with title counts, and a live count of titles, critic reviews, outlets and Certified Sahi titles.
- **Title pages** show an original poster card, the title, its language(s) and release date (with the platform for OTT shows), genres, director, cast and a synopsis. Each also shows:
  - the **critic Sahi%** and the **audience Sahi%**;
  - the Certified Sahi status, with the reason it applies or not;
  - every critic review, linked to the original.
- **Search** across title, cast, director, language, genre and platform. **Filters** for language (Hindi, Tamil, Telugu, Malayalam, Kannada, Bengali, Marathi), genre, type (movie or OTT show) and Certified-only. Sort by newest, critic %, audience % or A to Z. Filter state lives in the URL, so a filtered view can be shared.
- **User accounts:** sign up, sign in, sign out, and delete your account. Signed-in users rate a title **Sahi or Nahi with a short review** of 10 to 280 characters.
  - Each user has one rating per title and can change or remove it.
  - The audience Sahi% and the review list update immediately.
  - A "My ratings" page lists everything you rated.
  - A one-click **guest account** lets a reviewer try rating without typing anything.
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

The rule lives in one place, `site/js/core.js` (`CERTIFIED_MIN_PCT`, `CERTIFIED_MIN_REVIEWS`). Tests check the edge cases. With the current data, 14 of the 32 titles qualify.

## Seed data: 32 real titles and 175 real critic reviews

`site/data/titles.json` holds 32 real titles (the brief asks for about 20): 27 films in all seven languages plus 5 OTT series, from 2015 to October 2025.

| Language | Titles |
|---|---|
| Hindi | 12th Fail, Laapataa Ladies, Stree 2, Jawan, Animal, Adipurush, Chhaava, Homebound |
| Hindi OTT series | Panchayat Season 3 and Paatal Lok Season 2 (Prime Video), Scam 1992 (SonyLIV), Heeramandi and Black Warrant (Netflix) |
| Tamil | Jailer, Maharaja, Amaran, Tourist Family |
| Telugu | RRR, Kalki 2898 AD, They Call Him OG |
| Malayalam | Manjummel Boys, Aavesham, Bramayugam, Lokah Chapter 1: Chandra |
| Kannada | Kantara, Kantara: Chapter 1 |
| Bengali | Aparajito, Dostojee, Ajogyo |
| Marathi | Sairat, Court, Sthal |

- **Facts.** Language, release date, director, cast and genres were checked against each title's Wikipedia page. The page is stored as `source_url` and linked on the title page.
- **Critic reviews.** All 175 are real published reviews from 43 outlets, opened and checked on 2026-12-08 (first 20 titles) and 2026-12-09 (12 titles added in v2). Sources include Scroll, Film Companion, The Quint, The Indian Express, The Hindu, The Times of India, Hindustan Times, NDTV, Rediff, Outlook, The Week, The News Minute, Onmanorama, Cinema Express, The Hollywood Reporter India, Variety, Gulf News, Deccan Chronicle, Pinkvilla and The Wire.
  - Each review stores the outlet, the critic's byline, the rating if one is shown, the verdict and its basis (`rating` or `tone`), the date shown on the page, and the URL.
  - The one-sentence summary is our own paraphrase; there are no long quotes. Read the full review at the link.
  - A review was left out if its page could not be opened, or if it had no named critic or no date.
  - Negative and mixed reviews were kept, so the scores reflect the real reception. Adipurush has 0%, They Call Him OG 33%, Heeramandi 40%, and Animal and Chhaava 50%.
  - Four films premiered at festivals before their Indian release (Court at Venice, Sthal at Toronto, Dostojee at London, Homebound at Cannes). Their optional `premiere` field records the festival and date, is shown on the title page, and lets festival reviews count.
- **Posters.** These are original SVG cards drawn by `site/js/poster.js`: title, year, language and a colour gradient. No official artwork is copied or hotlinked.
- **Demo audience ratings.** `site/data/demo-audience.json` holds 3 ratings per title (the number of Sahi ones out of 3 follows the critic score) from users named `demo_viewer_*`. They are clearly labelled as demo ratings and contain no real opinions; they exist only so the audience score is not empty on a first visit. Untick "Include demo ratings" on any title page or on the About page to exclude them.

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
  data/titles.json    32 titles with sources and verified critic reviews
  data/demo-audience.json   labelled demo ratings
tools/validate-data.mjs     data checks
tests/                unit and data tests; tests/e2e/acceptance.mjs browser check
docs/screenshots/     screenshots used in this README
.github/workflows/pages.yml test, then deploy to GitHub Pages
```

## Known limits

- Accounts and audience ratings are per browser (see above).
- Every title has 4 to 6 verified reviews, not dozens. For the first 20 titles our checker could not open The Hindu, Indian Express, NDTV, Times of India or Hindustan Times, so those titles use other outlets. The 12 titles added later do include them. The two NDTV reviews block automated fetches; their byline, date and rating were checked on the Wayback Machine copies that Wikipedia cites.
- Posters are original cards, not official artwork.
- The newest title is from October 2025.
- Some outlets show only an "updated" date. That is the date we store.

## License

The code is released under the MIT License. The review summaries are our own paraphrases. The reviews themselves belong to their publishers, and the links point to them.
