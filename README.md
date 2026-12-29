# SE342 Final Projesi: Teknik Servis ve Tamir Takip Sistemi

Ali Eren Demireller (210706902)

Müşteri arızalı cihazı için talep açar, servis görevlisi teknisyen atar, teknisyen inceler ve teklif verir. Müşteri kabul ederse onarım yapılır. Finalde eklenen modül, bir teknisyenin 3 veya daha fazla açık talebi olduğunda uyarı gösterir.

## Çalıştırma

Gereken tek şey **Node.js 20 veya üstü**. Veritabanı ayrıca kurulmaz; PGlite (gömülü PostgreSQL) kullanılır.

```sh
npm install
npm start
```

Tarayıcıda http://localhost:3000 adresini açın. Sağ üstteki listeden kullanıcı değiştirin. Parola yoktur.

- Veriler `veri/` klasöründe saklanır. İlk açılışta `schema.sql` ve `seed.sql` otomatik yüklenir.
- Demo verisine dönmek için uygulamayı durdurup `npm run reset` çalıştırın.
- 3000 portu doluysa: `PORT=3001 npm start`

## Testler

```sh
npm test
```

Testler kendi bellek içi veritabanını kullanır, uygulamanın verisine dokunmaz.

## Hızlı deneme

1. Mehmet Demir olarak yeni talep açın.
2. Zeynep Kaya olarak talebi Ali Vural'a atayın. Ali'nin açık talebi 3 olur ve uyarı görünür.
3. Ali Vural olarak incelemeyi başlatın ve teklif verin.
4. Mehmet Demir olarak teklifi kabul edin (reddederseniz uyarı kaybolur).
5. Ali Vural olarak onarımı başlatıp tamamlayın.
6. "Durum geçmişi" bağlantısıyla adımları görün.

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `server.js` | Uygulamayı başlatır |
| `db.js` | Veritabanını açar, transaction yönetir |
| `servis.js` | FR-01 – FR-08 iş kuralları |
| `uyari.js` | Yeni modül: FR-09, FR-10 |
| `app.js` | Web adresleri |
| `sayfalar.js` | HTML ekranlar |
| `schema.sql`, `seed.sql` | Veritabanı şeması ve demo verisi (vizedekiyle aynı) |
| `tests/` | Otomatik testler |
| `final/yeni-gereksinimler.md` | Yeni gereksinimler ve kabul kriterleri |
| `final/test-tasarimi.md` | Test senaryoları |
| `final/kanitlar/` | Test çıktıları, ekran görüntüleri, Jira dökümü |
| `final/rapor.html`, `final/final-raporu.pdf` | Final raporu |
| `diagrams/use-case-final.png` | Güncellenmiş use case diyagramı |

Jira: [TSERV-29](https://aed-proje.atlassian.net/browse/TSERV-29) · [Final kayıtları](https://aed-proje.atlassian.net/issues/?jql=project%20%3D%20TSERV%20AND%20labels%20%3D%20final)

Vize belgeleri ve PostgreSQL 16 kurulum adımları için: [README-vize.md](README-vize.md)
