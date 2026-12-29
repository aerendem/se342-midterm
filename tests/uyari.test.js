// İş yükü uyarısı (FR-09, FR-10) testleri.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { baslat, sifirla, kapat, sorgu, get, post, gerceklesen } from './yardimci.js';

const AYSE = '10000000-0000-4000-8000-000000000001'; // müşteri
const MEHMET = '10000000-0000-4000-8000-000000000002'; // müşteri
const ZEYNEP = '10000000-0000-4000-8000-000000000003'; // servis görevlisi
const ALI = '10000000-0000-4000-8000-000000000004'; // teknisyen
const CAN = '10000000-0000-4000-8000-000000000005'; // teknisyen
const TALEP_5 = '30000000-0000-4000-8000-000000000005'; // teklif_verildi (Ayşe, Ali)

const YENI_TALEP = { tur: 'Tablet', marka_model: 'Lenovo Tab M10', ariza: 'Tablet dokunmaya tepki vermiyor.' };
const ALI_UYARISI = 'Uyarı: Ali Vural üzerinde 3 açık talep var (eşik: 3).';

before(baslat);
beforeEach(sifirla);
after(kapat);

async function acikTalepSayisi(teknisyen) {
  const [satir] = await sorgu(
    `SELECT COUNT(*)::int AS adet FROM servis_talepleri
     WHERE teknisyeni_id = $1 AND durum NOT IN ('reddedildi', 'tamamlandi')`,
    [teknisyen],
  );
  return satir.adet;
}

// Müşteri yeni talep açar, görevli Ali'ye atar. Ali'nin açık talebi 3 olur.
async function aliyeTalepAta() {
  assert.equal((await post('/talep', MEHMET, YENI_TALEP)).durum, 302);
  const [talep] = await sorgu('SELECT id FROM servis_talepleri WHERE ariza_aciklamasi = $1', [YENI_TALEP.ariza]);
  assert.equal((await post(`/talep/${talep.id}/ata`, ZEYNEP, { teknisyen_id: ALI })).durum, 302);
}

// Kullanıcının ana sayfasını ve sayfadaki uyarı metinlerini döndürür.
async function sayfaAc(kullanici) {
  const { durum, html } = await get('/', kullanici);
  assert.equal(durum, 200);
  const uyarilar = [...html.matchAll(/<p class="uyari">(.*?)<\/p>/g)].map((e) => e[1]);
  return { html, uyarilar, ozet: uyarilar.join(' | ') || 'uyarı yok' };
}

test('TC-13 FR-09 2 açık talepte uyarı gösterilmez', async () => {
  const adet = await acikTalepSayisi(ALI);
  const sayfa = await sayfaAc(ZEYNEP);
  gerceklesen('TC-13', `Ali açık talep=${adet}, görevli ekranı: ${sayfa.ozet}`);

  assert.equal(adet, 2);
  assert.deepEqual(sayfa.uyarilar, []);
});

test('TC-14 FR-09/FR-10 3. açık talepte uyarı gösterilir', async () => {
  await aliyeTalepAta();
  const adet = await acikTalepSayisi(ALI);
  const sayfa = await sayfaAc(ZEYNEP);
  gerceklesen('TC-14', `Ali açık talep=${adet}, görevli ekranı: ${sayfa.ozet}`);

  assert.equal(adet, 3);
  assert.deepEqual(sayfa.uyarilar, [ALI_UYARISI]);
  // Uyarı talep listesinden önce gelir.
  assert.ok(sayfa.html.indexOf(ALI_UYARISI) < sayfa.html.indexOf(YENI_TALEP.ariza));
});

test('TC-15 FR-10 Talep kapanınca uyarı kaybolur', async () => {
  await aliyeTalepAta();
  const once = await sayfaAc(ZEYNEP);
  gerceklesen('TC-15', `ret öncesi görevli ekranı: ${once.ozet}`);
  assert.deepEqual(once.uyarilar, [ALI_UYARISI]);

  assert.equal((await post(`/talep/${TALEP_5}/karar`, AYSE, { karar: 'ret' })).durum, 302);
  const adet = await acikTalepSayisi(ALI);
  const sonra = await sayfaAc(ZEYNEP);
  gerceklesen('TC-15', `ret sonrası Ali açık talep=${adet}, görevli ekranı: ${sonra.ozet}`);

  assert.equal(adet, 2);
  assert.deepEqual(sonra.uyarilar, []);
});

test('TC-16 FR-10 Uyarıyı yalnızca yetkili kullanıcı görür', async () => {
  await aliyeTalepAta();
  const ali = await sayfaAc(ALI);
  const can = await sayfaAc(CAN);
  const musteri = await sayfaAc(AYSE);
  gerceklesen('TC-16', `Ali: ${ali.ozet}; Can: ${can.ozet}; müşteri: ${musteri.ozet}`);

  assert.deepEqual(ali.uyarilar, [ALI_UYARISI]);
  assert.deepEqual(can.uyarilar, []);
  assert.deepEqual(musteri.uyarilar, []);
});

// Yeni bir talep açar ve verilen teknisyene atar.
async function talepAta(teknisyen, ariza) {
  assert.equal((await post('/talep', MEHMET, { ...YENI_TALEP, ariza })).durum, 302);
  const [talep] = await sorgu('SELECT id FROM servis_talepleri WHERE ariza_aciklamasi = $1', [ariza]);
  assert.equal((await post(`/talep/${talep.id}/ata`, ZEYNEP, { teknisyen_id: teknisyen })).durum, 302);
}

test('TC-17 FR-09 Eşiğin üstünde uyarı güncel sayıyı gösterir', async () => {
  await talepAta(ALI, 'Arıza A');
  await talepAta(ALI, 'Arıza B');
  const sayfa = await sayfaAc(ZEYNEP);
  gerceklesen('TC-17', `görevli ekranı: ${sayfa.ozet}`);
  assert.deepEqual(sayfa.uyarilar, ['Uyarı: Ali Vural üzerinde 4 açık talep var (eşik: 3).']);
});

test('TC-18 FR-10 Görevli birden çok teknisyenin uyarısını birlikte görür', async () => {
  await talepAta(ALI, 'Arıza A');
  await talepAta(CAN, 'Arıza B');
  await talepAta(CAN, 'Arıza C');
  const sayfa = await sayfaAc(ZEYNEP);
  gerceklesen('TC-18', `görevli ekranı: ${sayfa.ozet}`);
  assert.deepEqual(sayfa.uyarilar, [ALI_UYARISI, 'Uyarı: Can Öztürk üzerinde 3 açık talep var (eşik: 3).']);
});
