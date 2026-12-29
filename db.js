// Veritabanı: vizedeki schema.sql ve seed.sql dosyaları değiştirilmeden çalıştırılır.
// PGlite, uygulamanın içinde çalışan gerçek bir PostgreSQL'dir; ayrıca kurulum gerekmez.
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sqlOku = (dosya) => readFileSync(new URL(dosya, import.meta.url), 'utf8');

// klasor verilirse veri diske yazılır, verilmezse bellekte tutulur (testler için).
export async function veritabaniAc(klasor) {
  const db = new PGlite(klasor);
  await db.waitReady;

  const { rows } = await db.query("SELECT to_regclass('kullanicilar') AS tablo");
  if (!rows[0].tablo) {
    // Şema ve demo verisi birlikte kurulur; hata olursa ikisi de geri alınır.
    await db.transaction((tx) => tx.exec(sqlOku('./schema.sql') + '\n' + sqlOku('./seed.sql')));
  }
  return db;
}

// Bir işlemi tek transaction içinde yapar. Hata olursa her şey geri alınır.
// İşlemi yapan kişi app.kullanici_id ile tetikleyiciye iletilir (FR-08, V-05).
export function islemYap(db, kullaniciId, is) {
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('app.kullanici_id', $1, true)", [kullaniciId]);
    return is(tx);
  });
}
