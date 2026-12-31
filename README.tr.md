# OKEY Furkan • 1.3.1

Android paket kimliği `com.okey101.app`, sürüm kodu 5, Android 8.0 veya üzeri.

[English](README.md) · [Test sürümleri](../../releases) · [Hata bildir](../../issues/new/choose)

![Ana ekran](docs/home.png)

Android test paketi çevrimdışı çalışır. Arkadaş odaları için kendi Firebase kurulumun gerekir. Görseller, Android arayüzünün Chromium ve yerel oda simülasyonu ile çalıştırılmasından alındı.

![Oyun masası](docs/table.png)

Kaynak kodu [MIT lisanslıdır](LICENSE). Görseller ve üçüncü taraf bileşenleri kapsam dışındadır. Nunito ve Lobster yazı tipleri kendi SIL OFL 1.1 lisanslarına tabidir.

## Telefonda doğru sürümü tanıma

ZIP'i yeni bir klasöre çıkar. Android Studio'da **File → Open** ile `settings.gradle.kts` ve `app` klasörünün birlikte bulunduğu klasörü aç. Proje adı **OKEY-Furkan-1.3.1** olarak görünür. APK oluşturmak için aşağıdaki derleme adımlarını kullan. Telefonun ana ekranında oyunu açtığında logonun altında **Arkadaş odaları** ve **Sürüm 1.3.1** görünür. Android'in uygulama bilgileri ekranında da sürüm 1.3.1 görünür.

Android, mevcut kurulumun üzerine güncelleme için aynı imzayı bekler. Önceki APK'yı kendi bilgisayarında derlediysen yeni sürümü aynı imzalama anahtarıyla derle. Eski kurulum farklı bir anahtarla imzalandıysa ve yükleyici hata veriyorsa boş bir emülatörde ya da başka bir telefonda dene. Telefonda eski uygulamayı kaldırmak yerel oyun kayıtlarını ve misafir oturumunu siler.

## Yeni çevrimiçi maç

Arkadaş odaları, artık gerçek 101 oyun motorunu kullanır. Altı haneli oda kodu ile 2–4 kişi aynı masaya katılır. Eksik koltukları seçilen seviyedeki botlar doldurur. Oda sahibi, herkes hazır olduğunda maçı başlatır. Tüm maç kuralları (katlamalı, eşli, çift, süre, ceza, gösterge, el sayısı) oluştururken seçilir.

Taş çekme, soldan alma, açma, işleme, gösterge, taş atma ve puanlar sunucuda doğrulanır ve oyuncu başına ayrı bir görünüm olarak Realtime Database ile canlı gönderilir. Aynı anda gelen hamleler oda sürümü ve RTDB işlemi ile sıralanır; rakiplerin taşları ve destenin sırası istemciye gönderilmez. Istaka düzeni her cihazda yerel kalır.

Bağlantı kesilirse aynı cihaz ve anonim Firebase kimliğiyle oda kodunu kullanarak dönülebilir. Süre dolduğunda bağlı istemciler sunucuya kontrol isteği gönderir; tüm istemciler ayrılmışsa oyun bir sonraki bağlantıya kadar ilerlemez. Oda sahibi maçtan önce ayrılırsa sahiplik devredilir; maç başladıktan sonra sonraki eli aynı oda sahibi açar. Çevrimiçi hamleler geri alınamaz. Çevrimdışı oyun kayıtları ayrıdır.

## Firebase kurulumu (zorunlu, çevrimiçi oyun için)

Bu depoda Firebase yapılandırması bulunmaz. Canlı odalar için Firebase'de anonim girişin etkin olması, Realtime Database'in oluşturulması ve sunucu koduyla veritabanı kurallarının aynı projeye dağıtılması gerekir. Android uygulamasının giriş akışı misafir oturumunu kullanır.

