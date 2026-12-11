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
