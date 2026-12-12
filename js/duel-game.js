// İkili düello motoru: tek çark, harfler sırayla iki oyuncuya gelir.
// Harfin sahibi bilemezse ya da pas derse rakip o harfi kapmayı dener.
// Arayüzden bağımsızdır; her hamle, arayüzün ne göstereceğini anlatan bir olay döndürür.

import { hintPattern, JOKER_SECONDS } from './game.js?v=17';

export class DuelGame {
  constructor(episode, names, { turnSec = 30, stealSec = 15 } = {}) {
    this.episode = episode;
    this.questions = episode.questions;
    this.names = names;
    this.turnSec = turnSec;
    this.stealSec = stealSec;
    const n = this.questions.length;
    this.status = Array(n).fill('pending'); // pending | p1 | p2 | wrong
    this.stolen = Array(n).fill(false);
    this.given = this.questions.map(() => [null, null]); // her oyuncunun yazdığı cevap
    this.scores = [0, 0];
    this.current = 0;
    this.phase = 'main'; // main: harfin sahibi cevaplıyor · steal: rakip kapmaya çalışıyor
    this.timeLeft = turnSec;
    this.finished = false;
    // Her oyuncunun kendi jokerleri var (oyun başına birer kez).
    this.jokers = [0, 1].map(() => ({ harf: true, sure: true, sans: true }));
    this.hints = this.questions.map(() => null);
    this.secondChance = null; // { index, player, phase }
  }

  get chanceArmed() {
    const c = this.secondChance;
    return !!c && c.index === this.current && c.player === this.active && c.phase === this.phase;
  }

  useJoker(kind) {
    if (this.finished) return false;
    const own = this.jokers[this.active];
    if (!own[kind]) return false;
    own[kind] = false;
    if (kind === 'harf') this.hints[this.current] = hintPattern(this.question.answers[0]);
    if (kind === 'sure') this.timeLeft += JOKER_SECONDS;
    if (kind === 'sans') this.secondChance = { index: this.current, player: this.active, phase: this.phase };
    return true;
  }

  get question() {
    return this.questions[this.current];
  }

  owner(i = this.current) {
    return i % 2;
  }

  // Şu an cevap verecek oyuncu (0 ya da 1).
  get active() {
    return this.phase === 'main' ? this.owner() : 1 - this.owner();
  }

  get winner() {
    if (this.scores[0] === this.scores[1]) return null;
    return this.scores[0] > this.scores[1] ? 0 : 1;
  }

  answer(isRight, text = null) {
    if (this.finished) return null;
    const player = this.active;
    this.given[this.current][player] = text;
    if (!isRight && this.chanceArmed) {
      this.secondChance = null;
      return { type: 'retry', player, index: this.current };
    }
    if (isRight) return this.score(player);
    return this.miss(player, 'wrong');
  }

  pass(reason = 'pass') {
    if (this.finished) return null;
    return this.miss(this.active, reason);
  }

  tick() {
    if (this.finished) return null;
    this.timeLeft = Math.max(0, this.timeLeft - 1);
    if (this.timeLeft === 0) return this.pass('timeout');
    return null;
  }

  score(player) {
    const i = this.current;
    this.secondChance = null;
    const stolen = this.phase === 'steal';
    this.status[i] = player === 0 ? 'p1' : 'p2';
    this.stolen[i] = stolen;
    this.scores[player]++;
    this.next();
    return { type: 'correct', player, stolen, index: i };
  }

  miss(player, reason) {
    const i = this.current;
    this.secondChance = null;
    if (this.phase === 'main') {
      this.phase = 'steal';
      this.timeLeft = this.stealSec;
      return { type: 'steal', from: player, to: 1 - player, reason, index: i };
    }
    this.status[i] = 'wrong';
    this.next();
    return { type: 'missed', player, reason, index: i };
  }

  next() {
    this.current++;
    this.phase = 'main';
    this.timeLeft = this.turnSec;
    if (this.current >= this.questions.length) this.finish();
  }

  finish() {
    this.finished = true;
  }

  // Çark için hücre sınıfları: oynanmamış harfler sahibinin rengiyle çerçevelenir.
  cellClasses() {
    return this.status.map((s, i) => (s === 'pending' ? `pending own-p${this.owner(i) + 1}` : s));
  }

  shareText(siteName) {
    const emoji = { p1: '🟦', p2: '🟧', wrong: '🟥', pending: '⬛' };
    const rows = [];
    for (let i = 0; i < this.status.length; i += 10) {
      rows.push(this.status.slice(i, i + 10).map((s) => emoji[s]).join(''));
    }
    const [a, b] = this.names;
    return `${siteName} · ${this.episode.title} · Düello\n🟦 ${a} ${this.scores[0]} – ${this.scores[1]} ${b} 🟧\n${rows.join('\n')}`;
  }
}