1. Firebase Console'da tercihen bu oyun için ayrı bir proje oluştur. Android uygulamasını tam olarak `com.okey101.app` kimliği ile kaydet.
2. Authentication > Sign-in method bölümünde Anonymous (Anonim) girişini etkinleştir.
3. Realtime Database oluştur, kapalı/güvenli mod kullan. Veritabanı URL'si tanımlandıktan sonra Android yapılandırmasını tekrar indir ve `app/google-services.json` olarak kaydet. JSON dosyasını herkese açık depoya ekleme. Uygulama ve Functions aynı Firebase projesine bağlı olmalı.
4. Sunucu için Node.js 22, Firebase CLI ve Cloud Functions dağıtımı için gereken faturalandırma ayarlarını (Blaze) hazırla.
5. Proje kökünde şu komutları çalıştır. `PROJE_ID` yerine Firebase Console'daki gerçek proje kimliğini yaz:

   ```sh
   npm install -g firebase-tools
   firebase login
   cd functions
   npm ci
   npm test
   cd ..
   firebase deploy --project PROJE_ID --only functions:okeyRoom,database
   ```

   Cloud Function bölgesi `europe-west1`. Dağıtım; `okeyRoom` fonksiyonunu ve `database.rules.json` kurallarını yükler. Başka uygulamalarla kullanılan ortak bir veritabanında tüm kuralları değiştirme; ilgili `okeyRooms` alt ağacını mevcut kurallara güvenli şekilde birleştir ve test et. İstemciye genel okuma/yazma izni verme.
6. Firebase yapılandırması ekli halde APK'yı yeniden derle. İki gerçek Android cihazda farklı anonim hesaplarla oda açma/katılma, maç, bağlantı kesilmesi ve yeniden dönmeyi dene.

Yayın öncesinde gerçek cihaz testleri, gerçek Firebase proje testi, kullanım kotası/maliyet kontrolü, App Check, istek sınırlandırma ve eski oda temizleme politikası ayrıca önerilir. Bu sürüm özel kodlu arkadaş odalarına yöneliktir; herkese açık eşleştirme, sohbet veya ödeme sistemi içermez.

## APK oluşturma

