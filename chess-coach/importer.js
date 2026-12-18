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

import {openingFromPgn} from './book.js?v=19';
function openingName(pgn) {
  const known=openingFromPgn(pgn);
  if(known)return known;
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

export const formats = ['bullet','blitz','rapid'];

// Chess.com archives are monthly. Request one at a time and count known games
// toward each quota so repeat visits don't keep importing older games.
export async function fromChessCom(username, {known, full=true, limit=50, previous}, onProgress=()=>{}) {
  const user=username.trim().toLowerCase();
  const base='https://api.chess.com/pub/player/'+encodeURIComponent(user);
  async function get(url) {
    const response=await fetch(url,{cache:'no-cache'});
    if (response.status===429) throw Object.assign(Error('Chess.com asked us to wait. Try again later.'),{slow:true});
    if (response.status===404) throw Error('Check the Chess.com username.');
    if (!response.ok) throw Error('Chess.com returned '+response.status);
    return response.json();
  }
  const {archives}=await get(base+'/games/archives');
  const now=Date.now(), week=now-7*86400000;
  const prior=previous?.user===user ? previous : {};
  const profile={user,ratings:{...prior.ratings},history:{...prior.history},at:now};

  try {
    const stats=await get(base+'/stats');
    profile.ratings={};
    for (const t of formats) {
      const entry=stats['chess_'+t]?.last;
      if (Number.isFinite(entry?.rating)) profile.ratings[t]=entry.rating;
    }
    profile.updated=now;
  } catch(err) { if (err.slow) throw err; profile.updated=prior.updated || 0; }
  const found=[], seen=new Set(), counts={bullet:0,blitz:0,rapid:0};
  const history=new Map();
  for (const t of formats) {
    for(const h of prior.history?.[t] || []) history.set(t+'-'+h.at,{...h,type:t});
  }
  let missed=0;
  for (const url of [...archives].reverse()) {
    // A busy player can reach every quota before the weekly baseline.
    if (formats.every(t=>counts[t]>=limit) && formats.every(t=>!profile.ratings[t] ||
        [...history.values()].some(h=>h.type===t && h.at<=week))) break;
    if (!/^https:\/\/api\.chess\.com\/pub\/player\//i.test(url)) continue;
    let games;
    try { ({games}=await get(url)); }
    catch(err) { if (err.slow || ++missed>=3) throw err; continue; }
    let reachedKnown=false;
    for (const g of games.sort((a,b)=>b.end_time-a.end_time)) {
      const type=g.time_class;
      if (g.rules!=='chess' || !g.pgn || !formats.includes(type)) continue;
      const at=g.end_time*1000;
      const side=[g.white,g.black].find(p=>same(p?.username,user));
      if(g.rated && Number.isFinite(side?.rating)) history.set(type+'-'+at,{type,at,rating:side.rating});
      if (counts[type]>=limit) continue;
      const n=await normalize(g.pgn,[user],'chess.com',{url:g.url,played_at:at,time_class:type});
      if (!n || seen.has(n.id)) continue;
      seen.add(n.id);
      counts[type]++;
      if (known.has(n.id)) reachedKnown=true;
      else found.push(n);
    }
    onProgress(found.length);
    if (!full && reachedKnown) break;

  }
  for (const type of formats) {
    const rows=[...history.values()].filter(r=>r.type===type).sort((a,b)=>b.at-a.at);
    const baseline=rows.find(r=>r.at<=week);
    profile.history[type]=rows.filter(r=>r.at>week || r===baseline);
  }
  return {found,missed,profile};
}

export function weeklyDelta(profile,type,now=Date.now()) {
  const current=profile?.ratings?.[type];
  const baseline=profile?.history?.[type]?.find(r=>r.at<=now-7*86400000);
  return Number.isFinite(current) && baseline ? current-baseline.rating : null;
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

