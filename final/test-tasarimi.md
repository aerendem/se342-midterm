# Test Tasarımı

Bu belge, testler çalıştırılmadan önce hazırlanmıştır. Mevcut gereksinimlerin testleri `tests/mevcut.test.js` dosyasındadır.

## Ortak kurallar

- Uygulama, bellekteki veritabanıyla rastgele bir portta başlatılır. Her testten önce veritabanı temizlenip `seed.sql` verisi yeniden yüklenir.
- İşlemler HTTP üzerinden, `kullanici=<id>` çereziyle yapılır. Sonuç veritabanından da kontrol edilir.
- Başarılı POST işlemi yönlendirme (3xx), reddedilen POST işlemi istemci hatası (4xx) döndürür. Sayfalarda yalnızca ilgili içeriğin bulunmasına bakılır.

## Kullanılan seed verisi

| Ad | Kimlik | Başlangıç durumu |
| --- | --- | --- |
| Ayşe Yılmaz | `10000000-0000-4000-8000-000000000001` | Müşteri |
| Mehmet Demir | `10000000-0000-4000-8000-000000000002` | Müşteri |
| Zeynep Kaya | `10000000-0000-4000-8000-000000000003` | Servis görevlisi |
| Ali Vural | `10000000-0000-4000-8000-000000000004` | Teknisyen |
| Can Öztürk | `10000000-0000-4000-8000-000000000005` | Teknisyen |
| Talep 1 | `30000000-0000-4000-8000-000000000001` | `tamamlandi` (Ayşe, Ali) |
| Talep 3 | `30000000-0000-4000-8000-000000000003` | `atandi` (Ayşe, Ali) |
| Talep 4 | `30000000-0000-4000-8000-000000000004` | `inceleniyor`, teklif yok (Mehmet, Can) |
| Talep 5 | `30000000-0000-4000-8000-000000000005` | `teklif_verildi`, 2750 TL, karar bekliyor (Ayşe, Ali) |

## Mevcut gereksinimler (FR-01..FR-08)

### TC-01: Müşteri servis talebi açar

- **Test ID:** TC-01
- **Gereksinim ID:** FR-01
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır.
- **Test verisi:** Mehmet Demir; cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza `Tablet dokunmaya tepki vermiyor.`
- **Adımlar:**
  1. `POST /talep` ile talebi gönder.
  2. Talebi, cihazı ve durum geçmişini veritabanından oku.
  3. `GET /` ile müşterinin listesini aç.
- **Beklenen sonuç:** İşlem başarılı olur. Talep ve cihaz Mehmet Demir adına, girilen bilgilerle kaydedilir. Durum `acik` olur. Geçmişte önceki durumu boş, yeni durumu `acik` olan ve Mehmet Demir'in yaptığı tek kayıt bulunur. Talep listede görünür.

### TC-02: Boş arıza açıklaması reddedilir

- **Test ID:** TC-02
- **Gereksinim ID:** FR-01
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır.
- **Test verisi:** Mehmet Demir; cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza boş.
- **Adımlar:**
  1. Talep sayısını oku.
  2. `POST /talep` ile talebi gönder.
  3. Talep sayısını yeniden oku.
- **Beklenen sonuç:** İşlem reddedilir ve talep sayısı değişmez.

### TC-03: Görevli talebi teknisyene atar

- **Test ID:** TC-03
- **Gereksinim ID:** FR-02
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Mehmet Demir yeni bir talep açmış, talep `acik` durumunda.
- **Test verisi:** Zeynep Kaya; atanacak kişi Can Öztürk.
- **Adımlar:**
  1. `POST /talep/:id/ata` ile atamayı gönder.
  2. Talebi ve son geçmiş kaydını oku.
- **Beklenen sonuç:** İşlem başarılı olur. Durum `atandi`, teknisyen Can Öztürk olur. Geçmişe Zeynep Kaya'nın yaptığı `acik` → `atandi` kaydı yazılır.

### TC-04: Teknisyen olmayan kullanıcıya atama reddedilir

- **Test ID:** TC-04
- **Gereksinim ID:** FR-02
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Mehmet Demir yeni bir talep açmış, talep `acik` durumunda.
- **Test verisi:** Zeynep Kaya; atanacak kişi Ayşe Yılmaz (müşteri).
- **Adımlar:**
  1. `POST /talep/:id/ata` ile atamayı gönder.
  2. Talebi ve geçmişini oku.
  3. Aynı atamayı doğrudan SQL ile dene.
