// Browser acceptance check against a running SahiNahi site (local or the live URL).
// Usage: npm i -D playwright && npx playwright install chromium
//        node tests/e2e/acceptance.mjs https://funero-blockchain.github.io/sahinahi/ [screenshot-dir]
// Each acceptance point of the task is checked at 390 px (phone) and 1280 px (desktop).
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = (process.argv[2] || 'http://127.0.0.1:8080/').replace(/\/?$/, '/');
const shots = process.argv[3] || '';
if (shots) await mkdir(shots, { recursive: true });

const data = await (await fetch(base + 'data/titles.json')).json();
const titles = data.titles;
const qualifies = (t) => {
  const n = t.critic_reviews.length;
  const pct = Math.round((100 * t.critic_reviews.filter((r) => r.verdict === 'sahi').length) / n);
  return n >= 5 && pct >= 75;
};

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) failures++; };

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
for (const width of [390, 1280]) {
  const tag = `[${width}px]`;
  const ctx = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 800 }, deviceScaleFactor: width < 500 ? 2 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}-${width}.png`, fullPage: true }); };
  const go = async (hash) => { await page.goto(base + hash); await page.waitForSelector('#app .card, #app .title-page, #app .about, #app .auth, #app .account, #app .empty'); };
  const noOverflow = async (what) => {
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    check(sw <= width, `${tag} ${what}: no horizontal scroll (scrollWidth ${sw})`);
  };

  // 1. Live site lists the seeded titles
  await go('#/');
  check(await page.locator('.row').count() >= 3, `${tag} home shows trending / new releases / certified rows`);
  check((await page.locator('.row h2').allTextContents()).join('|').includes('New releases'), `${tag} home has New releases`);
  const newest = titles.map((t) => t.release_date).sort().at(-1);
  const firstNew = await page.locator('.row', { hasText: 'New releases' }).locator('.card h3').first().innerText();
  check(titles.some((t) => t.title === firstNew && t.release_date === newest), `${tag} New releases starts with the newest title (${firstNew}, ${newest})`);
  const stats = await page.locator('[data-testid=stats]').innerText();
  const reviewTotal = titles.reduce((n, t) => n + t.critic_reviews.length, 0);
  check(stats.includes(`${titles.length} titles`) && stats.includes(`${reviewTotal} real critic reviews`), `${tag} home stats line: ${stats}`);
  await noOverflow('home');
  await shot('home');
  await go('#/browse');
  const cards = await page.locator('.grid .card').count();
  check(cards === titles.length, `${tag} browse lists all ${titles.length} seeded titles (saw ${cards})`);
  await noOverflow('browse');

  // 2. Title page shows details and both percentages
  const sample = titles.find((t) => t.id === 'amaran') || titles[0];
  await go(`#/title/${sample.id}`);
  const text = await page.locator('.title-page').innerText();
  check(text.includes(sample.title) && text.includes(sample.cast[0]) && text.includes(sample.language), `${tag} title page shows title, cast and language`);
  check(/\d+%/.test(await page.locator('[data-testid=critic-score] b').innerText()), `${tag} critic Sahi% shown`);
  check(/\d+%/.test(await page.locator('[data-testid=audience-score] b').innerText()), `${tag} audience Sahi% shown`);
  check(await page.locator('.title-page .poster svg').count() === 1, `${tag} poster card shown`);
  check(await page.locator('[data-testid=release-date]').innerText() !== '', `${tag} release date shown`);
  await noOverflow('title page');
  await shot('title');

  // 3. Users can sign up, rate, and the audience score updates
  const user = `tester_${width}`;
  await go(`#/signup?next=/title/${sample.id}`);
  await page.fill('#a-user', user);
  await page.fill('#a-pass', 'correct horse 1');
  await page.click('.auth button[type=submit]');
  await page.waitForSelector('form.rate-box');
  const before = await page.locator('[data-testid=audience-score]').innerText();
  const beforeCount = Number(before.match(/of (\d+) ratings/)?.[1] || 0);
  await page.click('label[for=v-nahi]');
  await page.fill('#rv-text', 'Testing the rating flow: this is a Nahi from the e2e check.');
  await shot('rate-form');
  await page.click('form.rate-box button[type=submit]');
  await page.waitForFunction((n) => document.querySelector('[data-testid=audience-score]').innerText.includes(`of ${n + 1} ratings`), beforeCount);
  const after = await page.locator('[data-testid=audience-score]').innerText();
  check(before !== after, `${tag} audience score updated after rating (${before.split('\n')[0]} -> ${after.split('\n')[0]})`);
  check((await page.locator('.review', { hasText: `${user} (you)` }).count()) === 1, `${tag} my review is listed`);
  await page.click('label[for=v-sahi]');
  await page.click('form.rate-box button[type=submit]');
  await page.waitForFunction(() => document.querySelector('#v-sahi').checked);
  const afterSahi = await page.locator('[data-testid=audience-score] b').innerText();
  check(afterSahi !== after.split('\n')[0], `${tag} changing my vote to Sahi moves the score again (${afterSahi})`);
  await shot('rated');
  // persists across reload and sign-out / sign-in with the hashed password
  await page.reload();
  await page.waitForSelector('[data-testid=audience-score]');
  check((await page.locator('[data-testid=audience-score] b').innerText()) === afterSahi, `${tag} rating persists after reload`);
  await go('#/account');
  await page.click('[data-action=logout]');
  await go('#/login');
  await page.fill('#a-user', user);
  await page.fill('#a-pass', 'wrong password');
  await page.click('.auth button[type=submit]');
  await page.waitForSelector('.form-error:not(:empty)');
  check(true, `${tag} wrong password is rejected`);
  await page.fill('#a-pass', 'correct horse 1');
  await page.click('.auth button[type=submit]');
  await page.waitForSelector('[data-testid=nav-account]');
  check(true, `${tag} sign in again works`);
  const stored = await page.evaluate(() => localStorage.getItem('sahinahi.users.v1'));
  check(!stored.includes('correct horse'), `${tag} password is not stored in plain text`);
  // one-click guest account (for reviewers): signs up the first time, signs in after that
  await go('#/account');
  await page.click('[data-action=logout]');
  await go(`#/title/${sample.id}`);
  await page.click('[data-testid=guest-login]');
  await page.waitForSelector('form.rate-box');
  check((await page.locator('[data-testid=nav-account]').innerText()) === 'guest', `${tag} guest button signs in as guest and opens the rating form`);

  // 4. Search and filters
  await go('#/browse?q=prabhas');
  const found = await page.locator('.grid .card h3').allTextContents();
  const expectedPrabhas = titles.filter((t) => t.cast.some((c) => /prabhas/i.test(c))).map((t) => t.title);
  check(found.includes('Kalki 2898 AD') && found.includes('Adipurush') && JSON.stringify(found.sort()) === JSON.stringify(expectedPrabhas.sort()),
    `${tag} search "prabhas" finds exactly the titles he stars in (${found.join(', ')})`);
  await go('#/browse');
  await page.selectOption('#f-lang', 'Malayalam');
  await page.waitForFunction(() => location.hash.includes('lang=Malayalam'));
  await page.waitForSelector('.grid .card');
  const mal = await page.locator('.grid .card').count();
  const expectedMal = titles.filter((t) => t.languages.includes('Malayalam')).length;
  check(mal === expectedMal, `${tag} language filter Malayalam shows ${mal} (expected ${expectedMal})`);
  await page.selectOption('#f-genre', 'Horror');
  await page.waitForFunction(() => location.hash.includes('genre=Horror'));
  const both = await page.locator('.grid .card h3').allTextContents();
  const expectedBoth = titles.filter((t) => t.languages.includes('Malayalam') && t.genres.includes('Horror')).map((t) => t.title);
  check(JSON.stringify(both.sort()) === JSON.stringify(expectedBoth.sort()), `${tag} language + genre filter: ${both.join(', ')}`);
  await shot('filters');
  await go('#/browse?type=show');
  check(await page.locator('.grid .card').count() === titles.filter((t) => t.type === 'show').length, `${tag} type filter shows only OTT shows`);
  await go('#/browse?q=zzzz-no-such-title');
  check(await page.locator('.empty').count() === 1, `${tag} empty search shows a helpful message`);

  // 5. Badge only on qualifying titles
  await go('#/browse');
  let wrong = 0;
  for (const t of titles) {
    const has = await page.locator(`.grid .card[data-id="${t.id}"] [data-testid=certified-badge]`).count();
    if (Boolean(has) !== qualifies(t)) { wrong++; console.log(`   badge mismatch on ${t.id}`); }
  }
  check(wrong === 0, `${tag} Certified Sahi badge appears on exactly the ${titles.filter(qualifies).length} qualifying titles`);
  await go('#/browse?cert=1');
  check(await page.locator('.grid .card').count() === titles.filter(qualifies).length, `${tag} Certified-only filter matches the rule`);
  await go('#/about');
  check((await page.locator('.about').innerText()).includes('75%'), `${tag} About page states the badge rule`);
  await noOverflow('about');
  await shot('about');

  check(errors.length === 0, `${tag} no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
await browser.close();
console.log(failures ? `${failures} check(s) failed` : 'ALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
