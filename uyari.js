// Yeni modül (Seçenek 3): Teknisyen iş yükü uyarısı.
// Bir teknisyenin açık talep sayısı eşiğe ulaşırsa uyarı gösterilir.

export const ESIK = 3;

// FR-09 ve FR-10: Uyarı her sayfa açılışında veritabanından yeniden hesaplanır.
// Görevli tüm teknisyenlerin, teknisyen yalnızca kendi uyarısını görür.
export async function uyarilariGetir(db, kullanici) {
  if (kullanici.rol === 'musteri') return [];

  const { rows } = await db.query(
    `SELECT k.ad_soyad, COUNT(*)::int AS acik_talep
     FROM servis_talepleri t
     JOIN kullanicilar k ON k.id = t.teknisyeni_id
     WHERE t.durum IN ('atandi', 'inceleniyor', 'teklif_verildi', 'onarimda')
       AND ($1 = 'servis_gorevlisi' OR t.teknisyeni_id = $2)
     GROUP BY k.id, k.ad_soyad
     HAVING COUNT(*) >= $3
     ORDER BY acik_talep DESC, k.ad_soyad`,
    [kullanici.rol, kullanici.id, ESIK],
  );
  return rows;
}