- **Beklenen sonuç:** İşlem reddedilir. Durum `acik`, teknisyen boş kalır; geçmişte tek kayıt vardır. Veritabanı doğrudan atamayı da reddeder.

### TC-05: Atanmış teknisyen incelemeyi başlatır

- **Test ID:** TC-05
- **Gereksinim ID:** FR-03
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 3 `atandi` durumunda.
- **Test verisi:** Ali Vural; Talep 3.
- **Adımlar:**
  1. `POST /talep/:id/incele` isteğini gönder.
  2. Talebi ve son geçmiş kaydını oku.
- **Beklenen sonuç:** İşlem başarılı olur. Durum `inceleniyor` olur. Geçmişe Ali Vural'ın yaptığı `atandi` → `inceleniyor` kaydı yazılır.

### TC-06: Atanmamış teknisyen teklif veremez

- **Test ID:** TC-06
- **Gereksinim ID:** FR-03, FR-04
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 4 Can Öztürk'te, `inceleniyor` durumunda.
- **Test verisi:** Ali Vural; Talep 4; tutar `500`, açıklama `Kapak contası değişimi.`
- **Adımlar:**
  1. `POST /talep/:id/teklif` ile teklifi gönder.
  2. Talebi ve tekliflerini oku.
- **Beklenen sonuç:** İşlem reddedilir. Teklif kaydedilmez, durum `inceleniyor` kalır.

### TC-07: Teklif tutarı 0 reddedilir, 0.01 kabul edilir

- **Test ID:** TC-07
- **Gereksinim ID:** FR-04
- **Tür:** Sınır değer
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 4 `inceleniyor` durumunda, teklifi yok.
- **Test verisi:** Can Öztürk; Talep 4; tutar `0` ve `0.01`, açıklama `Kapak contası değişimi.`
- **Adımlar:**
  1. `POST /talep/:id/teklif` ile `0` tutarlı teklifi gönder ve veritabanını kontrol et.
  2. Aynı teklifi `0.01` tutarıyla gönder ve veritabanını kontrol et.
- **Beklenen sonuç:** `0` reddedilir; teklif oluşmaz ve durum `inceleniyor` kalır. `0.01` kabul edilir; `bekliyor` kararlı tek teklif oluşur ve durum `teklif_verildi` olur.

### TC-08: Aynı talebe ikinci teklif reddedilir

- **Test ID:** TC-08
- **Gereksinim ID:** FR-04
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 5'in 2750 TL'lik teklifi var.
- **Test verisi:** Ali Vural; Talep 5; tutar `1000`, açıklama `İkinci teklif.`
- **Adımlar:**
  1. `POST /talep/:id/teklif` ile ikinci teklifi gönder.
  2. Talebi ve tekliflerini oku.
- **Beklenen sonuç:** İşlem reddedilir. 2750 TL'lik tek teklif kalır, durum `teklif_verildi` olarak kalır.

### TC-09: Müşteri teklifi reddeder, talep kapanır

- **Test ID:** TC-09
- **Gereksinim ID:** FR-05
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 5'in teklifi karar bekliyor.
- **Test verisi:** Ayşe Yılmaz; Talep 5; karar `ret`. Ardından Ali Vural.
- **Adımlar:**
  1. `POST /talep/:id/karar` ile ret kararını gönder.
  2. Talebi ve teklifi oku.
  3. Ali Vural olarak `POST /talep/:id/onarim` isteğini gönder.
- **Beklenen sonuç:** Karar `ret` olur ve karar tarihi yazılır. Durum `reddedildi` olur ve kapanış tarihi yazılır. Onarım başlatma girişimi reddedilir, durum `reddedildi` kalır.

### TC-10: Teklif kabul edilmeden onarım başlatılamaz

- **Test ID:** TC-10
- **Gereksinim ID:** FR-06
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 5'in teklifi karar bekliyor.
- **Test verisi:** Ali Vural; Talep 5.
- **Adımlar:**
  1. `POST /talep/:id/onarim` isteğini gönder.
  2. Talebi ve teklifi oku.
  3. Durumu doğrudan SQL ile `onarimda` yapmayı dene.
- **Beklenen sonuç:** İşlem reddedilir. Karar `bekliyor`, durum `teklif_verildi` kalır. Veritabanı doğrudan geçişi de reddeder.

