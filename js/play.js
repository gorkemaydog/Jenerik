// Oyun ekranı: bölümü yükler, motoru arayüze bağlar. İki mod: tek (yazarak) ve sunucu (Doğru/Yanlış/Pas).

import { SITE_NAME } from './config.js?v=19';
import { Game, JOKER_SECONDS } from './game.js?v=19';
import { createWheel } from './wheel.js?v=19';
import { isCorrect } from './answer-check.js?v=19';
import { saveResult } from './storage.js?v=19';
import { onlineEnabled, getPlayer, submitScore } from './online.js?v=19';
import { setupMobileView } from './mobile-view.js?v=19';

const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const episodeId = /^\d{3}$/.test(params.get('bolum') || '') ? params.get('bolum') : '001';
const mode = params.get('mod') === 'sunucu' ? 'sunucu' : 'tek';

let game;
let wheel;
let timerId = null;
let realign = () => {};

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function ruleText(q) {
  return q.rule === 'contains' ? 'içinde geçer' : 'ile başlar';
}

function render() {
  wheel.update(game.status, game.current, game.finished);
  $('timer').textContent = formatTime(game.timeLeft);
  $('timer').classList.toggle('low', game.timeLeft <= 30);
  const c = game.counts;
  $('c-ok').textContent = c.correct;
  $('c-bad').textContent = c.wrong;
  $('c-pas').textContent = c.passed;
  $('m-timer').textContent = formatTime(game.timeLeft);
  $('m-timer').classList.toggle('low', game.timeLeft <= 30);
  $('m-ok').textContent = c.correct;
  $('m-bad').textContent = c.wrong;
  $('m-pas').textContent = c.passed;
  document.querySelectorAll('.joker').forEach((b) => {
    const k = b.dataset.joker;
    const armed = k === 'sans' && game.secondChance === game.current && !game.finished;
    b.disabled = !game.jokers[k] || game.finished;
    b.classList.toggle('used', !game.jokers[k] && !armed);
    b.classList.toggle('armed', armed);
  });
  if (game.finished) return;

  const q = game.question;
  $('badge').textContent = q.letter;
  $('rule-text').textContent = ruleText(q);
  $('question').textContent = q.question;
  $('host-answer').textContent = q.answers[0];
  $('host-film').textContent = q.film;
  const hint = game.hints[game.current];
  $('hint').hidden = !hint;
  $('hint').textContent = hint || '';
  realign();
}

function feedback(kind, text) {
  const f = $('feedback');
  f.className = `feedback ${kind}`;
  f.textContent = text;
}

function act(kind, typed = null) {
  if (game.finished || timerId === null) return;
  const q = game.question;
  if (kind === 'pass') {
    game.pass();
    feedback('pas', `Pas: ${q.letter} harfine tur sonunda döneceğiz.`);
  } else if (kind === 'reveal') {
    game.reveal();
    feedback('reveal', `Cevap: ${q.answers[0]} (${q.film})`);
  } else if (kind === 'correct') {
    game.answer(true, typed);
    feedback('ok', `✓ Doğru! ${q.answers[0]}`);
  } else if (game.answer(false, typed) === 'retry') {
    feedback('pas', 'İkinci Şans işe yaradı: bu cevap yanlış ama bir hakkın daha var.');
  } else {
    feedback('bad', `✗ Yanlış. Doğru cevap: ${q.answers[0]}`);
  }
  render();
  if (game.finished) endGame();
}

function startGame() {
  $('start-overlay').hidden = true;
  timerId = setInterval(() => {
    game.tick();
    render();
    if (game.finished) endGame();
  }, 1000);
  render();
  if (mode === 'tek') $('answer-input').focus();
}

function endGame() {
  clearInterval(timerId);
  timerId = -1;
  game.finish();
  render();

  const c = game.counts;
  const record = saveResult(game.episode.id, { correct: c.correct, total: game.questions.length, score: game.score });

  $('r-score').textContent = game.score;
  const parts = [`${c.correct} doğru`, `${c.wrong} yanlış`];
  if (c.revealed) parts.push(`${c.revealed} cevaba bakıldı`);
  if (c.passed + c.pending) parts.push(`${c.passed + c.pending} boş`);
  $('r-summary').textContent = parts.join(' · ');
  $('r-record').hidden = !record;

  const list = $('r-list');
  list.replaceChildren();
  game.questions.forEach((q, i) => {
    const li = document.createElement('li');
    li.className = game.status[i];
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
    body.append(qt, ans);
    if (game.status[i] === 'wrong' && game.given[i]) {
      const g = document.createElement('p');
      g.className = 'given';
      g.textContent = `Senin cevabın: ${game.given[i]}`;
      body.appendChild(g);
    }
    li.append(badge, body);
    list.appendChild(li);
  });

  $('result-overlay').hidden = false;
  reportOnline();
}

