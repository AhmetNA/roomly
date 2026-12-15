# Yan Oda — Türkçe mağaza metinleri ve ortak inceleme alanları

14 Aralık 2026. Dünya geneli yayın için varsayılan dil İngilizce (ABD). Türkçe mağaza metinleri ek dil olarak kullanılır. [İngilizce mağaza metinleri ve dağıtım ayarları](app-store-connect-en.md)

## 1. Yeni uygulama kaydı (My Apps → +)

| Alan              | Değer                                                           |
| ----------------- | --------------------------------------------------------------- |
| Platform          | iOS                                                             |
| Ad                | `Yan Oda` (alınmışsa yedek: `Yan Oda: Ev Arkadaşları`)            |
| Birincil dil      | İngilizce (ABD)                                                 |
| Ek dil            | Türkçe                                                          |
| Bundle ID         | `com.ahmetaydemir.roomly` (ilk EAS build'i App ID'yi oluşturur) |
| SKU               | `roomly-ios`                                                    |
| Kullanıcı erişimi | Full Access                                                     |

## 2. App Information

| Alan                    | Değer                                                   |
| ----------------------- | ------------------------------------------------------- |
| Alt başlık (≤30)        | `Ev arkadaşlarıyla ortak düzen`                         |
| Birincil kategori       | Productivity (Verimlilik) — Play ile aynı               |
| İkincil kategori        | Lifestyle (Yaşam Tarzı)                                 |
| Content Rights          | "Does not contain, show, or access third-party content" |
| Age Rating              | Bölüm 6'daki cevaplar                                   |
| Gizlilik politikası URL | https://ahmetna.github.io/roomly/privacy/               |

Finance kategorisi seçilmedi: Yan Oda para transferi yapmıyor, Finance seçmek finansal hizmet belgesi sorulmasına yol açabilir.

## 3. Fiyat ve erişilebilirlik

- Fiyat: **Ücretsiz** (Free). Uygulama içi satın alma yok.
- Ülke/bölge seçimi **All Countries or Regions**. AB dağıtımı için hesap sahibinin DSA durumunu beyan etmesi gerekir. [Apple DSA gereklilikleri](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)
- Tax/Banking ve Paid Apps sözleşmesi gerekmez (ücretsiz uygulama için Free Apps sözleşmesi otomatik).

## 4. Sürüm sayfası (iOS App 1.0.5)

**Tanıtım metni (Promotional Text, ≤170):**

> Ortak harcamaları bölüş, kimin kime ne kadar borçlu olduğunu gör, ihtiyaç listesini ve ev işlerini ev arkadaşlarınla birlikte takip et.

**Açıklama (≤4000):**

> Yan Oda, ev arkadaşlarının ortak yaşamı düzenlemesine yardımcı olur. Ortak harcamalarınızı, ihtiyaçlarınızı ve ev işlerinizi tek yerde takip edin.
>
> ORTAK HARCAMALAR
> Harcamaları kaydedin; eşit, hisseye göre veya sabit tutarla paylaşın. Bir harcamayı birden fazla kişi ödeyebilir. Kimin ne kadar borcu veya alacağı olduğunu görün ve aranızda yaptığınız ödemeleri kaydedin.
>
> İHTİYAÇ LİSTESİ
> Ortak ihtiyaçları kategoriye göre düzenleyin. Alınan ürünleri işaretleyin ve ev arkadaşlarınızla güncel listeyi paylaşın. Kişilere ait listeler de aynı evdeki tüm üyeler tarafından görülebilir ve yönetilebilir.
>
> PAYLAŞILAN GÖREVLER
> Ev işlerini oluşturun, bir veya birden fazla kişiye atayın. Son tarih ve öncelik belirleyin; yorumlarla iletişim kurun ve tamamlanan işleri takip edin.
>
> EV ARKADAŞLARI
> Davet koduyla aynı eve katılın. Ortak kayıtlar ev üyeleri arasında paylaşılır. Evdeki üyeler ortak harcamaları, listeleri ve görevleri düzenleyebilir.
>
> Yan Oda bir kayıt ve hesaplama aracıdır. Para transferi yapmaz; banka hesabınıza bağlanmaz ve ödeme işlemi gerçekleştirmez.
>
> Destek: caludebabaq@gmail.com

