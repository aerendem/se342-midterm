// Mevcut gereksinimlerin (FR-01..FR-08) testleri. Sonradan regresyon testi olarak da çalıştırılır.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { baslat, sifirla, kapat, sorgu, get, post, gerceklesen } from './yardimci.js';

// seed.sql içindeki kimlikler
const AYSE = '10000000-0000-4000-8000-000000000001'; // müşteri
const MEHMET = '10000000-0000-4000-8000-000000000002'; // müşteri
const ZEYNEP = '10000000-0000-4000-8000-000000000003'; // servis görevlisi
const ALI = '10000000-0000-4000-8000-000000000004'; // teknisyen
const CAN = '10000000-0000-4000-8000-000000000005'; // teknisyen

const TALEP_1 = '30000000-0000-4000-8000-000000000001'; // tamamlandi (Ayşe, Ali)
const TALEP_3 = '30000000-0000-4000-8000-000000000003'; // atandi (Ayşe, Ali)
const TALEP_4 = '30000000-0000-4000-8000-000000000004'; // inceleniyor (Mehmet, Can)
const TALEP_5 = '30000000-0000-4000-8000-000000000005'; // teklif_verildi (Ayşe, Ali)

const YENI_TALEP = { tur: 'Tablet', marka_model: 'Lenovo Tab M10', ariza: 'Tablet dokunmaya tepki vermiyor.' };
const TAM_AKIS = ['acik', 'atandi', 'inceleniyor', 'teklif_verildi', 'onarimda', 'tamamlandi'];

before(baslat);
beforeEach(sifirla);
after(kapat);

// Başarılı işlem yönlendirir (3xx), reddedilen işlem istemci hatası verir (4xx).
function basarili(yanit) {
  assert.ok(yanit.durum >= 300 && yanit.durum < 400, `Yönlendirme bekleniyordu, HTTP ${yanit.durum} geldi`);
}

function reddedildi(yanit) {
  assert.ok(yanit.durum >= 400 && yanit.durum < 500, `Ret bekleniyordu, HTTP ${yanit.durum} geldi`);
}

async function talepOku(id) {
  const [talep] = await sorgu('SELECT * FROM servis_talepleri WHERE id = $1', [id]);
  return talep;
}

function teklifOku(id) {
  return sorgu('SELECT * FROM fiyat_teklifleri WHERE talep_id = $1', [id]);
}

function gecmisOku(id) {
  return sorgu('SELECT * FROM durum_gecmisleri WHERE talep_id = $1 ORDER BY zaman, id', [id]);
}

async function talepSayisi() {
  const [satir] = await sorgu('SELECT COUNT(*)::int AS adet FROM servis_talepleri');
  return satir.adet;
}

// Seed verisinde 'acik' talep olmadığı için yeni bir talep açar.
async function yeniTalepAc() {
  basarili(await post('/talep', MEHMET, YENI_TALEP));
  const [talep] = await sorgu('SELECT * FROM servis_talepleri WHERE ariza_aciklamasi = $1', [YENI_TALEP.ariza]);
  return talep.id;
}

// Durumlar sayfada verilen sırayla geçiyor mu?
function siraylaGeciyor(html, durumlar) {
  let konum = 0;
  for (const durum of durumlar) {
    konum = html.indexOf(durum, konum);
    if (konum === -1) return false;
    konum += durum.length;
  }
  return true;
}

test('TC-01 FR-01 Müşteri servis talebi açar', async () => {
  const yanit = await post('/talep', MEHMET, YENI_TALEP);
  const [talep] = await sorgu(
    `SELECT t.*, c.tur, c.marka_model, c.musteri_id AS cihaz_sahibi
     FROM servis_talepleri t JOIN cihazlar c ON c.id = t.cihaz_id
     WHERE t.ariza_aciklamasi = $1`,
    [YENI_TALEP.ariza],
  );
  const gecmis = talep ? await gecmisOku(talep.id) : [];
  gerceklesen('TC-01', `HTTP ${yanit.durum}, durum=${talep?.durum}, cihaz=${talep?.tur} ${talep?.marka_model}, geçmiş kaydı=${gecmis.length}`);

  basarili(yanit);
  assert.equal(talep.durum, 'acik');
  assert.equal(talep.musteri_id, MEHMET);
  assert.equal(talep.cihaz_sahibi, MEHMET);
  assert.equal(talep.tur, YENI_TALEP.tur);
  assert.equal(talep.marka_model, YENI_TALEP.marka_model);
  assert.equal(gecmis.length, 1);
  assert.equal(gecmis[0].onceki_durum, null);
  assert.equal(gecmis[0].yeni_durum, 'acik');
  assert.equal(gecmis[0].degistiren_id, MEHMET);

  const liste = await get('/', MEHMET);
  assert.ok(liste.html.includes(YENI_TALEP.ariza));
});

