// Düello ekranı: aynı ekranda iki oyuncu, tek çark, sırayla harf, kapma hakkı.

import { SITE_NAME } from './config.js';
import { DuelGame } from './duel-game.js';
import { createWheel } from './wheel.js';
import { isCorrect } from './answer-check.js';

const $ = (id) => document.getElementById(id);
const NAMES_KEY = 'jenerik.duel.names.v1';
const TURN_SEC = 30;
const STEAL_SEC = 15;

const params = new URLSearchParams(location.search);
const episodeId = /^\d{3}$/.test(params.get('bolum') || '') ? params.get('bolum') : '001';

let game;
let wheel;
let timerId = null;
let nextEpisodeId = null;

function formatTime(sec) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function cleanName(value, fallback) {
  const v = value.replace(/\s+/g, ' ').trim().slice(0, 16);
  return v || fallback;
}

function loadNames() {
  try {
    const n = JSON.parse(localStorage.getItem(NAMES_KEY));
    if (Array.isArray(n) && n.length === 2) return n.map((x) => String(x).slice(0, 16));
  } catch { /* yok say */ }
  return ['', ''];
}

function render() {
  wheel.update(game.cellClasses(), game.current, game.finished);
  $('timer').textContent = formatTime(game.timeLeft);
  $('timer').classList.toggle('low', game.timeLeft <= 5 && !game.finished);
  $('s1').textContent = game.scores[0];
  $('s2').textContent = game.scores[1];
  if (game.finished) return;

  const p = game.active;
  const cls = `p${p + 1}`;
  const name = game.names[p];
  const turn = $('turn');
  turn.className = `turn ${cls}${game.phase === 'steal' ? ' steal' : ''}`;
  turn.textContent = game.phase === 'steal' ? `Kapma şansı: ${name}` : `Sıra: ${name}`;
  $('phase-label').textContent = game.phase === 'steal' ? 'KAPMA SÜRESİ' : 'HAMLE SÜRESİ';
  $('answer-input').placeholder = `${name}, cevabını yaz…`;

  const q = game.question;
  $('badge').textContent = q.letter;
  $('question').textContent = q.question;
  const card = $('q-card');
  card.className = `q-card ${cls}`;
  void card.offsetWidth; // animasyonu yeniden başlat
  card.classList.add('enter');
}

function feedback(kind, text) {
  const f = $('feedback');
  f.className = `feedback ${kind}`;
  f.textContent = text;
}

// Motorun döndürdüğü olaya göre oyunculara ne olduğunu anlat.
function describe(ev) {
  if (!ev) return;
  const q = game.questions[ev.index];
  const who = (p) => game.names[p];
  if (ev.type === 'correct') {
    feedback('ok', ev.stolen ? `✓ ${who(ev.player)} kaptı! ${q.answers[0]}` : `✓ Doğru, ${who(ev.player)}! ${q.answers[0]}`);
  } else if (ev.type === 'steal') {
    const why = { wrong: 'bilemedi', pass: 'pas dedi', timeout: 'süresi doldu' }[ev.reason];
    feedback('pas', `${who(ev.from)} ${why}. ${who(ev.to)}, harfi kapmak için ${STEAL_SEC} saniyen var!`);
  } else if (ev.type === 'missed') {
    feedback('bad', `Kimse bilemedi. Cevap: ${q.answers[0]} (${q.film})`);
  }
}

function act(ev) {
  describe(ev);
  render();
  if (game.finished) endGame();
  else $('answer-input').focus();
}

function startGame(e) {
  e.preventDefault();
  const names = [cleanName($('name1').value, '1. Oyuncu'), cleanName($('name2').value, '2. Oyuncu')];
  if (names[0].toLocaleLowerCase('tr') === names[1].toLocaleLowerCase('tr')) {
    names[0] += ' (Mavi)';
    names[1] += ' (Turuncu)';
  }
  localStorage.setItem(NAMES_KEY, JSON.stringify(names));
  game.names = names;
  $('n1').textContent = names[0];
  $('n2').textContent = names[1];

  $('start-overlay').hidden = true;
  timerId = setInterval(() => {
    const ev = game.tick();
    if (ev) act(ev);
    else render();
  }, 1000);
  render();
  $('answer-input').focus();
}

