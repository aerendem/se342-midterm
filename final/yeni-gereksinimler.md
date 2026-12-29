# Yeni modül: Teknisyen iş yükü uyarısı (Seçenek 3 – Kurallı uyarı)

Seçenek 1 (durum yönetimi) vize kapsamında zaten bulunduğu için Seçenek 3 seçildi. Vize kapsamında iş yükü eşiği veya uyarı yoktur.

## FR-09 Teknisyen iş yükü uyarısı (Jira: TSERV-31)

Bir teknisyene atanmış açık talep sayısı 3 veya daha fazla olduğunda uygulama içi uyarı gösterilir.

Kabul kriterleri:
- 2 açık talepte uyarı gösterilmez.
- 3 ve üzeri açık talepte teknisyenin adı ve açık talep sayısı uyarıda gösterilir.
- `reddedildi` ve `tamamlandi` durumundaki talepler sayılmaz.

## FR-10 Uyarının güncellenmesi ve görünürlüğü (Jira: TSERV-32)

Uyarı, ana sayfa her açıldığında (her işlemden sonra ana sayfaya dönülür) güncel veriyle yeniden hesaplanır ve yalnızca ilgili personele gösterilir.

Kabul kriterleri:
- Yeni atama ile sayı 3'e çıkınca uyarı görünür.
- Bir talep kapanıp sayı 3'ün altına inince uyarı kaybolur.
- Servis görevlisi tüm teknisyenlerin, teknisyen yalnızca kendi uyarısını görür. Müşteri uyarı görmez.

## Tasarım değişiklikleri

- Kod: `uyari.js` eklendi; `app.js` ve `sayfalar.js` uyarıyı gösterecek şekilde güncellendi.
- UML: Use case diyagramına "İş yükü uyarısını görüntüle" eklendi (`diagrams/use-case-final.png`).
- Veritabanı ve ERD: Değişiklik gerekmedi. Uyarı mevcut `servis_talepleri` ve `kullanicilar` tablolarından hesaplanır.
- Durum diyagramı: Yeni durum veya geçiş olmadığı için değişmedi.
