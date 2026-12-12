// Cevap kontrolü: büyük/küçük harf, Türkçe karakter, boşluk, rakam/yazı ve küçük yazım hatalarına toleranslı.
// Ayrıca cevabın ayırt edici tek bir kelimesi de kabul edilir ("Uçan halı" için "halı",
// "Alfredo Linguini" için "Alfredo"); ama sorunun içinde zaten geçen kelimeler sayılmaz.

const FOLD = { 'ı': 'i', 'ş': 's', 'ç': 'c', 'ö': 'o', 'ü': 'u', 'ğ': 'g' };

const UNITS = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9 };
const TENS = { on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };

// Tek kelime olarak kabul edilmeyecek kadar genel sözcükler.
const STOP = new Set([
  'the', 'and', 'of', 'ile', 've', 'bir', 'film', 'filmi', 'adam', 'kadin', 'kiz', 'oglan',
  'buyuk', 'kucuk', 'yeni', 'eski', 'kara', 'beyaz', 'mavi', 'kirmizi', 'yesil', 'sari',
  'prenses', 'kaptan', 'usta', 'lord', 'bay', 'bayan', 'sahne', 'sahneleri',
  'anne', 'baba', 'aile', 'insan', 'insanlar', 'insanlari', 'guzel', 'dunya', 'renk', 'dans',
  'land', 'hill', 'lost', 'love', 'club', 'drive', 'tiger', 'story', 'hikayesi', 'ucuncu',
  'sayfa', 'makinesi', 'motoru', 'basi', 'kafasi', 'teknigi', 'kulesi', 'plaza', 'yildiz',
  'kalbi', 'dernegi', 'kesik', 'suyu', 'james',
]);

function fold(text) {
  let t = String(text).toLocaleLowerCase('tr');
  t = t.replace(/[ışçöüğ]/g, (c) => FOLD[c]);
  t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); // é, â, ñ ... temel harfe iner
  t = t.replace(/&/g, ' ve ');
  return t.replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// "on beş" → "15", "üç" → "3": yazıyla ve rakamla yazılan sayılar aynı sayılır.
function numbersToDigits(words) {
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w in TENS) {
      const next = words[i + 1];
      if (next in UNITS && UNITS[next] > 0) { out.push(String(TENS[w] + UNITS[next])); i++; } else out.push(String(TENS[w]));
    } else if (w in UNITS) {
      out.push(String(UNITS[w]));
    } else {
      out.push(w);
    }
  }
  return out;
}

function words(text) {
  const t = fold(text);
  if (!t) return [];
  const w = numbersToDigits(t.split(' '));
  if (w.length > 1 && (w[0] === 'the' || w[0] === 'a' || w[0] === 'an')) w.shift();
  return w;
}

export function normalize(text) {
  return words(text).join('');
}

// Sayıları rakama çevirmeden: "ucmaymun" gibi bitişik yazımlar için.
function normalizeRaw(text) {
  const w = fold(text).split(' ').filter(Boolean);
  if (w.length > 1 && (w[0] === 'the' || w[0] === 'a' || w[0] === 'an')) w.shift();
  return w.join('');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// Kaç harf hata kabul edilir: 1-4 harf → 0, 5-9 harf → 1, 10+ harf → 2.
function tolerance(length) {
  if (length >= 10) return 2;
  if (length >= 5) return 1;
  return 0;
}

// Tek kelimeyle eşleşmede daha sıkı: 7+ harfte 1 hata, daha kısalarda tam eşleşme.
function keyTolerance(length) {
  return length >= 7 ? 1 : 0;
}

// Yazım hatası toleransı yalnızca harflere uygulanır; rakamlar ("Üç Renk" → "3renk") tam tutmalı.
function close(given, expected, tol = tolerance) {
  const digits = (t) => t.replace(/\D/g, '');
  if (digits(given) !== digits(expected)) return false;
  return levenshtein(given, expected) <= tol(expected.replace(/\d/g, '').length);
}

// Cevabın tek başına kabul edilebilecek kelimeleri.
export function keyWords(answers, questionText = '') {
  const inQuestion = new Set(words(questionText));
  const keys = new Set();
  answers.forEach((a) => {
    const w = words(a);
    if (w.length < 2) return; // tek kelimelik cevap zaten tam karşılaştırılıyor
    // Yalnızca ilk kelime tek başına geçer ("Mary Poppins" → "mary"; "poppins" ya da "İtalyan İşi" → "işi" geçmez).
    const x = w[0];
    if (x.length >= 4 && !/^\d+$/.test(x) && !STOP.has(x) && !inQuestion.has(x)) keys.add(x);
  });
  return [...keys];
}

// Yazılan cevap sorunun harfiyle başlamalı ("Uçan halı" için "uçan" olur, "halı" olmaz).
// Rakamla başlayan cevap, resmi cevap da aynı sayıyla başlıyorsa geçer ("3" = "Üç").
function startsWithLetter(input, letter, firstAnswer) {
  const raw = normalizeRaw(input);
  if (raw.startsWith(fold(letter))) return true;
  const first = words(input)[0] || '';
  return /^\d+$/.test(first) && words(firstAnswer)[0] === first;
}

// q: soru nesnesi ({ letter, answers, question, exact }) ya da sadece cevap listesi.
export function isCorrect(input, q) {
  const answers = Array.isArray(q) ? q : q.answers;
  const given = normalize(input);
  if (!given) return false;
  if (!Array.isArray(q) && q.letter && !startsWithLetter(input, q.letter, answers[0])) return false;
  const givenRaw = normalizeRaw(input);
  // "exact": true olan sorularda yazım hatası toleransı yok, yalnızca listedeki cevaplar geçer.
  const tol = !Array.isArray(q) && q.exact ? () => 0 : tolerance;
  if (answers.some((a) => close(given, normalize(a), tol) || close(givenRaw, normalizeRaw(a), tol))) return true;
  // Cevabın bir parçası kendiliğinden kabul edilmez ("Portakal suyu" için "portakal" olmaz);
  // kabul edilecek kısa biçimler soruya ayrıca alternatif olarak yazılır ("Mary Poppins" için "Mary").
  return false;
}