### TC-11: Talebin açılıştan tamamlanmaya uçtan uca akışı

- **Test ID:** TC-11
- **Gereksinim ID:** FR-01, FR-02, FR-03, FR-04, FR-05, FR-06, FR-07, FR-08
- **Tür:** Entegrasyon (uçtan uca)
- **Ön koşullar:** Veritabanı seed verisiyle hazır.
- **Test verisi:** Mehmet Demir; cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza `Tablet dokunmaya tepki vermiyor.` Atayan Zeynep Kaya, teknisyen Can Öztürk; teklif `1500`, açıklama `Dokunmatik panel değişimi.`, karar `kabul`.
- **Adımlar:**
  1. Mehmet Demir talebi açar.
  2. Zeynep Kaya talebi Can Öztürk'e atar.
  3. Can Öztürk incelemeyi başlatır.
  4. Can Öztürk teklif verir.
  5. Mehmet Demir teklifi kabul eder.
  6. Can Öztürk onarımı başlatır.
  7. Can Öztürk onarımı tamamlar.
  8. Geçmişi veritabanından oku ve `GET /talep/:id/gecmis` sayfasını aç.
- **Beklenen sonuç:** Her adım başarılıdır ve durum sırasıyla `acik`, `atandi`, `inceleniyor`, `teklif_verildi` olur. Kabulde 1500 TL'lik teklifin kararı `kabul` olur, karar tarihi yazılır, durum `teklif_verildi` kalır. Sonra durum `onarimda` ve `tamamlandi` olur, kapanış tarihi yazılır. Geçmişte 6 kayıt vardır; önceki ve yeni durumlar birbirini izler, değiştirenler sırasıyla Mehmet, Zeynep ve dört kez Can'dır, zamanlar doludur. Sayfada durumlar bu sırayla görünür.

### TC-12: Talep 1 geçmişi kronolojik sırayla listelenir

- **Test ID:** TC-12
- **Gereksinim ID:** FR-08
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Talep 1 `tamamlandi` durumunda.
- **Test verisi:** Ayşe Yılmaz; Talep 1.
- **Adımlar:**
  1. Talep 1'in geçmişini veritabanından zamana göre oku.
  2. `GET /talep/:id/gecmis` sayfasını aç.
- **Beklenen sonuç:** 6 kayıt vardır: `acik`, `atandi`, `inceleniyor`, `teklif_verildi`, `onarimda`, `tamamlandi`. Önceki ve yeni durumlar birbirini izler; değiştirenler sırasıyla Ayşe, Zeynep ve dört kez Ali'dir. Zamanlar doludur ve geriye gitmez. Sayfa açılır (200) ve durumlar bu sırayla görünür.

## Yeni modül: İş yükü uyarısı (FR-09, FR-10)

Bir teknisyenin açık talep sayısı 3'e ulaşınca veya 3'ü geçince ana sayfanın üstünde uyarı gösterilir. Uyarı her sayfa açılışında yeniden hesaplanır. Servis görevlisi tüm teknisyenlerin, teknisyen yalnızca kendi uyarısını görür; müşteri uyarı görmez. Testler `tests/uyari.test.js` dosyasındadır.

### TC-13: 2 açık talepte uyarı gösterilmez

- **Test ID:** TC-13
- **Gereksinim ID:** FR-09
- **Tür:** Normal / sınır değer (eşik altı)
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2 açık talebi var (Talep 3 ve Talep 5).
- **Test verisi:** Zeynep Kaya; Ali Vural'ın seed talepleri.
- **Adımlar:**
  1. Ali Vural'ın açık talep sayısını veritabanından oku.
  2. Zeynep Kaya olarak `GET /` ile ana sayfayı aç.
- **Beklenen sonuç:** Açık talep sayısı 2'dir. Sayfa açılır (200) ve uyarı gösterilmez.

### TC-14: 3. açık talepte uyarı gösterilir

- **Test ID:** TC-14
- **Gereksinim ID:** FR-09, FR-10
- **Tür:** Sınır değer + entegrasyon
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2 açık talebi var (Talep 3 ve Talep 5).
- **Test verisi:** Mehmet Demir yeni talep açar (cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza `Tablet dokunmaya tepki vermiyor.`); Zeynep Kaya talebi Ali Vural'a atar.
- **Adımlar:**
  1. Mehmet Demir `POST /talep` ile yeni talep açar.
  2. Zeynep Kaya `POST /talep/:id/ata` ile talebi Ali Vural'a atar.
  3. Ali Vural'ın açık talep sayısını oku.
  4. Zeynep Kaya olarak `GET /` ile ana sayfayı aç.
