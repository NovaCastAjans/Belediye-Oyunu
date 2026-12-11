"use strict";
// game.js — aylık döngü, yeni oyun/devam, başlangıç ekranı, düğme bağlantıları

let otoTimer = null;

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;

function ayGec() {
  if (!oyun || dialogAcik()) return;
  oyun.gun++;
  const my = mayorMu();

  // 1) Şehir metrikleri
  const tah = tahsisKullanilan();
  TAH.forEach(k => {
    const t = clamp(20 + tah[k] * 2.2 * mayEtki(k) + oyun.pb[k] + (my ? 0 : oyun.aiSkill), 0, 100);
    oyun.m[k] = clamp(oyun.m[k] + (t - oyun.m[k]) * 0.2, 0, 100);
  });

  // 2) Emlak endeksi
  const v = my ? oyun.vergi : 1;
  const drift = 0.007 + (refah() - 50) * 0.0002 + (PARTILER[oyun.baskanParti].etki.drift || 0) - (v - 1) * 0.01;
  const ch = drift + gauss() * 0.012;
  oyun.endeks = Math.max(0.4, oyun.endeks * (1 + ch));
  oyun.trend = oyun.trend * 0.8 + ch * 0.2;
  oyun.bolge.forEach(b => { b.c += (1 - b.c) * 0.08; });
  oyun.bolge = oyun.bolge.filter(b => Math.abs(1 - b.c) > 0.02);

  // 3) Kişisel gelir-gider
  const kira = aylikKira();
  let gider = 0;
  Object.values(oyun.sahip).forEach(p => {
    const d = deger(p);
    gider += d * 0.0006 * v;                 // emlak vergisi
    if (p.sig) gider += d * 0.0004;          // sigorta primi
  });
  const faiz = oyun.borc * FAIZ;
  let isletme = 0;
  Object.values(oyun.kirada).forEach(p => {   // kiraladığın dükkanları işlet
    const s = isletmeAy(p);
    p.sonNet = s.net;
    isletme += s.net;
    p.hasar = Math.max(0, p.hasar - 0.12);    // ev sahibi hasarı yavaş yavaş onarır
    ikonGuncelle(p.id);
  });
  oyun.nakit += kira - gider - faiz + isletme;
  const net = kira - gider - faiz + isletme;
  log(`📅 Ay ${oyun.gun} — Kira +${fmt(kira)}${Object.keys(oyun.kirada).length ? ", İşletme " + (isletme >= 0 ? "+" : "−") + fmt(Math.abs(isletme)) : ""}, Gider −${fmt(gider + faiz)}, Net ${net >= 0 ? "+" : "−"}${fmt(Math.abs(net))} • Emlak ${ch >= 0 ? "▲" : "▼"}%${Math.abs(ch * 100).toFixed(1)}`, net >= 0 ? "iyi" : "kotu");

  // 4) Belediye kasası ve projeler (sadece başkanken)
  if (my) {
    oyun.kasa += gelirAy() * (1 - GIDER_PAYI * mayEtki("gider"));
    ANLASMALAR.forEach(a => {
      if (oyun.anlasma[a.id]) {
        oyun.kasa += gelirAy() * a.gelir;
        oyun.anlasma[a.id]--;
        if (oyun.anlasma[a.id] <= 0) { delete oyun.anlasma[a.id]; log(`🤝 ${a.ad} sona erdi.`, "kotu"); }
      }
    });
    oyun.projeler = oyun.projeler.filter(pr => {
      pr.kalan--;
      if (pr.kalan <= 0) {
        const d = PROJELER.find(x => x.id === pr.id);
        for (const k in d.bonus) oyun.pb[k] = clamp(oyun.pb[k] + d.bonus[k], 0, 30);
        log(`🏗️ ${d.ikon} ${d.ad} tamamlandı!`, "iyi");
        oyun.gb.aile = clamp(oyun.gb.aile + 1.5, -25, 25);
        oyun.tamam.push(d.id); haber(`🏗️ ${sehir.ad}: ${d.ad} tamamlandı`, "yerel");
        return false;
      }
      return true;
    });
  }

  // 5) Siyasi değerler sönümü
  oyun.kampanya *= 0.97; oyun.skandal *= 0.94;
  GRUP.forEach(k => { oyun.gb[k] *= 0.96; });

  // 5b) Rakip partiler, ittifaklar, görüşmeler
  siyasetAylik();
  ekAylik();

  // 6) Afet
  const zf = (ZORLUK[oyun.zorluk] || ZORLUK.normal).afet;
  if (Math.random() < (0.12 + (oyun.m.afet < 40 ? 0.04 : 0)) * zf) afetUret();
  mansetUret(ch);

  // 7) Borç/icra
  icraKontrol();
  gecmisEkle();

  yenile();

  if (oyun.gun >= oyun.sonrakiSecim) { secimYap(); return; }
  if (oyun.gun % 3 === 0) gundemAc();
}

