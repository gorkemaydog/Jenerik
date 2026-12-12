// Ana sayfa: bölüm listesini çizer, seçilen modu bağlantılara ekler.

import { getResult } from './storage.js?v=19';

const container = document.getElementById('episodes');
const MODE_KEY = 'jenerik.mode';

function currentMode() {
  return document.querySelector('input[name="mod"]:checked').value;
}

function fillBest(el, id) {
  const result = getResult(id);
  el.textContent = result ? `En iyi: ${result.correct}/${result.total} · ${result.score} puan` : 'Henüz oynanmadı';
  el.classList.toggle('played', Boolean(result));
}

// Kurtarma koduyla girilince sunucudaki puanlar gelir; biletlerdeki bilgiyi tazele.
document.addEventListener('jenerik:results', () => {
  container.querySelectorAll('.ticket').forEach((a) => fillBest(a.querySelector('.ep-best'), a.dataset.id));
});

function renderEpisodes(episodes) {
  container.replaceChildren();
  // Gösterilen numara sitedeki sıradır; dosya numarası (ep.id) puanların bağlı olduğu kalıcı kimliktir.
  episodes.forEach((ep, i) => {
    const a = document.createElement('a');
    a.className = `ticket level-${ep.level}`;
    a.dataset.id = ep.id;

    const main = document.createElement('div');
    main.className = 'ticket-main';

    const num = document.createElement('span');
    num.className = 'ep-num';
    num.textContent = `Bölüm ${i + 1}`;

    const title = document.createElement('strong');
    title.textContent = ep.title;

    const desc = document.createElement('small');
    desc.textContent = ep.description;

    const level = document.createElement('span');
    level.className = 'level';
    const stars = document.createElement('span');
    stars.className = 'stars';
    stars.setAttribute('aria-hidden', 'true');
    stars.textContent = `${'★'.repeat(ep.level)}${'☆'.repeat(Math.max(0, 7 - ep.level))}`;
    level.append(stars, ep.levelName);

    const best = document.createElement('span');
    best.className = 'ep-best';
    fillBest(best, ep.id);

    main.append(num, title, desc, level, best);

    const stub = document.createElement('div');
    stub.className = 'ticket-stub';
    const label = document.createElement('span');
    label.textContent = 'Seans';
    const n = document.createElement('b');
    n.textContent = i + 1;
    stub.append(label, n);

    a.append(main, stub);
    container.appendChild(a);
  });
  updateLinks();
}

function updateLinks() {
  const mode = currentMode();
  container.querySelectorAll('.ticket').forEach((a) => {
    a.href = mode === 'ikili' ? `duel.html?bolum=${a.dataset.id}` : `play.html?bolum=${a.dataset.id}&mod=${mode}`;
  });
}

const saved = localStorage.getItem(MODE_KEY);
if (saved) {
  const radio = document.querySelector(`input[name="mod"][value="${saved}"]`);
  if (radio) radio.checked = true;
}
document.querySelectorAll('input[name="mod"]').forEach((r) => {
  r.addEventListener('change', () => {
    localStorage.setItem(MODE_KEY, currentMode());
    updateLinks();
    showModeHint(true);
  });
});

const MODE_NAMES = { tek: 'Tek oyuncu', sunucu: 'Sunucu modu', ikili: 'Düello' };

// Mod seçilince hangi modda oynanacağını biletlerin üstünde göster ve biletlere kaydır.
function showModeHint(scroll) {
  const hint = document.getElementById('mode-hint');
  hint.textContent = `${MODE_NAMES[currentMode()]} seçildi. Başlamak için aşağıdan bir bilet seç.`;
  hint.hidden = false;
  if (scroll) document.getElementById('episodes-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
if (saved) showModeHint(false);

fetch('data/episodes/index.json', { cache: 'no-cache' })
  .then((r) => r.json())
  .then(renderEpisodes)
  .catch(() => {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Bölümler yüklenemedi. Sayfayı yenilemeyi dene.';
    container.replaceChildren(p);
  });
