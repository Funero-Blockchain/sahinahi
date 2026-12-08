// Browser-local accounts and ratings (demo). Everything lives in this browser's localStorage:
// nothing is sent to a server. Passwords are never stored in plain text: we keep a random
// 16-byte salt and SHA-256(salt + password) computed with the Web Crypto API.
// A real deployment would replace this module with calls to a backend (see README).
import { validatePassword, validateReview, validateUsername } from './core.js';

const KEY_USERS = 'sahinahi.users.v1';
const KEY_SESSION = 'sahinahi.session.v1';
const KEY_RATINGS = 'sahinahi.ratings.v1';

function read(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hashPassword(saltHex, password) {
  const data = new TextEncoder().encode(saltHex + ':' + password);
  return toHex(await crypto.subtle.digest('SHA-256', data));
}

export function currentUser() {
  const name = read(KEY_SESSION, null);
  return name && read(KEY_USERS, {})[name] ? name : null;
}

export async function signUp(username, password) {
  const name = String(username || '').trim().toLowerCase();
  const err = validateUsername(name) || validatePassword(password);
  if (err) throw new Error(err);
  const users = read(KEY_USERS, {});
  if (users[name]) throw new Error('That username is already taken in this browser.');
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  users[name] = { salt, hash: await hashPassword(salt, password), created: new Date().toISOString() };
  write(KEY_USERS, users);
  write(KEY_SESSION, name);
  return name;
}

export async function logIn(username, password) {
  const name = String(username || '').trim().toLowerCase();
  const user = read(KEY_USERS, {})[name];
  if (!user || (await hashPassword(user.salt, password || '')) !== user.hash) {
    throw new Error('Wrong username or password.');
  }
  write(KEY_SESSION, name);
  return name;
}

export function logOut() {
  localStorage.removeItem(KEY_SESSION);
}

/** Delete the signed-in account and every rating it made. */
export function deleteAccount() {
  const name = currentUser();
  if (!name) return;
  const users = read(KEY_USERS, {});
  delete users[name];
  write(KEY_USERS, users);
  const ratings = read(KEY_RATINGS, {});
  for (const id of Object.keys(ratings)) delete ratings[id][name];
  write(KEY_RATINGS, ratings);
  logOut();
}

/** Ratings made in this browser for one title: [{user, verdict, text, date}] newest first. */
export function userRatings(titleId) {
  const byUser = read(KEY_RATINGS, {})[titleId] || {};
  return Object.entries(byUser)
    .map(([user, r]) => ({ user, ...r }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function myRating(titleId) {
  const name = currentUser();
  if (!name) return null;
  return (read(KEY_RATINGS, {})[titleId] || {})[name] || null;
}

/** Ratings by the signed-in user across all titles: [{titleId, verdict, text, date}]. */
export function myRatings() {
  const name = currentUser();
  if (!name) return [];
  const all = read(KEY_RATINGS, {});
  return Object.entries(all)
    .filter(([, byUser]) => byUser[name])
    .map(([titleId, byUser]) => ({ titleId, ...byUser[name] }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Save (or replace) the signed-in user's rating for a title. One rating per user per title. */
export function rate(titleId, verdict, text) {
  const name = currentUser();
  if (!name) throw new Error('Sign in to rate.');
  const err = validateReview(verdict, text);
  if (err) throw new Error(err);
  const all = read(KEY_RATINGS, {});
  all[titleId] = all[titleId] || {};
  all[titleId][name] = { verdict, text: String(text).trim(), date: new Date().toISOString() };
  write(KEY_RATINGS, all);
}

export function removeRating(titleId) {
  const name = currentUser();
  if (!name) return;
  const all = read(KEY_RATINGS, {});
  if (all[titleId]) delete all[titleId][name];
  write(KEY_RATINGS, all);
}

export const STORAGE_KEYS = [KEY_USERS, KEY_SESSION, KEY_RATINGS];
