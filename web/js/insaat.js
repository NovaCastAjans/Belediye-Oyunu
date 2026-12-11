"use strict";
// insaat.js — haritada boş yere dokun: arsa satın al, üzerine bina yap, kiraya ver

const YAPILAR = [
  { id: "apt", ad: "Apartman", ikon: "🏢", maliyet: 12e6, sure: 6, deg: 1.3, kira: 0.0065 },
  { id: "site", ad: "Konut sitesi", ikon: "🏘️", maliyet: 30e6, sure: 9, deg: 1.35, kira: 0.0070 },
  { id: "plaza", ad: "İş merkezi", ikon: "🏙️", maliyet: 45e6, sure: 11, deg: 1.3, kira: 0.0078 },
  { id: "avm", ad: "Alışveriş merkezi", ikon: "🛍️", maliyet: 80e6, sure: 15, deg: 1.28, kira: 0.0090 },
];
const IMAR_HARCI = 0.04;     // başkan değilsen belediyeye ödenen harç (maliyetin %4'ü)

function arsaTikla(lat, lng) {
  if (!oyun || !H || dialogAcik() || acikPanel) return;
  if (H.zoom() < 16) return;
  if (Math.abs(lat - sehir.lat) > 0.2 || Math.abs(lng - sehir.lng) > 0.25) return log("🟫 Arsa sadece şehir sınırları içinde alınabilir.", "kotu");
  const id = "arsa_" + Math.round(lat * 1e5) + "_" + Math.round(lng * 1e5);
  if (oyun.sahip[id]) return mulkAc(id);
  const mh = oyun.mah[mahIdx({ lat, lng })];
  const p = {
    id, ad: "Arsa (" + mh.ad + ")", kat: "Arsa", ikon: "🟫", lat, lng,
    baz: 3.5e6 * sehir.fiyat * (0.8 + 0.4 * Math.random()), kira: 0, hasar: 0, carpan: 1, sig: false, alis: 0, arsa: true,
  };
  const f = deger(p);
  dialog("🟫 Boş arsa", `${esc(mh.ad)} mahallesi.<br>Fiyat: <b>${tl(f)}</b><br>Satın alıp üzerine apartman, site, iş merkezi veya AVM yapabilirsin. Arsa değeri endeksle ve mahalle gelişimiyle değişir.`, [
    { etiket: `Satın al (${tl(f)})`, pasif: oyun.nakit < f, fn: () => {
      oyun.nakit -= f; p.alis = f; oyun.sahip[id] = p; mulkEkle(p);
      log(`🟫 ${p.ad} satın alındı (−${tl(f)}). Üzerine bina yapmak için dokun.`, "iyi"); ses("iyi"); yenile();
    } },
    { etiket: "Vazgeç", ikinci: true },
  ]);
}

function insaatAc(p) {
  if (p.insaat) {
    const y = YAPILAR.find(x => x.id === p.insaat.tur);
    return dialog(`🚧 ${y.ikon} ${y.ad} inşaatı`, `${esc(p.ad)}<br>Kalan süre: <b>${p.insaat.kalan} ay</b><br>Bitince kiraya verilir.`, [
      { etiket: "Tamam", ikinci: true },
    ]);
  }
  const sec = YAPILAR.map(y => {
    const c = y.maliyet * sehir.fiyat, harc = mayorMu() ? 0 : c * IMAR_HARCI, top = c + harc;
    return {
      etiket: `${y.ikon} ${y.ad} — ${tl(top)} • ${y.sure} ay`, pasif: oyun.nakit < top,
      fn: () => {
        oyun.nakit -= top; p.insaat = { tur: y.id, kalan: y.sure, maliyet: c }; p.ikon = "🚧"; p.kat = "İnşaat";
        ikonGuncelle(p.id);
        log(`🚧 ${p.ad}: ${y.ad} inşaatı başladı (−${tl(top)}, ${y.sure} ay)`, "siy");
        if (mayorMu() && Math.random() < 0.12) {
          oyun.skandal += 4; log("📰 Başkanın kendi arsasına izin vermesi basında tartışıldı! (skandal +4)", "kotu");
          haber("📰 Belediye başkanı kendi arsasına imar izni verdi iddiası", "siyaset");
        }
        yenile();
      },
    };
  });
  sec.push({ etiket: `💰 Arsayı sat (+${tl(deger(p) * (1 - KOMISYON))})`, ikinci: true, fn: () => mulkSat(p.id) });
  sec.push({ etiket: "Kapat", ikinci: true });
  dialog(`🟫 ${esc(p.ad)}`, `Arsa değeri: <b>${tl(deger(p))}</b> • Alış: ${tl(p.alis)}<br>Üzerine ne yapalım? Maliyet şehre göre ölçeklenir.${mayorMu() ? "<br>Başkan olduğun için imar harcı yok (ama skandal riski var)." : "<br>İmar harcı maliyetin %4'ü."}`, sec);
}

function insaatAylik() {
  Object.values(oyun.sahip).forEach(p => {
    if (!p.insaat) return;
    p.insaat.kalan--;
    if (p.insaat.kalan > 0) return;
    const y = YAPILAR.find(x => x.id === p.insaat.tur);
    let ek = 0;
    if (Math.random() < 0.15) { ek = p.insaat.maliyet * 0.08; oyun.nakit -= ek; log(`🧱 ${p.ad}: maliyet aştı (−${tl(ek)})`, "kotu"); }
    const yeni = deger(p) + p.insaat.maliyet * y.deg;
    p.arsa = false; p.kat = y.ad; p.ikon = y.ikon; p.kira = y.kira;
    p.alis += p.insaat.maliyet + ek;
    p.baz = yeni / (oyun.endeks * bolgeC(p) * mahCarpan(p) * (p.carpan || 1));
    delete p.insaat;
    ikonGuncelle(p.id);
    log(`🏗️ ${y.ikon} ${y.ad} tamamlandı: ${p.ad} • değer ${tl(deger(p))}, kira ${tl(kiraAy(p))}/ay`, "iyi");
    haber(`🏗️ ${sehir.ad}'da yeni ${y.ad.toLowerCase()} hizmete girdi`, "piyasa"); ses("oy");
  });
}