**Anahtar kelimeler (≤100, virgülle, boşluksuz):**

> `ev arkadaşı,harcama,bölüşme,borç,masraf,kira,alışveriş listesi,ev işleri,görev,ortak ev,fatura`

| Alan          | Değer                                     |
| ------------- | ----------------------------------------- |
| Support URL   | https://ahmetna.github.io/roomly/support/ |
| Marketing URL | https://ahmetna.github.io/roomly/         |
| Copyright     | `2026 Ahmet Aydemir`                      |
| Sürüm         | 1.0.5 (app.json `version`)                |

Altı PNG ve Türkçe önizleme videosu, iPhone 17 Pro simülatöründe çekilen Yan Oda 1.0.5 arayüzünü gösterir. iPad desteği kapalı (`supportsTablet: false`). [App Store görselleri ve yükleme sırası](app-store-assets/README.md)

## 5. App Privacy (Uygulama gizlilik etiketleri)

"Do you or your third-party partners collect data from this app?" → **Yes**. İzleme (tracking) **yok**: hiçbir veri başka şirketlerin uygulama/sitelerindeki verilerle birleştirilmiyor, reklam SDK'sı yok, ATT izni gerekmez.

| Apple veri türü                       | Yan Oda karşılığı                                   | Amaç              | Kullanıcıya bağlı | İzleme |
| ------------------------------------- | -------------------------------------------------- | ----------------- | ----------------- | ------ |
| Contact Info → Name                   | Üye adı, Apple'ın verdiği ad                       | App Functionality | Evet              | Hayır  |
| Contact Info → Email Address          | Giriş e-postası (Apple relay adresi dahil)         | App Functionality | Evet              | Hayır  |
| Financial Info → Payment Info         | İsteğe bağlı IBAN (yalnız ev üyelerine gösterilir) | App Functionality | Evet              | Hayır  |
| Financial Info → Other Financial Info | Harcama, bölüşüm, borç/ödeme kayıtları             | App Functionality | Evet              | Hayır  |
| User Content → Photos or Videos       | İsteğe bağlı fiş fotoğrafı                         | App Functionality | Evet              | Hayır  |
| User Content → Other User Content     | Liste, görev, yorum, şikâyet içeriği               | App Functionality | Evet              | Hayır  |
| Identifiers → User ID                 | Supabase hesap kimliği                             | App Functionality | Evet              | Hayır  |
| Identifiers → Device ID               | Expo push token, EAS kurulum kimliği               | App Functionality | Evet              | Hayır  |
| Diagnostics → Crash Data              | expo-updates açılış hatası (≤1024 karakter), aynı istekte EAS kurulum kimliği bulunur | App Functionality | Evet | Hayır |

İşaretlenmeyenler: konum, sağlık, kişiler/rehber, tarama/arama geçmişi, satın almalar, kullanım verisi/analitik, hassas bilgi. Kod ve SDK'larda karşılığı yok ([data-safety-audit.md](data-safety-audit.md)). Yeni SDK veya amaç eklenirse bu tablo yeniden açılmalı.

## 6. Yaş derecelendirme anketi

