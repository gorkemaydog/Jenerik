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
