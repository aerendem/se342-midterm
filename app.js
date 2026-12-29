// Web adresleri (route). Her adres servis.js içindeki bir fonksiyonu çağırır.
import express from 'express';
import * as servis from './servis.js';
import { anaSayfa, gecmisSayfasi } from './sayfalar.js';
import { uyarilariGetir } from './uyari.js';

// Veritabanı kısıt hatalarını anlaşılır mesajlara çevirir.
const KISIT_MESAJLARI = {
  fiyat_teklifleri_tutar_check: "Teklif tutarı 0'dan büyük olmalıdır.",
  fiyat_teklifleri_talep_id_key: 'Bu talep için zaten bir teklif var.',
  fiyat_teklifleri_talep_id_teknisyen_id_fkey: 'Yalnızca talebe atanmış teknisyen teklif verebilir.',
};

function hataMesaji(e) {
  if (KISIT_MESAJLARI[e.constraint]) return KISIT_MESAJLARI[e.constraint];
  if (e.constraint) return `Girilen değer veritabanı kuralına uymuyor (${e.constraint}).`;
  return e.message;
}

export function uygulamaOlustur(db) {
  const app = express();
  app.use(express.urlencoded({ extended: false }));

  // Seçili demo kullanıcı çerezde tutulur. Parola yoktur.
  app.use(async (req, res, next) => {
    const id = (req.headers.cookie ?? '').match(/kullanici=([\w-]+)/)?.[1];
    req.kullanicilar = await servis.kullanicilariGetir(db);
    req.kullanici = req.kullanicilar.find((k) => k.id === id) ?? req.kullanicilar[0];
    req.body ??= {};
    next();
  });

  async function anaSayfaGoster(req, res, { mesaj, hata } = {}) {
    const talepler = await servis.talepleriGetir(db, req.kullanici);
    const uyarilar = await uyarilariGetir(db, req.kullanici);
    res.send(anaSayfa({ kullanici: req.kullanici, kullanicilar: req.kullanicilar, talepler, uyarilar, mesaj, hata }));
  }

  // İşlemi çalıştırır; başarılıysa listeye döner, hatalıysa 400 ve hata mesajı gösterir.
  function islem(mesaj, calistir) {
    return async (req, res) => {
      try {
        await calistir(req.kullanici, req.params.id, req.body);
        res.redirect('/?mesaj=' + encodeURIComponent(mesaj));
      } catch (e) {
        res.status(400);
        await anaSayfaGoster(req, res, { hata: hataMesaji(e) });
      }
    };
  }

  app.get('/', (req, res) => anaSayfaGoster(req, res, { mesaj: req.query.mesaj }));

  app.post('/kullanici', (req, res) => {
    res.cookie('kullanici', req.body.id);
    res.redirect('/');
  });

  app.post('/talep', islem('Talep açıldı.', (k, id, b) => servis.talepAc(db, k, b)));
  app.post('/talep/:id/ata', islem('Talep atandı.', (k, id, b) => servis.teknisyenAta(db, k, id, b.teknisyen_id)));
  app.post('/talep/:id/incele', islem('İnceleme başladı.', (k, id) => servis.incelemeBaslat(db, k, id)));
  app.post('/talep/:id/teklif', islem('Teklif kaydedildi.', (k, id, b) => servis.teklifVer(db, k, id, b)));
  app.post('/talep/:id/karar', islem('Karar kaydedildi.', (k, id, b) => servis.kararVer(db, k, id, b.karar)));
  app.post('/talep/:id/onarim', islem('Onarım başladı.', (k, id) => servis.onarimBaslat(db, k, id)));
  app.post('/talep/:id/tamamla', islem('Talep tamamlandı.', (k, id) => servis.onarimTamamla(db, k, id)));

  app.get('/talep/:id/gecmis', async (req, res) => {
    try {
      const { talep, gecmis } = await servis.gecmisGetir(db, req.kullanici, req.params.id);
      res.send(gecmisSayfasi({ kullanici: req.kullanici, kullanicilar: req.kullanicilar, talep, gecmis }));
    } catch (e) {
      res.status(404);
      await anaSayfaGoster(req, res, { hata: hataMesaji(e) });
    }
  });

  return app;
}