// Tek oyuncu modunda puanı liderlik tablosuna gönder.
async function reportOnline() {
  const box = $('r-online');
  if (!onlineEnabled || mode !== 'tek') return;
  box.hidden = false;
  if (!getPlayer()) {
    box.textContent = 'Puanının liderlik tablosuna yazılması için ana sayfadan bir isim al.';
    return;
  }
  box.textContent = 'Puanın liderlik tablosuna gönderiliyor…';
  const c = game.counts;
  try {
    const r = await submitScore(game.episode.id, { score: game.score, correct: c.correct, total: game.questions.length });
    const rank = r.summary.rank ? ` Genel sıran: #${r.summary.rank} (${r.summary.total} puan).` : '';
    box.textContent = r.improved
      ? `Liderlik tablosuna işlendi.${rank}`
      : `Bu bölümdeki rekorun ${r.previous} puan; tabloda o kalıyor.${rank}`;
  } catch (e) {
    box.textContent = e.message;
  }
}

async function share() {
  const text = game.shareText(SITE_NAME);
  try {
    await navigator.clipboard.writeText(text);
    $('share-btn').textContent = 'Kopyalandı!';
  } catch {
    prompt('Sonucunu kopyala:', text);
  }
  setTimeout(() => { $('share-btn').textContent = 'Sonucu paylaş'; }, 2000);
}

function bindControls() {
  $('answer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('answer-input');
    const typed = input.value.trim();
    if (!typed) {
      feedback('hint', 'Önce bir cevap yaz. Bilmiyorsan Pas\'a bas ya da cevabı gör.');
      input.classList.remove('shake');
      void input.offsetWidth;
      input.classList.add('shake');
      input.focus();
      return;
    }
    input.value = '';
    act(isCorrect(typed, game.question) ? 'correct' : 'wrong', typed);
  });
  $('pass-btn').addEventListener('click', () => {
    $('answer-input').value = '';
    act('pass');
    $('answer-input').focus();
  });

  $('reveal-btn').addEventListener('click', () => {
    $('answer-input').value = '';
    act('reveal');
    $('answer-input').focus();
  });

  document.querySelectorAll('.joker').forEach((b) => b.addEventListener('click', () => {
    if (game.finished || timerId === null || timerId === -1) return;
    const k = b.dataset.joker;
    if (!game.useJoker(k)) return;
    if (k === 'harf') feedback('hint', 'Harf Al: cevabın kalıbı sorunun altında.');
    if (k === 'sure') feedback('hint', `Ek Süre: +${JOKER_SECONDS} saniye eklendi.`);
    if (k === 'sans') feedback('hint', 'İkinci Şans: bu harfte yanlış cevap verirsen bir hakkın daha olacak.');
    render();
    if (mode === 'tek') $('answer-input').focus();
  }));

  $('h-ok').addEventListener('click', () => act('correct'));
  $('h-bad').addEventListener('click', () => act('wrong'));
  $('h-pas').addEventListener('click', () => act('pass'));
  $('h-reveal').addEventListener('click', () => {
    const box = $('host-answer-box');
    box.classList.toggle('concealed');
    $('h-reveal').textContent = box.classList.contains('concealed') ? 'Cevabı göster (G)' : 'Cevabı gizle (G)';
  });

  document.addEventListener('keydown', (e) => {
    if (mode !== 'sunucu' || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLocaleLowerCase('tr');
    if (key === 'd') act('correct');
    else if (key === 'y') act('wrong');
    else if (key === 'p') act('pass');
    else if (key === 'g') $('h-reveal').click();
  });

  $('end-btn').addEventListener('click', () => {
    if (timerId !== null && timerId !== -1 && confirm('Oyunu şimdi bitirmek istiyor musun?')) endGame();
  });
  $('start-btn').addEventListener('click', startGame);
  $('share-btn').addEventListener('click', share);
  $('replay-btn').addEventListener('click', () => location.reload());
}

async function init() {
  document.body.dataset.mode = mode;
  try {
    const res = await fetch(`data/episodes/${episodeId}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const episode = await res.json();
    game = new Game(episode);
  } catch {
    $('start-title').textContent = 'Bölüm bulunamadı';
    $('start-text').textContent = 'Bu bölüm yüklenemedi. Siteyi yerel bir sunucu üzerinden açtığından emin ol (README\'ye bak).';
    $('start-btn').hidden = true;
    return;
  }

  document.title = `${game.episode.title} · ${SITE_NAME}`;
  $('ep-title').textContent = game.episode.title;
  $('mode-label').textContent = mode === 'sunucu' ? 'Sunucu modu' : 'Tek oyuncu';
  $('start-title').textContent = game.episode.title;
  $('start-text').textContent = mode === 'sunucu'
    ? `${game.questions.length} harf, ${formatTime(game.episode.timeLimitSec)} süre. Soruları yüksek sesle oku; yarışmacı cevap verdikçe D (doğru), Y (yanlış) veya P (pas) tuşuna bas. 3 jokerin var: Harf Al, Ek Süre, İkinci Şans.`
    : `${game.questions.length} harf, ${formatTime(game.episode.timeLimitSec)} süre. Cevabı yaz, Enter'a bas. Bilmiyorsan Pas'a bas, tur sonunda o harfe dönersin. Takılırsan 3 jokerin var: Harf Al, Ek Süre, İkinci Şans.`;

  wheel = createWheel($('wheel-wrap'), game.questions.map((q) => q.letter));
  $('timer').textContent = formatTime(game.timeLeft);
  wheel.update(game.status, game.current, false);
  bindControls();
  realign = setupMobileView($('m-status'), $('answer-input'));
}

init();
