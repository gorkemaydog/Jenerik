// Oyun motoru: sadece durum ve kurallar, arayüzden bağımsız.

export const JOKER_SECONDS = 30;

// Harf Al jokeri: her kelimenin ilk harfi ve son harf açılır, gerisi alt çizgi.
// "Uçan halı" → "U _ _ _ _   H _ _ I"
export function hintPattern(answer) {
  const wordsList = String(answer).toLocaleUpperCase('tr').split(/\s+/).filter(Boolean);
  return wordsList.map((w, wi) => [...w].map((ch, i) => {
    if (!/[\p{L}\p{N}]/u.test(ch)) return ch;
    const last = wi === wordsList.length - 1 && i === w.length - 1;
    return i === 0 || last ? ch : '_';
  }).join(' ')).join('   ');
}

export class Game {
  constructor(episode) {
    this.episode = episode;
    this.questions = episode.questions;
    this.status = this.questions.map(() => 'pending'); // pending | passed | correct | wrong | revealed
    this.given = this.questions.map(() => null);       // oyuncunun yazdığı cevap
    this.current = 0;
    this.timeLeft = episode.timeLimitSec;
    this.finished = false;
    this.jokers = { harf: true, sure: true, sans: true }; // her oyunda birer kez
    this.hints = this.questions.map(() => null);          // Harf Al ile açılan ipucu
    this.secondChance = -1;                               // İkinci Şans'ın geçerli olduğu harf
  }

  get question() {
    return this.questions[this.current];
  }

  get counts() {
    const c = { correct: 0, wrong: 0, passed: 0, pending: 0, revealed: 0 };
    this.status.forEach((s) => c[s]++);
    return c;
  }

  get score() {
    const { correct } = this.counts;
    const allDone = this.status.every((s) => s !== 'pending' && s !== 'passed');
    return correct * 100 + (allDone ? this.timeLeft : 0);
  }

  // Yanlış cevapta İkinci Şans açıksa harf kapanmaz, aynı soruya tekrar cevap verilir.
  // Döndürür: 'correct' | 'wrong' | 'retry'
  answer(isRight, givenText = null) {
    if (this.finished) return null;
    if (!isRight && this.secondChance === this.current) {
      this.secondChance = -1;
      return 'retry';
    }
    if (this.secondChance === this.current) this.secondChance = -1;
    this.status[this.current] = isRight ? 'correct' : 'wrong';
    this.given[this.current] = givenText;
    this.advance();
    return isRight ? 'correct' : 'wrong';
  }

  // Jokerler. Her biri oyun başına bir kez kullanılır; kullanılamazsa false döner.
  useJoker(kind) {
    if (this.finished || !this.jokers[kind]) return false;
    this.jokers[kind] = false;
    if (kind === 'harf') this.hints[this.current] = hintPattern(this.question.answers[0]);
    if (kind === 'sure') this.timeLeft += JOKER_SECONDS;
    if (kind === 'sans') this.secondChance = this.current;
    return true;
  }

  // Oyuncu cevaba baktı: puan yok, harf kapanır.
  reveal() {
    if (this.finished) return;
    this.status[this.current] = 'revealed';
    this.advance();
  }

  pass() {
    if (this.finished) return;
    if (this.secondChance === this.current) this.secondChance = -1;
    this.status[this.current] = 'passed';
    this.advance();
  }

  // Sıradaki açık harfe geç. İlk turda bekleyenler, sonra pas geçilenler gelir.
  advance() {
    const n = this.questions.length;
    for (let step = 1; step <= n; step++) {
      const i = (this.current + step) % n;
      if (this.status[i] === 'pending' || this.status[i] === 'passed') {
        this.current = i;
        return;
      }
    }
    this.finish();
  }

  tick() {
    if (this.finished) return;
    this.timeLeft = Math.max(0, this.timeLeft - 1);
    if (this.timeLeft === 0) this.finish();
  }

  finish() {
    this.finished = true;
  }

  shareText(siteName) {
    const emoji = { correct: '🟩', wrong: '🟥', passed: '🟨', pending: '⬛', revealed: '🟦' };
    const { correct } = this.counts;
    const rows = [];
    for (let i = 0; i < this.status.length; i += 10) {
      rows.push(this.status.slice(i, i + 10).map((s) => emoji[s]).join(''));
    }
    return `${siteName} · ${this.episode.title} — ${correct}/${this.questions.length} · ${this.score} puan\n${rows.join('\n')}`;
  }
}
