// Tarayıcıda en iyi skorları saklar.

const KEY = 'jenerik.results.v3'; // v3: bölümler 7'ye çıktı ve yeniden numaralandı

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function getResult(episodeId) {
  return readAll()[episodeId] || null;
}

export function saveResult(episodeId, result) {
  const all = readAll();
  const prev = all[episodeId];
  if (!prev || result.score > prev.score) {
    all[episodeId] = { ...result, date: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(all));
    return true; // yeni rekor
  }
  return false;
}

// Sunucudaki puanları (kurtarma koduyla girilen hesaptan) bu tarayıcıya işler.
// Yerelde daha yüksek puan varsa o kalır. Bir şey değiştiyse true döner.
export function mergeResults(list) {
  if (!Array.isArray(list) || !list.length) return false;
  const all = readAll();
  let changed = false;
  list.forEach((r) => {
    if (!r || !r.episode) return;
    const prev = all[r.episode];
    if (!prev || r.score > prev.score) {
      all[r.episode] = { correct: r.correct, total: r.total, score: r.score, date: new Date().toISOString() };
      changed = true;
    }
  });
  if (changed) localStorage.setItem(KEY, JSON.stringify(all));
  return changed;
}
