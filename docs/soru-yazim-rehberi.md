# Soru Yazım Rehberi

## Bölüm kuralları
- Her bölüm 28 harften oluşur (Ğ yok): A B C Ç D E F G H I İ J K L M N O Ö P R S Ş T U Ü V Y Z
- Filmler çok bilinen yapımlardan ve IMDb Top 250'den seçilir. Bir bölümde aynı film iki kez kullanılmaz.
- Bir bölümde farklı on yıllardan ve türlerden filmler karışık olsun (klasik, animasyon, suç, bilimkurgu…).
- Cevap **her zaman o harfle başlar** (`"rule": "starts"`). "İçinde geçer" kullanılmaz.

## Zorluk merdiveni
Bölümler kolaydan zora gider; IMDb Top 250'nin tamamına bir anda girilmez.

| Seviye | Ne sorulur |
| --- | --- |
| 1 · Çok Kolay | Çocukların da bildiği filmler: ana karakterin adı, filmin adı, en meşhur eşya (Nemo, Simba, Yoda, GORA). |
| 2 · Kolay | Gişe filmlerinin yan karakterleri ve meşhur replikleri (Alfred, Chewbacca, "Hayat bir kutu çikolata gibidir"). |
| 3 · Kolay-Orta | Bilinen klasiklerin akılda kalan ayrıntıları (Baba'daki at başı, Titanic'in kolyesi). |
| 4 · Orta | Yönetmenler, oyuncular, ikonik eşyalar (Bond'un Aston Martin'i, Casino Royale'deki Omega saat). |
| 5 · Orta-Zor | Top 250 klasikleri, karakter detayları, Ghibli, Hitchcock, Yeşilçam. |
| 6 · Zor | Yönetmen imzaları, yan karakterler, küçük detaylar. |
| 7 · Çok Zor | Festival ve sinefil filmleri, replikler, kamera arkası bilgileri. |

## Soru türleri (bir bölümde karışık olsun)
- **Karakter:** "Aslan Kral'da Simba'nın babası" → Mufasa
- **Film adı:** "Klonlanmış dinozorların parkta kontrolden çıktığı 1993 filmi" → Jurassic Park
- **Yönetmen / oyuncu:** "Titanic ve Avatar'ın yönetmeni James ..." → Cameron
- **Eşya / marka / mekân:** "Bond'un Casino Royale'deki saati" → Omega
- **Replik / tamamlama:** "İyi, Kötü ve ..." → Çirkin
- **Türk sineması:** her bölümde en az 2-3 soru.

## Film adı biçimi
`film` alanı: `İngilizce Adı (Türkçe Adı, Yıl)`, ör. `The Lion King (Aslan Kral, 1994)`.
İki ad aynıysa `Avatar (2009)`; Türk filmleri `Hababam Sınıfı (1975)`.
Soru metninde de yabancı filmler önce İngilizce, parantez içinde Türkçe yazılır: "The Dark Knight (Kara Şövalye) filminde…"

## İyi bir soru
- **Tek doğru cevabı olur.** "Bir mafya babası" değil, "Baba'da 'reddedemeyeceği bir teklif' yapacağını söyleyen aile reisi".
- **Film adı soruda geçer** (ya da çok net ima edilir); oyuncu hangi filmden bahsettiğimizi bilmeli.
- **Cevap soru metninde geçmez.**
- **Tek cümle**, yüksek sesle 10 saniyede okunabilir.

## Cevaplar (`answers`)
- İlk cevap "resmi" cevaptır ve sonuç ekranında gösterilir.
- Kabul edilecek alternatifleri ekle: sadece ilk ad, Türkçe/orijinal ad, yaygın yazım ("Leon" / "Léon").
- **İlk cevap kurala tam uymalı:** "starts" ise o harfle başlamalı. Alternatiflerde bir kelimenin o harfle başlaması yeter ("Cameron" sorusunda "James Cameron" kabul).
- Büyük/küçük harf, Türkçe karakter ve 1-2 harflik yazım hatalarını oyun zaten tolere eder; bunlar için ayrı alternatif yazmaya gerek yok.

## Doğrulama
1. Her soruyu filmi izlemiş biri okusun ve onaylasın (yapay zekâ taslakları detay hatası yapabilir).
2. `node tools/validate.js` hatasız geçmeli.
3. Bölümü bir kez baştan sona oyna.

## Şablon
```json
{
  "letter": "A",
  "rule": "starts",
  "question": "…",
  "answers": ["Resmi cevap", "Alternatif"],
  "film": "Türkçe Adı (Yıl)"
}
```
Yeni bölüm eklerken `data/episodes/index.json` dosyasına da satır ekle.

## Cevaplar ve alternatifler
- `answers` listesindeki **ilk** cevap ekranda gösterilir ve o harfle başlamak zorundadır.
- Sonrakiler alternatiftir (Türkçe okunuş, yaygın yanlış yazım, tam ad). Oyuncunun yazdığı cevap **her zaman
  sorunun harfiyle başlamalıdır**; harfle başlamayan alternatifler ("Linguini" için "Alfredo") kabul edilmez.
- Oyun kendiliğinden şunları kabul eder: büyük/küçük harf, Türkçe karakter (ı/i, ş/s...), boşluklar
  ("lalaland"), rakam/yazı ("3" = "üç") ve küçük yazım hataları (5-9 harfte 1, 10+ harfte 2 hata).
- Cevabın bir parçası kendiliğinden kabul edilmez ("Portakal suyu" için "portakal" olmaz). Kısa biçim kabul
  edilecekse ayrıca alternatif olarak yaz ("Mary Poppins" için "Mary"); anlamsız parçaları ("Uçan", "Üvey") ekleme.
- Yazım hatası toleransının yanlış cevabı geçirdiği sorulara `"exact": true` ekle (o soruda tolerans kapanır;
  "İtalyan İşi" sorusunun "İtalya"yı kabul etmemesi gibi).
- Bölüm sırası `index.json`'daki sıradır; dosya numarası (`id`) puanlara bağlı olduğu için yayından sonra değiştirilmez.