test('TC-02 FR-01 Boş arıza açıklaması reddedilir', async () => {
  const once = await talepSayisi();
  const yanit = await post('/talep', MEHMET, { ...YENI_TALEP, ariza: '' });
  const sonra = await talepSayisi();
  gerceklesen('TC-02', `HTTP ${yanit.durum}, talep sayısı ${once} -> ${sonra}`);

  reddedildi(yanit);
  assert.equal(sonra, once);
});

test('TC-03 FR-02 Görevli talebi teknisyene atar', async () => {
  const id = await yeniTalepAc();
  const yanit = await post(`/talep/${id}/ata`, ZEYNEP, { teknisyen_id: CAN });
  const talep = await talepOku(id);
  const son = (await gecmisOku(id)).at(-1);
  gerceklesen('TC-03', `HTTP ${yanit.durum}, durum=${talep.durum}, teknisyen=${talep.teknisyeni_id}, geçmiş=${son.onceki_durum} -> ${son.yeni_durum}`);

  basarili(yanit);
  assert.equal(talep.durum, 'atandi');
  assert.equal(talep.teknisyeni_id, CAN);
  assert.equal(son.onceki_durum, 'acik');
  assert.equal(son.yeni_durum, 'atandi');
  assert.equal(son.degistiren_id, ZEYNEP);
});

test('TC-04 FR-02 Teknisyen olmayan kullanıcıya atama reddedilir', async () => {
  const id = await yeniTalepAc();
  const yanit = await post(`/talep/${id}/ata`, ZEYNEP, { teknisyen_id: AYSE });
  const talep = await talepOku(id);
  const gecmis = await gecmisOku(id);
  gerceklesen('TC-04', `HTTP ${yanit.durum}, durum=${talep.durum}, teknisyen=${talep.teknisyeni_id}, geçmiş kaydı=${gecmis.length}`);

  reddedildi(yanit);
  assert.equal(talep.durum, 'acik');
  assert.equal(talep.teknisyeni_id, null);
  assert.equal(gecmis.length, 1);

  // Kural veritabanında da geçerli olmalı.
  await assert.rejects(
    sorgu("UPDATE servis_talepleri SET teknisyeni_id = $1, durum = 'atandi' WHERE id = $2", [AYSE, id]),
  );
});

test('TC-05 FR-03 Atanmış teknisyen incelemeyi başlatır', async () => {
  const yanit = await post(`/talep/${TALEP_3}/incele`, ALI);
  const talep = await talepOku(TALEP_3);
  const son = (await gecmisOku(TALEP_3)).at(-1);
  gerceklesen('TC-05', `HTTP ${yanit.durum}, durum=${talep.durum}, geçmiş=${son.onceki_durum} -> ${son.yeni_durum}`);

  basarili(yanit);
  assert.equal(talep.durum, 'inceleniyor');
  assert.equal(son.onceki_durum, 'atandi');
  assert.equal(son.yeni_durum, 'inceleniyor');
  assert.equal(son.degistiren_id, ALI);
});

test('TC-06 FR-03/FR-04 Atanmamış teknisyen teklif veremez', async () => {
  const yanit = await post(`/talep/${TALEP_4}/teklif`, ALI, { tutar: '500', aciklama: 'Kapak contası değişimi.' });
  const talep = await talepOku(TALEP_4);
  const teklifler = await teklifOku(TALEP_4);
  gerceklesen('TC-06', `HTTP ${yanit.durum}, durum=${talep.durum}, teklif sayısı=${teklifler.length}`);

  reddedildi(yanit);
  assert.equal(talep.durum, 'inceleniyor');
  assert.equal(teklifler.length, 0);
});

