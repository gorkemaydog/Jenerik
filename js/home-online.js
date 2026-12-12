// Ana sayfanın çevrim içi kısmı: isim alma / giriş ve liderlik tablosu.

import {
  onlineEnabled, getPlayer, register, login, logout, summary, leaderboard, formatCode,
} from './online.js?v=19';
import { mergeResults } from './storage.js?v=19';

const $ = (id) => document.getElementById(id);

function message(text, kind = 'error') {
  const m = $('player-msg');
  m.textContent = text;
  m.className = `form-msg ${kind}`;
}

function busy(form, on) {
  form.querySelectorAll('button, input').forEach((el) => { el.disabled = on; });
}

async function renderPlayer({ showCode = false } = {}) {
  const player = getPlayer();
  $('player-anon').hidden = Boolean(player);
  $('player-known').hidden = !player;
  if (!player) return;

  $('player-name').textContent = player.name;
  $('player-initial').textContent = player.name.charAt(0).toLocaleUpperCase('tr');
  $('player-code').textContent = formatCode(player.code);
  $('code-box').hidden = !showCode;
  $('toggle-code').textContent = showCode ? 'Kurtarma kodumu gizle' : 'Kurtarma kodumu göster';

  const stats = $('player-stats');
  stats.textContent = '';
  try {
    const s = await summary();
    stats.textContent = s.rank ? `#${s.rank} · ${s.total} puan` : 'Henüz puan yok';
    if (mergeResults(s.scores)) document.dispatchEvent(new Event('jenerik:results'));
  } catch (e) {
    stats.textContent = '';
    if (e.message.includes('eşleşmedi')) {
      logout();
      message('Bu tarayıcıdaki isim kaydı bulunamadı. Lütfen yeniden isim al ya da kodunla gir.');
      renderPlayer();
    }
  }
}

async function renderBoard() {
  const body = $('board-body');
  const me = getPlayer();
  let rows;
  try {
    rows = await leaderboard(50);
  } catch (e) {
    body.replaceChildren();
    const tr = body.insertRow();
    const td = tr.insertCell();
    td.colSpan = 5;
    td.className = 'muted';
    td.textContent = e.message;
    return;
  }
  body.replaceChildren();
  if (!rows.length) {
    const td = body.insertRow().insertCell();
    td.colSpan = 5;
    td.className = 'muted';
    td.textContent = 'Henüz kimse puan almadı. İlk sen ol!';
    return;
  }
  rows.forEach((r) => {
    const tr = body.insertRow();
    if (r.rank <= 3) tr.classList.add(`top-${r.rank}`);
    if (me && r.name === me.name) tr.classList.add('me');
    [r.rank, r.name, r.episodes, r.correct, r.total].forEach((v, i) => {
      const td = tr.insertCell();
      td.textContent = v;
      if (i === 0) td.className = 'rank';
      if (i === 4) td.className = 'pts';
    });
  });
}

function bind() {
  $('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('register-name').value.trim();
    if (!name) return message('Önce bir isim yaz.');
    busy(e.target, true);
    try {
      const p = await register(name);
      message(`Hoş geldin ${p.name}! Kurtarma kodunu aşağıya not et.`, 'ok');
      await renderPlayer({ showCode: true });
    } catch (err) {
      message(err.message);
    } finally {
      busy(e.target, false);
    }
  });

  $('show-login').addEventListener('click', () => {
    $('login-form').hidden = !$('login-form').hidden;
    if (!$('login-form').hidden) $('login-code').focus();
  });

  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    busy(e.target, true);
    try {
      const p = await login($('login-code').value);
      message(`Tekrar hoş geldin ${p.name}!`, 'ok');
      await renderPlayer();
      renderBoard();
    } catch (err) {
      message(err.message);
    } finally {
      busy(e.target, false);
    }
  });

  $('toggle-code').addEventListener('click', () => {
    renderPlayer({ showCode: $('code-box').hidden });
  });

  $('logout-btn').addEventListener('click', () => {
    const p = getPlayer();
    const ok = confirm(
      `Çıkış yapmadan önce kurtarma kodunu not ettiğinden emin ol:\n\n${formatCode(p.code)}\n\n`
      + 'Kod olmadan bu isme bir daha giremezsin. Çıkış yapılsın mı?',
    );
    if (!ok) return;
    logout();
    message('Çıkış yapıldı.', 'ok');
    renderPlayer();
    renderBoard();
  });

  $('board-refresh').addEventListener('click', renderBoard);
}

if (onlineEnabled) {
  $('player-section').hidden = false;
  $('leaderboard-section').hidden = false;
  bind();
  renderPlayer();
  renderBoard();
}
