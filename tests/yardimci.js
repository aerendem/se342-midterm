// Test yardımcıları: uygulamayı bellekteki veritabanıyla başlatır ve HTTP isteği gönderir.
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import { veritabaniAc } from '../db.js';
import { uygulamaOlustur } from '../app.js';

const sqlOku = (dosya) => readFileSync(new URL('../' + dosya, import.meta.url), 'utf8');

let db;
let sunucu;
let adres;

// Uygulamayı rastgele bir portta, bellekteki veritabanıyla başlatır.
export async function baslat() {
  db = await veritabaniAc();
  sunucu = uygulamaOlustur(db).listen(0, '127.0.0.1');
  await once(sunucu, 'listening');
  adres = `http://127.0.0.1:${sunucu.address().port}`;
}

// Aynı veritabanını temizleyip seed verisini yeniden yükler.
export async function sifirla() {
  await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await db.exec(sqlOku('schema.sql'));
  await db.exec(sqlOku('seed.sql'));
}

export async function kapat() {
  sunucu.closeAllConnections();
  await new Promise((bitti) => sunucu.close(bitti));
  await db.close();
}

// Veritabanından satırları okur.
export async function sorgu(sql, parametreler = []) {
  const { rows } = await db.query(sql, parametreler);
  return rows;
}

async function istek(yol, kullanici, secenekler = {}) {
  const yanit = await fetch(adres + yol, {
    ...secenekler,
    headers: { cookie: `kullanici=${kullanici}` },
    redirect: 'manual',
  });
  return { durum: yanit.status, html: await yanit.text() };
}

export function get(yol, kullanici) {
  return istek(yol, kullanici);
}

// Form verisi gönderir. Yönlendirme izlenmez.
export function post(yol, kullanici, veri = {}) {
  return istek(yol, kullanici, { method: 'POST', body: new URLSearchParams(veri) });
}

// Gözlenen sonucu test çıktısına yazar.
export function gerceklesen(testId, sonuc) {
  console.log(`[${testId}] Gerçekleşen: ${sonuc}`);
}
