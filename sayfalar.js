// Ekranların HTML çıktısı. Kullanıcıdan gelen her metin esc() ile güvenli hale getirilir.
import { ESIK } from './uyari.js';

export function esc(deger) {
  return String(deger ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const tarih = (d) => (d ? new Date(d).toLocaleString('tr-TR') : '-');

const STIL = `
  body { font-family: Arial, sans-serif; max-width: 960px; margin: 20px auto; padding: 0 12px; color: #1d2420; }
  header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
  .kutu { border: 1px solid #c9d3cc; border-radius: 6px; padding: 12px 16px; margin: 12px 0; }
  .durum { background: #eef3ec; border: 1px solid #205c4b; border-radius: 4px; padding: 2px 6px; font-family: monospace; }
  .basari { background: #e3f4e6; padding: 10px; border-radius: 6px; }
  .hata { background: #fde4e4; padding: 10px; border-radius: 6px; }
  .uyari { background: #fff3cd; border: 1px solid #e0a800; color: #664d03; padding: 10px; border-radius: 6px; }
  form.satir { display: inline-block; margin: 4px 8px 4px 0; }
  input, select, button, textarea { font-size: 14px; padding: 5px; margin: 2px 0; }
  button { cursor: pointer; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #c9d3cc; padding: 6px; text-align: left; }
`;

function sayfa(kullanici, kullanicilar, icerik) {
  const secenekler = kullanicilar
    .map((k) => `<option value="${k.id}" ${k.id === kullanici.id ? 'selected' : ''}>${esc(k.ad_soyad)} (${k.rol})</option>`)
    .join('');
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><title>Teknik Servis</title><style>${STIL}</style></head>
<body>
<header>
  <h2><a href="/" style="color:inherit;text-decoration:none">Teknik Servis ve Tamir Takip Sistemi</a></h2>
  <form method="post" action="/kullanici">
    Kullanıcı: <select name="id" onchange="this.form.submit()">${secenekler}</select>
  </form>
</header>
${icerik}
</body></html>`;
}

function form(talep, islem, icerik) {
  return `<form class="satir" method="post" action="/talep/${talep.id}/${islem}">${icerik}</form>`;
}

// Rol ve duruma göre gösterilecek işlem düğmeleri.
function islemler(t, kullanici, kullanicilar) {
  if (kullanici.rol === 'servis_gorevlisi' && t.durum === 'acik') {
    // Teknisyenler üstte listelenir. Diğer kullanıcılar da seçilebilir; atamayı veritabanı reddeder (FR-02).
    const sirali = [...kullanicilar].sort((a, b) => (b.rol === 'teknisyen') - (a.rol === 'teknisyen'));
    const secenekler = sirali.map((k) => `<option value="${k.id}">${esc(k.ad_soyad)} (${k.rol})</option>`).join('');
    return form(t, 'ata', `<select name="teknisyen_id">${secenekler}</select> <button>Teknisyene ata</button>`);
  }

  if (kullanici.rol === 'musteri' && t.musteri_karari === 'bekliyor') {
    return form(t, 'karar', `<button name="karar" value="kabul">Kabul et</button>
      <button name="karar" value="ret">Reddet</button>`);
  }

  if (kullanici.rol === 'teknisyen') {
    if (t.durum === 'atandi') return form(t, 'incele', '<button>İncelemeyi başlat</button>');
    if (t.durum === 'inceleniyor') {
      return form(t, 'teklif', `<input name="tutar" placeholder="Tutar (TL)" size="10">
        <input name="aciklama" placeholder="Teklif açıklaması" size="35"> <button>Teklif ver</button>`);
    }
    // Düğme kabulden önce de görünür; kabul yoksa veritabanı reddeder (FR-06).
    if (t.durum === 'teklif_verildi') return form(t, 'onarim', '<button>Onarımı başlat</button>');
    if (t.durum === 'onarimda') return form(t, 'tamamla', '<button>Onarımı tamamla ve teslim et</button>');
  }
  return '';
}

function talepKutusu(t, kullanici, kullanicilar) {
  const teklif = t.tutar
    ? `<p><b>Teklif:</b> ${esc(t.tutar)} TL - ${esc(t.teklif_aciklamasi)}<br>
       <b>Karar:</b> ${esc(t.musteri_karari)} ${t.karar_tarihi ? '(' + tarih(t.karar_tarihi) + ')' : ''}</p>`
    : '';
  return `<div class="kutu">
    <b>${esc(t.tur)} - ${esc(t.marka_model)}</b> <span class="durum">${esc(t.durum)}</span>
    <p>${esc(t.ariza_aciklamasi)}</p>
    <p>Müşteri: ${esc(t.musteri)} | Teknisyen: ${esc(t.teknisyen ?? '-')}<br>
       Açılış: ${tarih(t.acilis_tarihi)} | Kapanış: ${tarih(t.kapanis_tarihi)}</p>
    ${teklif}
    ${islemler(t, kullanici, kullanicilar)}
    <a href="/talep/${t.id}/gecmis">Durum geçmişi</a>
  </div>`;
}

const YENI_TALEP = `<form class="kutu" method="post" action="/talep">
  <b>Yeni servis talebi</b><br>
  <input name="tur" placeholder="Cihaz türü">
  <input name="marka_model" placeholder="Marka/model">
  <input name="ariza" placeholder="Arıza açıklaması" size="45">
  <button>Talep aç</button>
</form>`;

export function anaSayfa({ kullanici, kullanicilar, talepler, uyarilar = [], mesaj, hata }) {
  return sayfa(kullanici, kullanicilar, `
    ${uyarilar.map((u) => `<p class="uyari">Uyarı: ${esc(u.ad_soyad)} üzerinde ${u.acik_talep} açık talep var (eşik: ${ESIK}).</p>`).join('')}
    ${mesaj ? `<p class="basari">${esc(mesaj)}</p>` : ''}
    ${hata ? `<p class="hata">Hata: ${esc(hata)}</p>` : ''}
    ${kullanici.rol === 'musteri' ? YENI_TALEP : ''}
    <h3>Servis talepleri (${talepler.length})</h3>
    ${talepler.map((t) => talepKutusu(t, kullanici, kullanicilar)).join('')}`);
}

export function gecmisSayfasi({ kullanici, kullanicilar, talep, gecmis }) {
  const satirlar = gecmis
    .map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.onceki_durum ?? '-')}</td><td>${esc(g.yeni_durum)}</td>
      <td>${esc(g.ad_soyad)} (${esc(g.rol)})</td><td>${tarih(g.zaman)}</td></tr>`)
    .join('');
  return sayfa(kullanici, kullanicilar, `
    <h3>Durum geçmişi: ${esc(talep.marka_model)}</h3>
    <p>${esc(talep.ariza_aciklamasi)}</p>
    <table><tr><th>#</th><th>Önceki durum</th><th>Yeni durum</th><th>Değiştiren</th><th>Zaman</th></tr>${satirlar}</table>
    <p><a href="/">Listeye dön</a></p>`);
}