test('TC-07 FR-04 Teklif tutarı 0 reddedilir, 0.01 kabul edilir', async () => {
  const aciklama = 'Kapak contası değişimi.';

  const sifir = await post(`/talep/${TALEP_4}/teklif`, CAN, { tutar: '0', aciklama });
  const sifirSonrasi = await teklifOku(TALEP_4);
  const sifirDurum = (await talepOku(TALEP_4)).durum;
  gerceklesen('TC-07', `tutar 0: HTTP ${sifir.durum}, durum=${sifirDurum}, teklif sayısı=${sifirSonrasi.length}`);
  reddedildi(sifir);
  assert.equal(sifirSonrasi.length, 0);
  assert.equal(sifirDurum, 'inceleniyor');

  const kurus = await post(`/talep/${TALEP_4}/teklif`, CAN, { tutar: '0.01', aciklama });
  const teklifler = await teklifOku(TALEP_4);
  const talep = await talepOku(TALEP_4);
  gerceklesen('TC-07', `tutar 0.01: HTTP ${kurus.durum}, durum=${talep.durum}, kayıtlı tutar=${teklifler[0]?.tutar}`);
  basarili(kurus);
  assert.equal(teklifler.length, 1);
  assert.equal(Number(teklifler[0].tutar), 0.01);
  assert.equal(teklifler[0].musteri_karari, 'bekliyor');
  assert.equal(talep.durum, 'teklif_verildi');
});

test('TC-08 FR-04 Aynı talebe ikinci teklif reddedilir', async () => {
  const yanit = await post(`/talep/${TALEP_5}/teklif`, ALI, { tutar: '1000', aciklama: 'İkinci teklif.' });
  const teklifler = await teklifOku(TALEP_5);
  const talep = await talepOku(TALEP_5);
  gerceklesen('TC-08', `HTTP ${yanit.durum}, durum=${talep.durum}, teklif sayısı=${teklifler.length}, tutar=${teklifler[0]?.tutar}`);

  reddedildi(yanit);
  assert.equal(teklifler.length, 1);
  assert.equal(Number(teklifler[0].tutar), 2750);
  assert.equal(talep.durum, 'teklif_verildi');
});

test('TC-09 FR-05 Müşteri teklifi reddeder, talep kapanır', async () => {
  const yanit = await post(`/talep/${TALEP_5}/karar`, AYSE, { karar: 'ret' });
  const talep = await talepOku(TALEP_5);
  const [teklif] = await teklifOku(TALEP_5);
  gerceklesen('TC-09', `HTTP ${yanit.durum}, karar=${teklif.musteri_karari}, durum=${talep.durum}, kapanış tarihi=${talep.kapanis_tarihi ? 'dolu' : 'boş'}`);

  basarili(yanit);
  assert.equal(teklif.musteri_karari, 'ret');
  assert.ok(teklif.karar_tarihi);
  assert.equal(talep.durum, 'reddedildi');
  assert.ok(talep.kapanis_tarihi);

  // Reddedilen talepte onarım başlamaz.
  reddedildi(await post(`/talep/${TALEP_5}/onarim`, ALI));
  assert.equal((await talepOku(TALEP_5)).durum, 'reddedildi');
});

test('TC-10 FR-06 Teklif kabul edilmeden onarım başlatılamaz', async () => {
  const yanit = await post(`/talep/${TALEP_5}/onarim`, ALI);
  const talep = await talepOku(TALEP_5);
  const [teklif] = await teklifOku(TALEP_5);
  gerceklesen('TC-10', `HTTP ${yanit.durum}, karar=${teklif.musteri_karari}, durum=${talep.durum}`);

  reddedildi(yanit);
  assert.equal(teklif.musteri_karari, 'bekliyor');
  assert.equal(talep.durum, 'teklif_verildi');

  // Kural veritabanında da geçerli olmalı.
  await assert.rejects(sorgu("UPDATE servis_talepleri SET durum = 'onarimda' WHERE id = $1", [TALEP_5]));
});

