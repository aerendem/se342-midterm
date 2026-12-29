// İş kuralları. Her fonksiyon vizedeki bir gereksinime karşılık gelir.
// Veritabanında zaten bulunan kurallar (tetikleyici, CHECK, UNIQUE, FK) veritabanına bırakılır.
import { islemYap } from './db.js';

function hata(mesaj) {
  throw new Error(mesaj);
}

function rolKontrol(kullanici, rol) {
  if (kullanici.rol !== rol) hata(`Bu işlemi yalnızca '${rol}' rolündeki kullanıcı yapabilir.`);
}

// Talebi okur ve işlem bitene kadar kilitler.
async function talepBul(tx, talepId) {
  const { rows } = await tx.query('SELECT * FROM servis_talepleri WHERE id = $1', [talepId]);
  if (rows.length === 0) hata('Talep bulunamadı.');
  return rows[0];
}

function durumKontrol(talep, beklenen) {
  if (talep.durum !== beklenen) {
    hata(`Bu işlem yalnızca '${beklenen}' durumunda yapılabilir (şu an: '${talep.durum}').`);
  }
}

function atananTeknisyenKontrol(talep, kullanici) {
  rolKontrol(kullanici, 'teknisyen');
  if (talep.teknisyeni_id !== kullanici.id) hata('Bu talep size atanmamış.');
}

// ---------- Okuma ----------

export async function kullanicilariGetir(db) {
  const { rows } = await db.query('SELECT id, ad_soyad, rol FROM kullanicilar ORDER BY id');
  return rows;
}

// Müşteri kendi taleplerini, teknisyen kendisine atananları, görevli hepsini görür.
export async function talepleriGetir(db, kullanici) {
  const { rows } = await db.query(
    `SELECT t.*, c.tur, c.marka_model, m.ad_soyad AS musteri, tek.ad_soyad AS teknisyen,
            f.tutar, f.aciklama AS teklif_aciklamasi, f.musteri_karari, f.karar_tarihi
     FROM servis_talepleri t
     JOIN cihazlar c ON c.id = t.cihaz_id
     JOIN kullanicilar m ON m.id = t.musteri_id
     LEFT JOIN kullanicilar tek ON tek.id = t.teknisyeni_id
     LEFT JOIN fiyat_teklifleri f ON f.talep_id = t.id
     WHERE $1 = 'servis_gorevlisi' OR t.musteri_id = $2 OR t.teknisyeni_id = $2
     ORDER BY t.acilis_tarihi DESC, t.id DESC`,
    [kullanici.rol, kullanici.id],
  );
  return rows;
}

// ---------- FR-01: Talep aç ----------

export function talepAc(db, kullanici, { tur = '', marka_model = '', ariza = '' }) {
  rolKontrol(kullanici, 'musteri');
  if (!tur.trim()) hata('Cihaz türü boş olamaz.');
  if (!marka_model.trim()) hata('Marka/model boş olamaz.');
  if (!ariza.trim()) hata('Arıza açıklaması boş olamaz.');

  return islemYap(db, kullanici.id, async (tx) => {
    // Cihaz her zaman işlemi yapan müşteri adına kaydedilir (V-01).
    const cihaz = await tx.query(
      'INSERT INTO cihazlar (musteri_id, tur, marka_model) VALUES ($1, $2, $3) RETURNING id',
      [kullanici.id, tur.trim(), marka_model.trim()],
    );
    // Durum varsayılan olarak 'acik' olur; ilk geçmiş kaydını tetikleyici yazar.
    const talep = await tx.query(
      `INSERT INTO servis_talepleri (musteri_id, cihaz_id, ariza_aciklamasi)
       VALUES ($1, $2, $3) RETURNING id`,
      [kullanici.id, cihaz.rows[0].id, ariza.trim()],
    );
    return talep.rows[0].id;
  });
}

// ---------- FR-02: Teknisyene ata ----------

export function teknisyenAta(db, kullanici, talepId, teknisyenId) {
  rolKontrol(kullanici, 'servis_gorevlisi');
  if (!teknisyenId) hata('Bir teknisyen seçin.');

  return islemYap(db, kullanici.id, async (tx) => {
    durumKontrol(await talepBul(tx, talepId), 'acik');
    // Teknisyen olmayan kişiye atamayı tetikleyici reddeder.
    await tx.query(
      "UPDATE servis_talepleri SET teknisyeni_id = $1, durum = 'atandi' WHERE id = $2",
      [teknisyenId, talepId],
    );
  });
}

// ---------- FR-03: İncelemeyi başlat ----------

