// Cevap kontrolü: büyük/küçük harf, Türkçe karakter ve küçük yazım hatalarına toleranslı.

const FOLD = {
  'ı': 'i', 'ş': 's', 'ç': 'c', 'ö': 'o', 'ü': 'u', 'ğ': 'g',
};

export function normalize(text) {
  let t = String(text).toLocaleLowerCase('tr');
  t = t.replace(/[ışçöüğ]/g, (c) => FOLD[c]);
  // Diğer aksanlar (é, â, ñ ...) temel harfe iner
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, '');
  t = t.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/^(the|a|an) /, '');
  return t.replace(/ /g, '');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(
        prev[j] + 1,
        prev[j - 1] + 1,
        diag + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      diag = tmp;
    }
  }
  return prev[b.length];
}

function tolerance(length) {
  if (length >= 10) return 2;
  if (length >= 5) return 1;
  return 0;
}

export function isCorrect(input, answers) {
  const given = normalize(input);
  if (!given) return false;
  return answers.some((answer) => {
    const expected = normalize(answer);
    return levenshtein(given, expected) <= tolerance(expected.length);
  });
}
