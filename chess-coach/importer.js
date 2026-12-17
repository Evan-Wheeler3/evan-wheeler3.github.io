// Gets games from Chess.com's public API or from PGN text, in one shared shape.

const tag = (pgn, name) => pgn.match(new RegExp(`\\[${name} "([^"]*)"\\]`))?.[1] ?? null;
const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

async function idFor(pgn, link) {
  if (/^https?:\/\/(www\.)?chess\.com\/game\/(live|daily)\/\d+\/?$/i.test(link)) return link.replace(/^https?:\/\/(www\.)?/, '').replace(/[^\w.-]+/g, '_');
  const moves = pgn.replace(/\[[^\]]*\]\s*/g, '').replace(/\{[^}]*\}/g, '').replace(/\s+/g, ' ');
  const raw = [tag(pgn, 'White'), tag(pgn, 'Black'), tag(pgn, 'Date'), moves].join('|');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return 'pgn_' + [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function openingName(pgn) {
  const url = tag(pgn, 'ECOUrl');
  if (url) return decodeURIComponent(url.split('/').pop()).replace(/-/g, ' ').replace(/\s*\.{0,3}\d+\..*$/, '').trim();
  return tag(pgn, 'Opening') || tag(pgn, 'ECO');
}

function speed(pgn) {
  const tc = tag(pgn, 'TimeControl');
  if (!tc || tc === '-' ) return null;
  if (tc.includes('/')) return 'daily';
  const [base, inc = 0] = tc.split('+').map(Number);
  const total = base + 40 * inc;
  return total < 180 ? 'bullet' : total < 600 ? 'blitz' : total < 3600 ? 'rapid' : 'classical';
}

async function normalize(pgn, names, source, extra = {}) {
  const white = tag(pgn, 'White'), black = tag(pgn, 'Black'), score = tag(pgn, 'Result');
  const color = names.some((n) => same(n, white)) ? 'w' : names.some((n) => same(n, black)) ? 'b' : null;
  if (names.some(n => same(n, white)) && names.some(n => same(n, black))) return null;
  if (!color || !['1-0', '0-1', '1/2-1/2'].includes(score)) return null;
  const variant = tag(pgn, 'Variant');
  if ((variant && !/^standard$/i.test(variant)) || tag(pgn, 'SetUp') === '1') return null;
  const result = score === '1/2-1/2' ? 'draw' : (score === '1-0') === (color === 'w') ? 'win' : 'loss';
  const date = (tag(pgn, 'UTCDate') || tag(pgn, 'Date') || '').replace(/\./g, '-');
  const link = extra.url || tag(pgn, 'Link') || (/^https?:/.test(tag(pgn, 'Site') || '') ? tag(pgn, 'Site') : null);
  return {
    id: await idFor(pgn, link), source, url: link,
    played_at: extra.played_at || Date.parse(`${date}T${tag(pgn, 'UTCTime') || '12:00:00'}Z`) || 0,
    time_class: extra.time_class || speed(pgn), white, black,
    white_elo: Number(tag(pgn, 'WhiteElo')) || null, black_elo: Number(tag(pgn, 'BlackElo')) || null,
    color, result, opening: openingName(pgn), pgn,
  };
}

// Newest first. Stops at `limit` games, or once a whole month is already stored.
export async function fromChessCom(username, { limit, timeClasses, known, full = true }, onProgress = () => {}) {
  const user = encodeURIComponent(username.trim().toLowerCase());
  const get = async (url) => {
    // Chess.com now and then answers without the header browsers need, so try a few times.
    let res;
    for (let n = 0; !res; n++) {
      try { res = await fetch(url, n ? { cache: 'reload' } : {}); } catch (err) {
        if (n === 3) throw err;
        await new Promise((done) => setTimeout(done, 700 * 2 ** n));
      }
    }
    if (res.status === 404) throw new Error(`Chess.com has no player called "${username}".`);
    if (res.status === 429) throw new Error('Chess.com asked us to slow down. Try again in a minute.');
    if (!res.ok) throw new Error(`Chess.com returned an error (${res.status}).`);
    return res.json();
  };
  const { archives } = await get(`https://api.chess.com/pub/player/${user}/games/archives`);
  const found = [];
  let seen = 0;
  let missed = 0;
  for (const url of archives.reverse()) {
    if (seen >= limit) break;
    let games;
    try { ({ games } = await get(url)); } catch (err) { if (++missed === 3) throw err; continue; }
    const wanted = games.filter((g) => g.rules === 'chess' && g.pgn && timeClasses.includes(g.time_class)).sort((a, b) => b.end_time - a.end_time);
    let fresh = 0;
    for (const g of wanted) {
      if (seen >= limit) break;
      const n = await normalize(g.pgn, [username], 'chess.com', { url: g.url, played_at: g.end_time * 1000, time_class: g.time_class });
      if (!n) continue;
      seen++;
      if (!known.has(n.id)) { found.push(n); fresh++; }
    }
    onProgress(found.length);
    if (!full && wanted.length && !fresh) break;
  }
  return { found, missed };
}

export async function fromPgn(text, names) {
  const chunks = text.replace(/\r/g, '').replace(/^﻿/, '').split(/\n(?=\[Event )/).map((s) => s.trim()).filter((s) => s.startsWith('['));
  let who = names.filter(Boolean);
  const players = chunks.flatMap((c) => [tag(c, 'White'), tag(c, 'Black')]);
  if (!players.some((p) => who.some((n) => same(n, p)))) {
    // Nobody we know: whoever appears in most of the games is you.
    const count = Object.create(null);
    for (const p of players) if (p) count[p] = (count[p] || 0) + 1;
    const [name, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || [];
    who = name && Object.values(count).filter(v => v === n).length === 1 && n >= 2 && n > chunks.length / 2 ? [name] : [];
  }
  const games = (await Promise.all(chunks.map((c) => normalize(c, who, 'pgn')))).filter(Boolean);
  return { games, skipped: chunks.length - games.length, total: chunks.length, detected: who[0] || null };
}