export function incelemeBaslat(db, kullanici, talepId) {
  return islemYap(db, kullanici.id, async (tx) => {
    const talep = await talepBul(tx, talepId);
    atananTeknisyenKontrol(talep, kullanici);
    durumKontrol(talep, 'atandi');
    await tx.query("UPDATE servis_talepleri SET durum = 'inceleniyor' WHERE id = $1", [talepId]);
  });
}

// ---------- FR-04: Fiyat teklifi ver ----------

export function teklifVer(db, kullanici, talepId, { tutar = '', aciklama = '' }) {
  rolKontrol(kullanici, 'teknisyen');
  tutar = tutar.trim().replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(tutar)) hata('Geçerli bir tutar girin (örnek: 1500.50).');
  if (!aciklama.trim()) hata('Teklif açıklaması boş olamaz.');

  return islemYap(db, kullanici.id, async (tx) => {
    const talep = await talepBul(tx, talepId);
    // Önce kayıt denenir. Veritabanı şunları reddeder:
    // atanmamış teknisyen (FK), ikinci teklif (UNIQUE), tutar <= 0 (CHECK).
    await tx.query(
      `INSERT INTO fiyat_teklifleri (talep_id, teknisyen_id, tutar, aciklama)
       VALUES ($1, $2, $3, $4)`,
      [talepId, kullanici.id, tutar, aciklama.trim()],
    );
    durumKontrol(talep, 'inceleniyor'); // Uymazsa kayıt geri alınır.
    await tx.query("UPDATE servis_talepleri SET durum = 'teklif_verildi' WHERE id = $1", [talepId]);
  });
}

// ---------- FR-05: Teklifi kabul et veya reddet ----------

export function kararVer(db, kullanici, talepId, karar) {
  rolKontrol(kullanici, 'musteri');
  if (karar !== 'kabul' && karar !== 'ret') hata("Karar 'kabul' veya 'ret' olmalıdır.");

  return islemYap(db, kullanici.id, async (tx) => {
    const talep = await talepBul(tx, talepId);
    if (talep.musteri_id !== kullanici.id) hata('Bu talep size ait değil.');
    durumKontrol(talep, 'teklif_verildi');

    const sonuc = await tx.query(
      `UPDATE fiyat_teklifleri SET musteri_karari = $1, karar_tarihi = now()
       WHERE talep_id = $2 AND musteri_karari = 'bekliyor'`,
      [karar, talepId],
    );
    if (sonuc.affectedRows === 0) hata('Karar bekleyen bir teklif yok.');

    // Kabulde durum değişmez. Rette talep kapanır.
    if (karar === 'ret') {
      await tx.query(
        "UPDATE servis_talepleri SET durum = 'reddedildi', kapanis_tarihi = now() WHERE id = $1",
        [talepId],
      );
    }
  });
}

// ---------- FR-06: Onarımı başlat ----------

export function onarimBaslat(db, kullanici, talepId) {
  return islemYap(db, kullanici.id, async (tx) => {
    const talep = await talepBul(tx, talepId);
    atananTeknisyenKontrol(talep, kullanici);
    durumKontrol(talep, 'teklif_verildi');
    // Kabul edilmiş teklif yoksa tetikleyici reddeder.
    await tx.query("UPDATE servis_talepleri SET durum = 'onarimda' WHERE id = $1", [talepId]);
  });
}

// ---------- FR-07: Onarımı tamamla ----------

export function onarimTamamla(db, kullanici, talepId) {
  return islemYap(db, kullanici.id, async (tx) => {
    const talep = await talepBul(tx, talepId);
    atananTeknisyenKontrol(talep, kullanici);
    durumKontrol(talep, 'onarimda');
    await tx.query(
      "UPDATE servis_talepleri SET durum = 'tamamlandi', kapanis_tarihi = now() WHERE id = $1",
      [talepId],
    );
  });
}

// ---------- FR-08: Durum geçmişi ----------

export async function gecmisGetir(db, kullanici, talepId) {
  const talepler = await talepleriGetir(db, kullanici);
  const talep = talepler.find((t) => t.id === talepId);
  if (!talep) hata('Talep bulunamadı veya görme yetkiniz yok.');

  const { rows } = await db.query(
    `SELECT g.onceki_durum, g.yeni_durum, g.zaman, k.ad_soyad, k.rol
     FROM durum_gecmisleri g
     JOIN kullanicilar k ON k.id = g.degistiren_id
     WHERE g.talep_id = $1
     ORDER BY g.zaman, g.id`,
    [talepId],
  );
  return { talep, gecmis: rows };
}