- **Beklenen sonuç:** Açık talep sayısı 3 olur. Görevli ana sayfanın üstünde, talep listesinden önce `Uyarı: Ali Vural üzerinde 3 açık talep var (eşik: 3).` uyarısını görür.

### TC-15: Talep kapanınca uyarı kaybolur

- **Test ID:** TC-15
- **Gereksinim ID:** FR-10
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2 açık talebi var (Talep 3 ve Talep 5).
- **Test verisi:** Mehmet Demir yeni talep açar (cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza `Tablet dokunmaya tepki vermiyor.`); Zeynep Kaya talebi Ali Vural'a atar. Ardından Ayşe Yılmaz Talep 5 için `ret` kararı verir.
- **Adımlar:**
  1. Mehmet Demir `POST /talep` ile yeni talep açar.
  2. Zeynep Kaya `POST /talep/:id/ata` ile talebi Ali Vural'a atar.
  3. Zeynep Kaya olarak ana sayfada uyarının göründüğünü kontrol et.
  4. Ayşe Yılmaz `POST /talep/:id/karar` ile Talep 5'in teklifini reddeder.
  5. Açık talep sayısını oku ve Zeynep Kaya olarak ana sayfayı yeniden aç.
- **Beklenen sonuç:** Önce `Uyarı: Ali Vural üzerinde 3 açık talep var (eşik: 3).` uyarısı görünür. Ret sonrası açık talep sayısı 2'ye düşer ve uyarı kaybolur.

### TC-16: Uyarıyı yalnızca yetkili kullanıcı görür

- **Test ID:** TC-16
- **Gereksinim ID:** FR-10
- **Tür:** Negatif
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2 açık talebi var (Talep 3 ve Talep 5). Can Öztürk'ün 1 açık talebi var.
- **Test verisi:** Mehmet Demir yeni talep açar (cihaz türü `Tablet`, marka/model `Lenovo Tab M10`, arıza `Tablet dokunmaya tepki vermiyor.`); Zeynep Kaya talebi Ali Vural'a atar. Sayfayı açanlar: Ali Vural, Can Öztürk, Ayşe Yılmaz.
- **Adımlar:**
  1. Mehmet Demir `POST /talep` ile yeni talep açar.
  2. Zeynep Kaya `POST /talep/:id/ata` ile talebi Ali Vural'a atar.
  3. Ali Vural olarak ana sayfayı aç.
  4. Can Öztürk olarak ana sayfayı aç.
  5. Ayşe Yılmaz (müşteri) olarak ana sayfayı aç.
- **Beklenen sonuç:** Ali Vural kendi uyarısını görür: `Uyarı: Ali Vural üzerinde 3 açık talep var (eşik: 3).` Can Öztürk ve Ayşe Yılmaz hiçbir uyarı görmez.

### TC-17: Eşiğin üstünde uyarı güncel sayıyı gösterir

- **Test ID:** TC-17
- **Gereksinim ID:** FR-09
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2 açık talebi var.
- **Test verisi:** Mehmet Demir iki yeni talep açar; Zeynep Kaya ikisini de Ali Vural'a atar.
- **Adımlar:**
  1. İki yeni talep aç ve ikisini de Ali Vural'a ata.
  2. Zeynep Kaya olarak ana sayfayı aç.
- **Beklenen sonuç:** `Uyarı: Ali Vural üzerinde 4 açık talep var (eşik: 3).` uyarısı görünür.

### TC-18: Görevli birden çok teknisyenin uyarısını birlikte görür

- **Test ID:** TC-18
- **Gereksinim ID:** FR-10
- **Tür:** Normal
- **Ön koşullar:** Veritabanı seed verisiyle hazır. Ali Vural'ın 2, Can Öztürk'ün 1 açık talebi var.
- **Test verisi:** Mehmet Demir üç yeni talep açar; Zeynep Kaya birini Ali Vural'a, ikisini Can Öztürk'e atar.
- **Adımlar:**
  1. Ali Vural'a bir, Can Öztürk'e iki yeni talep ata.
  2. Zeynep Kaya olarak ana sayfayı aç.
- **Beklenen sonuç:** Ali Vural ve Can Öztürk için 3 açık talep gösteren iki uyarı birlikte görünür.
