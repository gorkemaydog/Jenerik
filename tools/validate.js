// İçerik denetleyici: node tools/validate.js
// Her bölümde 28 harf (Ğ hariç) sırayla var mı, her cevap kurala uyuyor mu, alanlar dolu mu, index.json tutarlı mı?

const fs = require('fs');
const path = require('path');

const ALPHABET = ['A', 'B', 'C', 'Ç', 'D', 'E', 'F', 'G', 'H', 'I', 'İ', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P', 'R', 'S', 'Ş', 'T', 'U', 'Ü', 'V', 'Y', 'Z'];
const dir = path.join(__dirname, '..', 'data', 'episodes');
const lower = (s) => s.toLocaleLowerCase('tr');

let errors = 0;
let warnings = 0;
const err = (msg) => { errors++; console.log(`  ✗ ${msg}`); };
const warn = (msg) => { warnings++; console.log(`  ! ${msg}`); };

const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const seenAnswers = new Map(); // cevap -> bölüm/harf
const seenFilms = new Map();

for (const entry of index) {
  const file = path.join(dir, `${entry.id}.json`);
  console.log(`Bölüm ${entry.id} — ${entry.title}`);
  if (!fs.existsSync(file)) { err(`${entry.id}.json bulunamadı`); continue; }

  let ep;
  try { ep = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { err(`JSON hatası: ${e.message}`); continue; }

  if (ep.id !== entry.id) err(`id uyuşmuyor: index ${entry.id}, dosya ${ep.id}`);
  if (ep.title !== entry.title) warn(`başlık uyuşmuyor: "${entry.title}" / "${ep.title}"`);
  if (ep.questions.length !== entry.questionCount) err(`questionCount ${entry.questionCount}, gerçek ${ep.questions.length}`);
  if (!(ep.timeLimitSec > 0)) err('timeLimitSec eksik');
  if (!(entry.level >= 1 && entry.level <= 5)) err('index.json: level 1-5 arası olmalı');
  if (!entry.levelName || !entry.description) err('index.json: levelName ve description gerekli');
  if (ep.level !== entry.level) warn(`level uyuşmuyor: index ${entry.level}, dosya ${ep.level}`);

  const letters = ep.questions.map((q) => q.letter);
  if (letters.join() !== ALPHABET.join()) err(`harfler alfabe sırasında değil ya da eksik: ${letters.join(' ')}`);

  ep.questions.forEach((q) => {
    const tag = `[${q.letter}]`;
    if (!q.question || !q.film || !Array.isArray(q.answers) || q.answers.length === 0) {
      err(`${tag} question/answers/film alanı eksik`);
      return;
    }
    if (q.rule !== 'starts') err(`${tag} rule "starts" olmalı: cevaplar harfle başlar`);

    const L = lower(q.letter);
    q.answers.forEach((a, i) => {
      const A = lower(a);
      // İlk (resmi) cevap kurala tam uymalı. Alternatiflerde bir kelimenin o harfle başlaması yeter
      // ("Cameron" için "James Cameron" gibi).
      const words = A.split(/[\s\-.]+/).filter(Boolean);
      const ok = A.startsWith(L) || (i > 0 && words.some((w) => w.startsWith(L)));
      if (!ok) err(`${tag} "${a}" kurala uymuyor (${q.rule})`);
      if (lower(q.question).includes(A) && A.length > 3) warn(`${tag} cevap "${a}" soru metninde geçiyor`);
    });

    const key = lower(q.answers[0]);
    if (seenAnswers.has(key)) warn(`${tag} "${q.answers[0]}" ${seenAnswers.get(key)} ile tekrar ediyor`);
    else seenAnswers.set(key, `${entry.id}/${q.letter}`);

    const filmKey = q.film.replace(/\s*\(.*$/, '');
    if (!seenFilms.has(entry.id)) seenFilms.set(entry.id, new Map());
    const films = seenFilms.get(entry.id);
    if (films.has(filmKey)) warn(`${tag} aynı film bölümde tekrar: ${filmKey} (${films.get(filmKey)})`);
    else films.set(filmKey, q.letter);
  });
}

console.log(`\n${errors} hata, ${warnings} uyarı`);
process.exit(errors ? 1 : 0);
