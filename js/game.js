// Oyun motoru: sadece durum ve kurallar, arayüzden bağımsız.

export class Game {
  constructor(episode) {
    this.episode = episode;
    this.questions = episode.questions;
    this.status = this.questions.map(() => 'pending'); // pending | passed | correct | wrong | revealed
    this.given = this.questions.map(() => null);       // oyuncunun yazdığı cevap
    this.current = 0;
    this.timeLeft = episode.timeLimitSec;
    this.finished = false;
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

  answer(isRight, givenText = null) {
    if (this.finished) return;
    this.status[this.current] = isRight ? 'correct' : 'wrong';
    this.given[this.current] = givenText;
    this.advance();
  }

  // Oyuncu cevaba baktı: puan yok, harf kapanır.
  reveal() {
    if (this.finished) return;
    this.status[this.current] = 'revealed';
    this.advance();
  }

  pass() {
    if (this.finished) return;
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
    return `${siteName} #${this.episode.id} — ${correct}/${this.questions.length} · ${this.score} puan\n${rows.join('\n')}`;
  }
}