| Soru grubu                                                                                        | Cevap                                                                                                          |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Şiddet, korku, cinsellik/çıplaklık, küfür, uyuşturucu/alkol/tütün, kumar, yarışmalar, tıbbi bilgi | **None / No** (hepsi)                                                                                          |
| Simüle kumar, kumar/ödüllü yarışma                                                                | No                                                                                                             |
| Sınırsız web erişimi (Unrestricted Web Access)                                                    | No (yalnız sabit gizlilik/destek sayfaları)                                                                    |
| Kullanıcı tarafından oluşturulan içerik (User-Generated Content)                                  | **Yes** — davet koduyla kapalı ev içinde yorum, görev, liste metni ve fiş fotoğrafı; bildirme ve engelleme var |
| Mesajlaşma ve sohbet (Messaging and Chat)                                                         | **Yes** — kayıtlara yorum yazma, yalnız aynı ev üyeleri arasında                                               |
| Reklam                                                                                            | No                                                                                                             |
| Ebeveyn denetimi / yaş doğrulama                                                                  | No                                                                                                             |

App Store Connect’te, mevcut [kullanım koşullarındaki 18 yaş sınırı](https://ahmetna.github.io/roomly/terms/) ile uyumlu olması için **Age 18+** seçildi.

## 7. App Review Information

| Alan                 | Değer                                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Sign-in required     | Yes                                                                                                                                        |
| User name / Password | `.secrets/ios-review-account.json` içindeki Apple inceleme hesabı. 14 Aralık 2026’da oturum açma ve örnek ev verileri doğrulandı. |
| İletişim adı         | Ahmet Aydemir                                                                                                                              |
| E-posta              | caludebabaq@gmail.com                                                                                                                      |
| Telefon              | **Ahmet'in telefon numarası** (Apple zorunlu tutuyor)                                                                                      |

**Notes (İngilizce, inceleme ekibi için):**

> Yan Oda is a shared-household expense, shopping list and chore tracker for roommates.
>
> Demo account: the credentials above sign in to a sample household that already contains members, an expense, shopping items and a task, so every screen has data. Other households are not visible to it.
>
> No real money is moved. Yan Oda only records who paid what and calculates balances between roommates. It does not connect to banks, process payments or offer financial services. The optional IBAN field is shown to the user's own household members so they can pay each other manually outside the app; Yan Oda never initiates a transfer.
>
> Sign in: email/password, Sign in with Apple, and Google. Sign in with Apple is offered next to Google per guideline 4.8.
>
> Account deletion (5.1.1(v)): People tab → "Delete my account". For Sign in with Apple users, the app asks for Apple confirmation and revokes the Apple tokens before deletion. Web request form: https://ahmetna.github.io/roomly/delete-account/
>
> User-generated content (1.2): users accept the terms before using shared content. People tab → "Safety and support" lets users report content or users and block users; blocked users' comments are hidden and their notifications stop. Reports are reviewed by the developer.
>
> Push notifications are optional and are requested only after the user has joined a household; the app works fully without them.

## 8. Diğer beyanlar

- **Export Compliance:** `ITSAppUsesNonExemptEncryption = false` app.json'da tanımlı; yalnız HTTPS. Soru build'de sorulmaz.
- **Advertising Identifier (IDFA):** kullanılmıyor.
- **Sign in with Apple e-posta yönlendirme:** Apple Developer → Services → Sign in with Apple for Email Communication → gönderen Gmail adresi kayıt edilir; yoksa "E-postamı gizle" kullanıcılarına e-posta bildirimi ulaşmaz.
- **TestFlight:** dahili test anında açılır; Play'deki 12 test kullanıcısı / 14 gün şartı yok.

## 9. Ahmet'in kaçınılmaz adımları

Hepsini Claude'a devretmek mümkün olmayan, kimlik veya hesap sahipliği gerektiren adımlar:

1. Apple Developer Program ödemesi ve kimlik doğrulaması.
2. İlk `eas build -p ios` sırasında Apple ID şifresi ve iki adımlı doğrulama kodu (kendi terminalinde).
3. App Store Connect'e tarayıcıda bir kez giriş. Sonrasında formları Claude doldurur; App Store Connect API anahtarı (.p8) oluşturulup indirilirse build ve yükleme tamamen Claude'a geçer.
4. App Review iletişim telefonu.
5. Apple incelemesi için demo hesabının canlı uygulamada çalıştığını doğrula.
6. Son "Submit for Review" onayı.
