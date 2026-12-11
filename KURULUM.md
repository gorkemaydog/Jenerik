# Jenerik'i yayına alma

İki ücretsiz servis kullanıyoruz:
- **Supabase**: isimleri ve puanları tutan veritabanı
- **GitHub Pages**: sitenin kendisi (`https://KULLANICI-ADIN.github.io/jenerik/` gibi bir adres)

Toplam 10-15 dakika sürer. Kredi kartı gerekmez.

---

## 1. Supabase (veritabanı)

1. https://supabase.com adresine git, **Start your project**'e tıkla ve GitHub hesabınla giriş yap.
2. **New project**:
   - Name: `jenerik`
   - Database Password: güçlü bir şifre yaz ve bir yere kaydet (siteye lazım değil, ama kaybetme)
   - Region: **Central EU (Frankfurt)** (Türkiye'ye en yakını)
   - **Create new project**'e bas ve 1-2 dakika bekle.
3. Sol menüden **SQL Editor**'ü aç, **New query** de.
4. Bu projedeki `supabase/schema.sql` dosyasının **tamamını** kopyalayıp yapıştır ve **Run**'a bas.
   "Success. No rows returned" yazısını görmelisin.
5. Üstteki **Connect** düğmesine (ya da **Project Settings → API Keys**'e) git ve iki şeyi kopyala:
   - **Project URL**: `https://abcdefgh.supabase.co` gibi
   - **Publishable key** (`sb_publishable_...` ile başlar). Eski projelerde adı **anon public** key'dir.

   **Secret** ya da **service_role** anahtarını ASLA kopyalama, kimseyle paylaşma.

6. Bu iki değeri `js/config.js` dosyasına yaz (ya da Claude'a ver, o yazsın):
   ```js
   export const SUPABASE_URL = 'https://abcdefgh.supabase.co';
   export const SUPABASE_KEY = 'sb_publishable_...';
   ```
   Bu anahtar herkese açık olacak şekilde tasarlanmıştır. Veritabanında tablolara doğrudan erişim kapalıdır;
   site yalnızca isim alma, giriş, puan gönderme ve tabloyu okuma fonksiyonlarını çağırabilir.

> Ücretsiz Supabase projeleri **7 gün hiç kullanılmazsa uykuya geçer**. Supabase panelinden tek tıkla
> uyandırılır; veriler silinmez.

---

## 2. GitHub Pages (site)

1. https://github.com/new adresinde yeni bir depo aç:
   - Repository name: `jenerik`
   - **Public** seç (ücretsiz Pages için gerekli)
   - README, .gitignore vb. **ekleme**, depo boş kalsın.
2. Depo adresini (`https://github.com/KULLANICI-ADIN/jenerik.git`) Claude'a ver; projeyi o gönderir.
   Kendin göndermek istersen proje klasöründe:
   ```
   git remote add origin https://github.com/KULLANICI-ADIN/jenerik.git
   git push -u origin main
   ```
   İlk seferde tarayıcıda GitHub girişi açılır.
3. GitHub'da deponun **Settings → Pages** sayfasında:
   - Source: **Deploy from a branch**
   - Branch: **main**, klasör: **/ (root)**, **Save**
4. 1-2 dakika sonra site `https://KULLANICI-ADIN.github.io/jenerik/` adresinde açılır. Linki arkadaşlarına gönder.

Sonraki güncellemeler: değişiklikleri commit edip `git push` yapmak yeterli; site kendiliğinden yenilenir.

---

## Bilmekte fayda var
- İsimler benzersizdir: "Gökhan" alındıysa "gokhan" ya da "GÖKHAN" alınamaz.
- Küfür ve argo içeren isimler veritabanında engellenir (rakamla, noktayla ya da harf uzatarak yazılanlar dahil).
  Yasaklı kelime listesi `supabase/schema.sql` içindeki `jenerik_name_is_bad` fonksiyonundadır; listeyi
  değiştirdikten sonra dosyayı SQL Editor'de tekrar çalıştırmak yeterlidir. Uygunsuz bir isim yine de
  geçerse Table Editor → players'tan silinebilir.
- Şifre yok; ismi alan tarayıcıya bir **kurtarma kodu** verilir. Başka cihazdan "kurtarma koduyla gir" ile girilir.
  Kod kaybolursa isim geri alınamaz.
- Liderlik tablosu, her bölümdeki **en iyi** puanların toplamıdır. Sunucu modu puanları sayılmaz.
- Bir oyuncuyu silmek için: Supabase → **Table Editor → players** → satırı sil (puanları da silinir).
- Bu bir arkadaş oyunu: sorular sitenin içinde durduğu için kararlı biri cevapları bulabilir ve puanlar
  belli sınırlar içinde kontrol edilir ama tam hile koruması yoktur.

---

## Güvenlik ve telif koruması

### Sitede zaten olanlar
- **Veritabanı kilitli:** Tablolara dışarıdan doğrudan okuma/yazma yoktur (RLS açık, tüm yetkiler kapalı).
  Site yalnızca 5 kontrollü fonksiyonu çağırabilir; kurtarma kodları özet (hash) olarak tutulur.
- **Deneme sınırı:** Aynı IP'den saatte en fazla 5 kayıt, 10 dakikada en fazla 10 kod denemesi; oyuncu başına
  10 dakikada en fazla 30 puan gönderimi. IP adresi saklanmaz, yalnızca gizli bir tuzla özeti 1 gün tutulur.
- **İçerik Güvenlik Politikası (CSP):** Sayfalar yalnızca kendi dosyalarını ve Supabase adresini yükleyebilir;
  dışarıdan script enjekte edilemez. Fontlar da sitenin içinden gelir, Google'a ziyaretçi bilgisi gitmez.
- **Çerçeve koruması:** Başka bir site Jenerik'i kendi sayfasında iframe ile gösterirse sayfa boş görünür.
- **Telif:** `LICENSE` dosyası ve `hakkinda.html` sayfası kod ve soruların izinsiz kopyalanamayacağını,
  film/marka adlarının sahiplerine ait olduğunu ve kaldırma taleplerinin nereye yapılacağını belirtir.

### Senin yapman gerekenler (bir kerelik)
1. **schema.sql'i tekrar çalıştır:** Supabase → SQL Editor → `supabase/schema.sql` içeriğini yapıştır → Run.
   Deneme sınırı bu adımla devreye girer. Mevcut oyuncu ve puanlar silinmez.
2. **Supabase kayıtlarını kapat:** Authentication → Sign In / Providers → **Allow new users to sign up** kapalı.
   Site Supabase'in kendi üyelik sistemini kullanmadığı için açık kalması gereksiz bir kapıdır.
3. **İki adımlı doğrulama (2FA) aç:** Hem GitHub (Settings → Password and authentication) hem Supabase
   (Account → Security) hesabında. Siteyi çalmanın en kolay yolu hesabını ele geçirmektir.
4. **Secret anahtarı asla paylaşma:** `config.js`'te yalnızca `sb_publishable_...` anahtarı olmalı.
   Bir gün yanlışlıkla secret anahtar paylaşılırsa: Supabase → Project Settings → API Keys → anahtarı iptal et.

### Dürüst bir not
Herkese açık her web sitesinin HTML/JS kodu tarayıcıda görülebilir; bunu teknik olarak tamamen engellemek
mümkün değildir (GitHub Pages ücretsiz planında depo da herkese açık olmak zorundadır). Asıl koruma:
veritabanının kilitli olması (bilgilere erişilemez) ve hukuki olarak sahipliğin belgelenmesidir
(`LICENSE`, `hakkinda.html`, commit geçmişi). Biri siteyi kopyalayıp yayınlarsa GitHub'a DMCA bildirimi
(github.com/contact/dmca) ya da barındırma firmasına şikâyetle kaldırtabilirsin.