function endGame() {
  clearInterval(timerId);
  timerId = -1;
  game.finish();
  render();

  const [a, b] = game.names;
  const w = game.winner;
  $('r-title').textContent = w === null ? 'Berabere!' : `${game.names[w]} kazandı!`;
  $('r-title').className = w === null ? '' : `p${w + 1}`;
  $('r-s1').textContent = game.scores[0];
  $('r-s2').textContent = game.scores[1];
  const steals = [0, 1].map((p) => game.status.filter((s, i) => game.stolen[i] && s === `p${p + 1}`).length);
  const nobody = game.status.filter((s) => s === 'wrong').length;
  const unplayed = game.status.filter((s) => s === 'pending').length;
  const parts = [`${a}: ${game.scores[0]} harf (${steals[0]} kapma)`, `${b}: ${game.scores[1]} harf (${steals[1]} kapma)`];
  if (nobody) parts.push(`${nobody} harfi kimse bilemedi`);
  if (unplayed) parts.push(`${unplayed} harf oynanmadı`);
  $('r-summary').textContent = parts.join(' · ');

  const list = $('r-list');
  list.replaceChildren();
  game.questions.forEach((q, i) => {
    const s = game.status[i];
    const li = document.createElement('li');
    li.className = s === 'pending' ? 'passed' : s;
    const badge = document.createElement('span');
    badge.className = 'mini-badge';
    badge.textContent = q.letter;
    const body = document.createElement('div');
    const qt = document.createElement('p');
    qt.textContent = q.question;
    const ans = document.createElement('p');
    ans.className = 'ans';
    ans.textContent = q.answers[0];
    const film = document.createElement('span');
    film.className = 'film';
    film.textContent = ` · ${q.film}`;
    ans.appendChild(film);
    const meta = document.createElement('p');
    meta.className = 'who';
    if (s === 'p1' || s === 'p2') {
      const p = s === 'p1' ? 0 : 1;
      meta.textContent = game.stolen[i] ? `${game.names[p]} kaptı` : `${game.names[p]} bildi`;
    } else if (s === 'wrong') {
      meta.textContent = 'Kimse bilemedi';
    } else {
      meta.textContent = 'Oynanmadı';
    }
    body.append(qt, ans, meta);
    game.given[i].forEach((g, p) => {
      if (!g || isCorrect(g, q.answers)) return;
      const gp = document.createElement('p');
      gp.className = 'given';
      gp.textContent = `${game.names[p]}: ${g}`;
      body.appendChild(gp);
    });
    li.append(badge, body);
    list.appendChild(li);
  });

  $('result-overlay').hidden = false;
}

async function share() {
  const text = game.shareText(SITE_NAME);
  try {
    await navigator.clipboard.writeText(text);
    $('share-btn').textContent = 'Kopyalandı!';
  } catch {
    prompt('Sonucu kopyala:', text);
  }
  setTimeout(() => { $('share-btn').textContent = 'Sonucu paylaş'; }, 2000);
}

// Rövanş: aynı sorular bilindiği için sıradaki bölüme geçilir ve köşeler yer değiştirir
// (bu sefer A harfi öbür oyuncuya gelir).
function rematch() {
  localStorage.setItem(NAMES_KEY, JSON.stringify([game.names[1], game.names[0]]));
  location.href = `duel.html?bolum=${nextEpisodeId || episodeId}`;
}

function bindControls() {
  $('start-form').addEventListener('submit', startGame);
  $('answer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (game.finished || timerId === null) return;
    const input = $('answer-input');
    const typed = input.value.trim();
    if (!typed) {
      feedback('hint', 'Önce bir cevap yaz. Bilmiyorsan Pas\'a bas.');
      input.classList.remove('shake');
      void input.offsetWidth;
      input.classList.add('shake');
      input.focus();
      return;
    }
    input.value = '';
    act(game.answer(isCorrect(typed, game.question.answers), typed));
  });
  $('pass-btn').addEventListener('click', () => {
    if (game.finished || timerId === null) return;
    $('answer-input').value = '';
    act(game.pass());
  });
  $('end-btn').addEventListener('click', () => {
    if (timerId !== null && timerId !== -1 && confirm('Düelloyu şimdi bitirmek istiyor musunuz?')) endGame();
  });
  $('share-btn').addEventListener('click', share);
  $('replay-btn').addEventListener('click', rematch);
}

async function findNextEpisode() {
  try {
    const list = await (await fetch('data/episodes/index.json', { cache: 'no-cache' })).json();
    const ids = list.map((e) => e.id);
    const i = ids.indexOf(episodeId);
    nextEpisodeId = i >= 0 && i < ids.length - 1 ? ids[i + 1] : null;
  } catch { nextEpisodeId = null; }
  $('replay-btn').textContent = nextEpisodeId ? `Rövanş: Bölüm ${nextEpisodeId}` : 'Rövanş';
}

async function init() {
  try {
    const res = await fetch(`data/episodes/${episodeId}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    game = new DuelGame(await res.json(), ['1. Oyuncu', '2. Oyuncu'], { turnSec: TURN_SEC, stealSec: STEAL_SEC });
  } catch {
    $('start-title').textContent = 'Bölüm bulunamadı';
    $('start-btn').hidden = true;
    return;
  }

  document.title = `Düello · ${game.episode.title} · ${SITE_NAME}`;
  $('ep-title').textContent = `#${game.episode.id} · ${game.episode.title}`;
  $('start-title').textContent = game.episode.title;
  $('turn-sec').textContent = TURN_SEC;
  $('steal-sec').textContent = STEAL_SEC;
  const [n1, n2] = loadNames();
  $('name1').value = n1;
  $('name2').value = n2;

  wheel = createWheel($('wheel-wrap'), game.questions.map((q) => q.letter));
  $('timer').textContent = formatTime(game.timeLeft);
  wheel.update(game.cellClasses(), game.current, false);
  bindControls();
  findNextEpisode();
  $('name1').focus();
}

init();