1. Projeyi Android Studio'da aç. JDK 17, Android SDK 35 ve güncel Android System WebView kullan.
2. Proje klasöründe `./gradlew :app:assembleDebug` (Windows PowerShell'de `.\gradlew.bat :app:assembleDebug`) çalıştır. APK, bu klasörün altındaki `app/build/outputs/apk/debug/app-debug.apk` konumunda oluşur. Telefona bu dosyayı kopyala.
3. Önceki kurulumun üzerine yüklemek için aynı imza gerekir. İmza değiştiyse Android kurulumu reddedebilir. Test APK'sı üretim imzasıyla imzalanmamıştır. Yayın için kendi release anahtarını kullan.
4. GitHub Actions: `OKEY Furkan - Android` iş akışı ana dala gönderimlerde, çekme isteklerinde ve pazartesi günleri çalışır. Test APK'sı iş akışı çıktısıdır. Bu standart akış Firebase yapılandırması içermediğinden çevrimdışı test APK'sı üretir.

## Kaynak ve test

- `engine/index.js` ortak oyun motorunun kaynağıdır. Değişiklikleri `node scripts/sync-engine.cjs --write` ile Android ve sunucuya aktar.
- `app/src/main/assets/online.js`, `ui.js`: özel oda, canlı oyun ve yerel düzenleme arayüzü.
- `OnlineBridge.java`: Firebase anonim giriş, callable Functions, Realtime Database canlı dinleyicisi.
- `functions/room.js`, `functions/index.js`: yetkili oyun durumu, doğrulama, oda işlemleri.
- Ana ekran `OfflineActivity` ile açılır. Manifestteki `MainActivity` kısayolu aynı ekrana yönlenir.
- `node --test engine/engine.test.cjs tests/game.test.cjs functions/room.test.js`: oyun ve sunucu birim testleri.
- `./gradlew :app:testDebugUnitTest`: Android/Kotlin birim testleri.
- `firebase emulators:exec --project demo-okey-furkan --only auth,database "node functions/rules.test.cjs"`: erişim kuralları testi.
- `firebase emulators:exec --project demo-okey-furkan --only auth,database,functions "node functions/emulator.test.cjs"`: gerçek Firebase emülatörleri ile API bütünleşme testi (önce `cd functions && npm ci`).
- `node scripts/preview.cjs`: çevrimdışı HTML önizleme.

## Oynanış

- Ana ekrandan bot seviyesini ve katlamayı seç. **Masa ayarları** ile eşli veya tekli oyun, 1/3/5/7/11/21 el, süre, çift, ceza ve gösterge seçeneklerini belirle. Eşli oyunda Kemal senin eşin.
- İlk oyuncu 22 taşla başlar. Diğerlerinde 21 taş bulunur. Sıra sana geldikçe ortadan veya soldan al. Henüz açmadıysan soldan aldığın taşı açılışta kullan veya geri ver.
- Taşları sürükle. İki dolu yuvada taşlar yer değiştirir. Birden çok taş seçip boş bir yuvaya dokunursan grup ıstaka sırasıyla oraya taşınır. Yatay 2 × 16 ve dikey 4 × 8 görünüm aynı 32 yuvayı paylaşır.
- **Seri diz** ve **Çift diz** aralara boşluk koyar. **Renk** taşları renge ve sayıya göre toplar. Puan kutusuna dokunarak hesaplanan grupları gör. Puan ve çift sayısı ıstakadaki tüm taşlardan ayrı ayrı hesaplanır. Bu iki değeri toplama.
- Seçim yokken **Seri aç** veya **Çift aç** uygun grupları bulur. Belirli perleri açmak için o taşların hepsini seç. Açılış bir atma taşı bırakır. Uygun yere tek taş işlemek için seçip pere dokun. **İşle** seçmezsen uygun doğal taşları topluca ekler. Perlerin sağ üstündeki simge masayı büyütür.
- Okey yıldızla, sahte okey baklavayla işaretlenir. Göstergeye dokunarak okey değerini öğren. Yerdeki yıldızlı taşın üzerinde temsil ettiği yüz görünür. O yüzün aynısını vererek yıldızlı taşı alabilirsin.
- **Geri**, kendi turunda taş atmadan önceki son düzenleme veya açma işlemini geri alır. Taş çekme ve atma geri alınmaz. Son taşını sağdaki alana bırak veya seçip **Taş at** düğmesine bas.
- Duraklatma menüsü kaydetme ve çıkma seçeneklerini içerir. Oyuncu adına dokunarak adını veya avatarını değiştirebilirsin. Kupa simgesi masada skorları, ana ekranda istatistikleri gösterir. Cihazda bir devam kaydı tutulur.

## Bu sürümün masa kuralları

İlk açılış için en az 101 puan veya beş aynı renk ve sayı çifti gerekir. Katlamalı masada her türün sınırı bağımsız artar. Örneğin 115 seri açılırsa sonraki seri 116 ister. Beş çift açılırsa sıradaki çift açılışı altı çift ister. Perler ardışık aynı renk veya farklı renklerde aynı sayıdan oluşur. 13'ten 1'e geçilmez. Çift açan yeni seri açamaz, açık perlere işleyebilir. Seri açan biri masada çift açıldıysa çift ekleyebilir. Elden tüm taşlarını seriyle bitirirken açılış alt sınırı aranmaz.

Biten oyuncu −101, açmayan 202 puan alır. Açanlara kalan sayıların toplamı, elde kalan her gerçek okeye 101 yazılır. Çift açanın kalan taş cezası iki katıdır. Elden bitme, okeyle bitme ve çiftten bitme ayrı ayrı iki katla çarpılır. Bitenin eşine sıfır yazılır. Gösterge bonusu −101, işlek taş, okey atma ve onaylı hatalı açma cezaları +101'dir. Ek puanlar katlanmaz. Deste tükenince son oyuncu turunu tamamlar, bitiş yoksa eller sayılır. En düşük toplam kazanır.


İki bağımsız tarayıcı ile arayüz regresyonu: Playwright ve Chromium kurulduktan sonra `node tests/online-ui.cjs`. Test, gerçek oda motoruna bağlı bir taklit Android köprüsü kullanır; Firebase HTTP taşınmasını test etmez.

1.2'de sunucu işleyicisi gerçek Auth ve Realtime Database emülatörleriyle doğrudan çağrılarak test edildi (Linux/macOS: `DIRECT_HANDLER=1 firebase emulators:exec --project demo-okey-furkan --only auth,database "node functions/emulator.test.cjs"`). Fiziksel cihaz ve canlı Firebase dağıtımı için kendi ortamında kurulum testi yap.
