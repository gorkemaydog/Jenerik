# Jenerik — Harf harf sinema

Yayına almak için: [KURULUM.md](KURULUM.md)

Alfabenin her harfine bir film sorusu. Statik site: HTML, CSS, JavaScript ve JSON; derleme adımı yok.

## Yerelde çalıştırma
Tarayıcılar JSON dosyalarını `file://` üzerinden yüklemez, bu yüzden küçük bir sunucu gerekir:

```
python -m http.server 8000
```
Sonra tarayıcıda: http://localhost:8000
(VS Code kullanıyorsan "Live Server" eklentisi de olur.)

## İçerik denetimi
```
node tools/validate.js
```

## Yapı
| Yol | Ne işe yarar |
| --- | --- |
| `index.html`, `js/home.js` | Ana sayfa: mod seçimi, bölüm listesi |
| `play.html`, `js/play.js` | Oyun ekranı (`?bolum=001&mod=tek` ya da `mod=sunucu`) |
| `js/game.js` | Oyun motoru: sıra, pas turu, süre, puan |
| `duel.html`, `js/duel.js`, `js/duel-game.js` | Düello: aynı ekranda iki oyuncu, sırayla harf, kapma hakkı |
| `js/wheel.js` | Film şeridi harf çarkı (SVG) |
| `js/answer-check.js` | Toleranslı cevap kontrolü |
| `js/storage.js` | En iyi skorlar (localStorage) |
| `js/config.js` | Site adı ve Supabase bağlantısı |
| `js/online.js`, `js/home-online.js` | İsim alma, kurtarma kodu, puan gönderme, liderlik tablosu |
| `supabase/schema.sql` | Veritabanı: tablolar ve fonksiyonlar |
| `KURULUM.md` | Supabase + GitHub Pages ile yayına alma ve güvenlik rehberi |
| `hakkinda.html` | Hakkında, telif, gizlilik ve kaldırma talepleri |
| `js/guard.js` | Başka sitelerin Jenerik'i iframe içinde göstermesini engeller |
| `fonts/` | Siteyle birlikte gelen fontlar (SIL OFL 1.1) |
| `tools/bump-version.sh` | Yayından sonra tarayıcıların eski dosyaları kullanmaması için sürüm etiketini artırır |
| `LICENSE` | Tüm hakları saklıdır (fontlar hariç) |
| `data/episodes/` | Bölümler (`index.json` + `001.json` …) |
| `docs/soru-yazim-rehberi.md` | Soru yazma kuralları |
