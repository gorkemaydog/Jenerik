// Çevrim içi özellikler: isim alma, kurtarma koduyla giriş, puan gönderme, liderlik tablosu.
// Supabase'in REST arayüzü (RPC) doğrudan fetch ile çağrılır; ek kütüphane yok.

import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=10';

export const onlineEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);

const PLAYER_KEY = 'jenerik.player.v1';

const MESSAGES = {
  name_taken: 'Bu isim alınmış. Başka bir isim dene.',
  name_length: 'İsim 3 ile 20 karakter arasında olmalı.',
  name_chars: 'İsimde yalnızca harf, rakam, boşluk, nokta, tire ve alt çizgi olabilir.',
  name_bad: 'Bu isim uygun değil. Küfür ya da argo içermeyen bir isim seç.',
  invalid_code: 'Bu kurtarma kodu hiçbir isimle eşleşmedi.',
  invalid_score: 'Puan kaydedilemedi.',
  rate_limited: 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.',
};

export class OnlineError extends Error {}

async function rpc(fn, args = {}) {
  const headers = { 'Content-Type': 'application/json', apikey: SUPABASE_KEY };
  // Eski tip "anon" anahtarı bir JWT'dir ve Authorization başlığında da gönderilir.
  if (!SUPABASE_KEY.startsWith('sb_')) headers.Authorization = `Bearer ${SUPABASE_KEY}`;

  let res;
  try {
    res = await fetch(`${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args),
    });
  } catch {
    throw new OnlineError('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const key = data && data.message;
    throw new OnlineError(MESSAGES[key] || 'Sunucu bir hata döndürdü. Biraz sonra tekrar dene.');
  }
  return data;
}

export function formatCode(code) {
  return code.toUpperCase().replace(/[^0-9A-F]/g, '').replace(/(.{4})(?=.)/g, '$1-');
}

export function getPlayer() {
  try {
    const p = JSON.parse(localStorage.getItem(PLAYER_KEY));
    return p && p.name && p.code ? p : null;
  } catch {
    return null;
  }
}

function savePlayer(player) {
  localStorage.setItem(PLAYER_KEY, JSON.stringify(player));
}

export function logout() {
  localStorage.removeItem(PLAYER_KEY);
}

export async function register(name) {
  const r = await rpc('register_player', { p_name: name });
  const player = { name: r.name, code: r.code };
  savePlayer(player);
  return player;
}

export async function login(code) {
  const clean = code.toUpperCase().replace(/[^0-9A-F]/g, '');
  if (clean.length !== 16) throw new OnlineError('Kurtarma kodu 16 karakter olmalı (ör. 1A2B-3C4D-5E6F-7A8B).');
  const r = await rpc('login_player', { p_code: clean });
  if (r.error) throw new OnlineError(MESSAGES[r.error] || MESSAGES.invalid_code);
  const player = { name: r.name, code: clean };
  savePlayer(player);
  return player;
}

export async function summary() {
  const p = getPlayer();
  if (!p) return null;
  return rpc('player_summary', { p_code: p.code });
}

export async function submitScore(episodeId, { score, correct, total }) {
  const p = getPlayer();
  if (!p) return null;
  return rpc('submit_score', { p_code: p.code, p_episode: episodeId, p_score: score, p_correct: correct, p_total: total });
}

export async function leaderboard(limit = 50) {
  return rpc('get_leaderboard', { p_limit: limit });
}
