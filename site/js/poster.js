// Original poster cards drawn in SVG. These are NOT the official posters: SahiNahi does not
// copy or hotlink copyrighted artwork. Each card shows the title, year, language and type
// over a colour gradient picked from the language and a hash of the title id.
import { hash } from './core.js';

const LANGUAGE_HUES = {
  Hindi: 18, Tamil: 340, Telugu: 268, Malayalam: 150, Kannada: 45, Bengali: 200, Marathi: 300,
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Break a title into at most 4 lines of about `max` characters. */
export function wrapTitle(text, max = 11) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) line = w;
    else if ((line + ' ' + w).length <= max) line += ' ' + w;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  if (lines.length > 4) return [...lines.slice(0, 3), lines.slice(3).join(' ')];
  return lines;
}

export function posterSVG(title) {
  const h = hash(title.id);
  const base = LANGUAGE_HUES[title.language] ?? (h % 360);
  const hue1 = (base + (h % 70) - 35 + 360) % 360;
  const hue2 = (hue1 + 40 + (h % 50)) % 360;
  const year = title.release_date.slice(0, 4);
  const lines = wrapTitle(title.title);
  const longest = Math.max(...lines.map((l) => l.length));
  const size = Math.max(22, Math.min(40, Math.floor(260 / Math.max(longest, 5))));
  const lineH = size * 1.08;
  const startY = 320 - (lines.length - 1) * lineH;
  const gid = `g${h.toString(36)}`;
  const kind = title.type === 'show' ? 'SERIES' : 'FILM';
  // Concentric rings: a simple kolam / rangoli-like motif.
  const rings = [0, 1, 2, 3, 4].map((i) =>
    `<circle cx="${150 + (h % 40) - 20}" cy="${110 + (h % 30)}" r="${26 + i * 22}" fill="none" stroke="#fff" stroke-opacity="${0.22 - i * 0.035}" stroke-width="${i % 2 ? 1 : 2}" stroke-dasharray="${i % 2 ? '2 6' : 'none'}"/>`).join('');
  const text = lines.map((l, i) =>
    `<text x="20" y="${(startY + i * lineH).toFixed(1)}" font-size="${size}" font-weight="800" fill="#fff" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" letter-spacing="-0.5">${esc(l)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450" role="img" aria-label="Poster card for ${esc(title.title)} (${year}, ${esc(title.language)})" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue1} 70% 42%)"/><stop offset="1" stop-color="hsl(${hue2} 65% 16%)"/></linearGradient></defs>
<rect width="300" height="450" fill="url(#${gid})"/>${rings}
<rect x="0" y="390" width="300" height="60" fill="#000" fill-opacity="0.22"/>
<text x="20" y="40" font-size="13" font-weight="700" fill="#fff" fill-opacity="0.85" letter-spacing="3" font-family="system-ui,sans-serif">${kind} · ${year}</text>
${text}
<text x="20" y="${(startY + (lines.length - 1) * lineH + 32).toFixed(1)}" font-size="15" fill="#fff" fill-opacity="0.9" font-family="system-ui,sans-serif">${esc(title.language)}${title.platform ? ' · ' + esc(title.platform) : ''}</text>
<text x="20" y="425" font-size="11" fill="#fff" fill-opacity="0.6" font-family="system-ui,sans-serif">SahiNahi poster card · not the official poster</text>
</svg>`;
}