test('TC-11 FR-01..FR-08 Talebin açılıştan tamamlanmaya uçtan uca akışı', async () => {
  const id = await yeniTalepAc();
  assert.equal((await talepOku(id)).durum, 'acik');

  basarili(await post(`/talep/${id}/ata`, ZEYNEP, { teknisyen_id: CAN }));
  assert.equal((await talepOku(id)).durum, 'atandi');

  basarili(await post(`/talep/${id}/incele`, CAN));
  assert.equal((await talepOku(id)).durum, 'inceleniyor');

  basarili(await post(`/talep/${id}/teklif`, CAN, { tutar: '1500', aciklama: 'Dokunmatik panel değişimi.' }));
  assert.equal((await talepOku(id)).durum, 'teklif_verildi');

  // Kabulde karar yazılır, durum değişmez.
  basarili(await post(`/talep/${id}/karar`, MEHMET, { karar: 'kabul' }));
  const [teklif] = await teklifOku(id);
  const kabulSonrasi = (await talepOku(id)).durum;
  gerceklesen('TC-11', `kabul sonrası: karar=${teklif.musteri_karari}, durum=${kabulSonrasi}`);
  assert.equal(Number(teklif.tutar), 1500);
  assert.equal(teklif.musteri_karari, 'kabul');
  assert.ok(teklif.karar_tarihi);
  assert.equal(kabulSonrasi, 'teklif_verildi');

  basarili(await post(`/talep/${id}/onarim`, CAN));
  assert.equal((await talepOku(id)).durum, 'onarimda');

  basarili(await post(`/talep/${id}/tamamla`, CAN));
  const talep = await talepOku(id);
  const gecmis = await gecmisOku(id);
  const durumlar = gecmis.map((g) => g.yeni_durum);
  gerceklesen('TC-11', `son durum=${talep.durum}, kapanış tarihi=${talep.kapanis_tarihi ? 'dolu' : 'boş'}, geçmiş=${durumlar.join(' > ')}`);

  assert.equal(talep.durum, 'tamamlandi');
  assert.ok(talep.kapanis_tarihi);
  assert.deepEqual(durumlar, TAM_AKIS);
  assert.deepEqual(gecmis.map((g) => g.onceki_durum), [null, ...TAM_AKIS.slice(0, -1)]);
  assert.deepEqual(gecmis.map((g) => g.degistiren_id), [MEHMET, ZEYNEP, CAN, CAN, CAN, CAN]);
  assert.ok(gecmis.every((g) => g.zaman));

  const sayfa = await get(`/talep/${id}/gecmis`, MEHMET);
  assert.equal(sayfa.durum, 200);
  assert.ok(siraylaGeciyor(sayfa.html, TAM_AKIS));
});

test('TC-12 FR-08 Talep 1 geçmişi kronolojik sırayla listelenir', async () => {
  const gecmis = await gecmisOku(TALEP_1);
  const durumlar = gecmis.map((g) => g.yeni_durum);
  const sayfa = await get(`/talep/${TALEP_1}/gecmis`, AYSE);
  const sirali = siraylaGeciyor(sayfa.html, TAM_AKIS);
  gerceklesen('TC-12', `HTTP ${sayfa.durum}, kayıt=${gecmis.length}, sıra=${durumlar.join(' > ')}, sayfada sıralı=${sirali}`);

  assert.equal(gecmis.length, 6);
  assert.deepEqual(durumlar, TAM_AKIS);
  assert.deepEqual(gecmis.map((g) => g.onceki_durum), [null, ...TAM_AKIS.slice(0, -1)]);
  assert.deepEqual(gecmis.map((g) => g.degistiren_id), [AYSE, ZEYNEP, ALI, ALI, ALI, ALI]);
  gecmis.forEach((g, i) => {
    assert.ok(g.zaman);
    if (i > 0) assert.ok(new Date(g.zaman) >= new Date(gecmis[i - 1].zaman));
  });
  assert.equal(sayfa.durum, 200);
  assert.ok(sirali);
});