function icraKontrol() {
  if (oyun.nakit >= 0) return;
  const liste = Object.values(oyun.sahip).sort((a, b) => deger(a) - deger(b));
  while (oyun.nakit < 0 && liste.length) {
    const p = liste.shift();
    const net = deger(p) * (1 - p.hasar * 0.5) * (1 - KOMISYON);
    oyun.nakit += net;
    delete oyun.sahip[p.id];
    p.sig = false; p.carpan = 1; p.hasar = 0; poi[p.id] = p;
    ikonGuncelle(p.id);
    log(`⚖️ İCRA: ${p.ad} borç için satıldı (+${tl(net)})`, "kotu");
  }
  if (oyun.nakit < 0) { oyun.borc += -oyun.nakit; oyun.nakit = 0; log("⚖️ Nakit yetmedi, açık borca eklendi.", "kotu"); }
}

function icraBitti() {}

function otoDurdur() {
  if (otoTimer) { clearInterval(otoTimer); otoTimer = null; }
  $("auto-btn").textContent = "▶️";
}
function otoAc() {
  if (!oyun) return;
  if (otoTimer) return otoDurdur();
  otoTimer = setInterval(ayGec, ayar.hiz);
  $("auto-btn").textContent = "⏸️";
}

async function basla(o) {
  otoDurdur();
  oyun = o;
  ["kirada", "iliski", "aiKamp", "rakipHasar", "gorusmeKd"].forEach(k => { oyun[k] = oyun[k] || {}; });
  ["sozler", "tamam", "haberler", "gecmis", "aiIttifak"].forEach(k => { oyun[k] = oyun[k] || []; });
  oyun.zorluk = oyun.zorluk || "normal";
  sehir = SEHIRLER[oyun.sehirKey];
  dq = [];
  if (!oyun.meclis) meclisKur();
  if (!oyun.mah) mahKur();
  if (!oyun.fiyat) ticKur();
  if (!oyun.yat) yatKur();
  if (!oyun.sb) sbKur();
  if (!oyun.ulus) ulusKur();
  Object.keys(PARTI_EK).forEach(k => { PARTILER[k].lider = PARTI_EK[k].lider; });
  if (ROL_SIRA[oyun.ulus.rol] >= 2) PARTILER[oyun.parti].lider = "Sen";
  oyun.basarim = oyun.basarim || {};
  if (oyun.kasa === 0 && mayorMu()) oyun.kasa = gelirAy() * 2;
  $("log").innerHTML = "";
  $("sehir-adi").textContent = sehir.ad;
  $("parti-rozet").textContent = PARTILER[oyun.parti].ikon;
  menuKapat();
  panelKapat();
  $("dialog").classList.add("gizli");
  $("oyun").classList.remove("gizli");
  guncelle(); havaGuncelle();
  await haritaKur(ayar.harita, null);
  const P = PARTILER[oyun.parti];
  log(`🏛️ ${sehir.ad} — partin: ${P.ad}. ${mayorMu() ? "Belediye başkanısın." : "Muhalefettesin, " + PARTILER[oyun.baskanParti].kisa + " yönetiyor."}`, "iyi");
  log(`🗳️ İlk seçime ${secimeKalan()} ay var. Diğer partilerle görüş, ittifak kur, mülk al!`, "siy");
  if (!oyun.haberler.length) haber(`📰 ${sehir.ad}'da ${PARTI_LISTESI.length} parti seçim yarışında`, "siyaset");
  kaydet();
}

document.addEventListener("click", e => {
  const b = e.target.closest("#nav button[data-p]");
  if (b) panelAc(b.dataset.p);
});
$("tur-btn").onclick = ayGec;
$("auto-btn").onclick = otoAc;
$("mod-btn").onclick = haritaDegistir;
$("menu-btn").onclick = () => { otoDurdur(); menuAc("duraklat"); };
document.querySelectorAll(".panel-kapat").forEach(b => b.onclick = () => panelKapat());
menuBaslat();
