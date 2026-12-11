"use strict";
// baskanlar.js — diğer şehirlerin belediye başkanlarıyla ilişkiler, kardeş şehir / ticaret / afet yardım anlaşmaları

const BASKAN_AD = ["Mehmet Yıldırım", "Ayşe Korkmaz", "Mustafa Demir", "Fatma Aksoy", "Hasan Çelik", "Zeynep Arslan", "Ali Kurt", "Emine Şahin", "Burak Öztürk", "Selin Aydın", "Orhan Polat", "Gül Taşkın"];
const SB_ANLASMA = [
  { id: "kardes", ad: "Kardeş şehir", ikon: "🤝", il: 40, oran: 0.30, acik: "Her ay kasaya gelir (%1,2) ve esnaf desteği" },
  { id: "ticaret", ad: "Ticaret anlaşması", ikon: "🚚", il: 25, oran: 0.15, acik: "Bu şehirle sevkiyatta taşıma ücreti yok" },
  { id: "afet", ad: "Afet yardım anlaşması", ikon: "🆘", il: 55, oran: 0.25, acik: "Afette bu şehir kasana yardım yollar" },
];

function sbKur() {
  oyun.sb = {};
  Object.keys(SEHIRLER).filter(k => k !== oyun.sehirKey).forEach((k, i) => {
    const parti = PARTI_LISTESI[Math.floor(hash(oyun.seed % 1000 + i, 21) * PARTI_LISTESI.length)];
    oyun.sb[k] = { ad: BASKAN_AD[(i * 5 + oyun.seed) % 12], parti, il: Math.round(5 + (parti === oyun.parti ? 15 : 0) + uyum(oyun.parti, parti) * 15), an: {}, kd: 0 };
  });
}

function sbGorus(k) {
  const s = oyun.sb[k];
  if (oyun.gun < s.kd) return;
  const t = mayorMu() ? gelirAy() * 0.005 : 100000;
  if (mayorMu() ? oyun.kasa < t : oyun.nakit < t) return;
  if (mayorMu()) oyun.kasa -= t; else oyun.nakit -= t;
  s.il = clamp(s.il + 5 + Math.random() * 4, 0, 100); s.kd = oyun.gun + 2;
  log(`🌍 ${SEHIRLER[k].ad} Başkanı ${s.ad} ile görüştün. İlişki: ${Math.round(s.il)}`, "iyi");
  yenile();
}

function sbAnlasma(k, a) {
  const s = oyun.sb[k], t = gelirAy() * a.oran;
  if (!mayorMu() || s.il < a.il || oyun.kasa < t || s.an[a.id]) return;
  oyun.kasa -= t; s.an[a.id] = true;
  if (a.id === "kardes") oyun.gb.esnaf = clamp(oyun.gb.esnaf + 3, -25, 25);
  log(`${a.ikon} ${SEHIRLER[k].ad} ile ${a.ad.toLowerCase()} imzalandı (−${fmt(t)})`, "iyi");
  haber(`${a.ikon} ${sehir.ad} ve ${SEHIRLER[k].ad} arasında ${a.ad.toLowerCase()} imzalandı`, "yerel"); ses("oy");
  yenile();
}

const tasOran = (k, h) => ((oyun.sb[k] && oyun.sb[k].an.ticaret) || (oyun.sb[h] && oyun.sb[h].an.ticaret)) ? 0 : TAS;

// Afet olunca anlaşmalı şehirler yardım yollar
function sehirYardim() {
  if (!mayorMu()) return;
  Object.keys(oyun.sb).forEach(k => {
    const s = oyun.sb[k];
    if (s.an.afet && s.il >= 30) {
      const y = gelirAy() * 0.4;
      oyun.kasa += y; s.il = clamp(s.il + 3, 0, 100);
      log(`🆘 ${SEHIRLER[k].ad} afet yardımı gönderdi (+${fmt(y)})`, "iyi");
      haber(`🆘 ${SEHIRLER[k].ad} Belediyesi ${sehir.ad}'a afet yardımı yolladı`, "yerel");
    }
  });
}

function sbAylik() {
  const keys = Object.keys(oyun.sb);
  keys.forEach(k => {
    const s = oyun.sb[k];
    s.il = clamp(s.il - (s.an.kardes ? 0.3 : (oyun.gun > s.kd + 3 ? 1 : 0)), 0, 100);
    if (s.il < 10) for (const a in s.an) { delete s.an[a]; log(`💔 ${SEHIRLER[k].ad} ile ilişkiler bozuldu, anlaşmalar sona erdi`, "kotu"); }
    if (s.an.kardes && mayorMu()) oyun.kasa += gelirAy() * 0.012;
    // başkan değişimi
    if (oyun.gun % DONEM === 0 && Math.random() < 0.6) {
      const eski = s.parti;
      s.parti = PARTI_LISTESI[Math.floor(Math.random() * PARTI_LISTESI.length)];
      s.ad = BASKAN_AD[Math.floor(Math.random() * BASKAN_AD.length)];
      s.il = Math.round(s.il * 0.5 + uyum(oyun.parti, s.parti) * 15);
      haber(`🗳️ ${SEHIRLER[k].ad}'da seçim: ${PARTILER[s.parti].kisa} kazandı, yeni başkan ${s.ad}`, "siyaset");
    }
  });
  // yardım talebi
  if (!dialogAcik() && Math.random() < 0.06) {
    const k = keys[Math.floor(Math.random() * keys.length)], s = oyun.sb[k], t = mayorMu() ? gelirAy() * 0.1 : 200000;
    const ode = () => mayorMu() ? (oyun.kasa >= t) : (oyun.nakit >= t);
    dialog(`🌍 ${SEHIRLER[k].ad} yardım istiyor`, `Başkan ${s.ad}: "Şehrimizde sel felaketi yaşandı, dayanışma bekliyoruz."`, [
      { etiket: `Yardım gönder (${fmt(t)})`, pasif: !ode(), fn: () => { if (mayorMu()) oyun.kasa -= t; else oyun.nakit -= t; s.il = clamp(s.il + 14, 0, 100); log(`🌍 ${SEHIRLER[k].ad}'a yardım gönderdin`, "iyi"); yenile(); } },
      { etiket: "Reddet", ikinci: true, fn: () => { s.il = clamp(s.il - 8, 0, 100); yenile(); } },
    ]);
  }
}

function sbCiz() {
  let h = `<p class="kucuk">Diğer şehirlerin başkanlarıyla ilişkini geliştir. Anlaşmalar için başkan olmalı ve yeterli ilişki puanına ulaşmalısın. İlişki zamanla soğur.</p>`;
  Object.keys(oyun.sb).forEach(k => {
    const s = oyun.sb[k], P = PARTILER[s.parti];
    h += `<div class="pkart"><div class="pk-ust"><span class="ikon">${P.ikon}</span><div><b>${SEHIRLER[k].ad}</b><small>Başkan ${s.ad} • ${P.kisa} • ${ilEtiket(s.il)}</small></div></div>${bar("İlişki: " + ilEtiket(s.il), s.il, ilSayiRenk(s.il))}<div class="pk-btn">`;
    h += `<button data-g="${k}" ${oyun.gun < s.kd ? "disabled" : ""}>☕ Görüş</button>`;
    SB_ANLASMA.forEach(a => {
      const var_ = s.an[a.id], t = gelirAy() * a.oran;
      h += `<button data-k="${k}" data-a="${a.id}" title="${a.acik}" ${var_ || !mayorMu() || s.il < a.il || oyun.kasa < t ? "disabled" : ""}>${a.ikon} ${var_ ? "✅" : a.ad.split(" ")[0]}${var_ ? "" : " (" + a.il + "+)"}</button>`;
    });
    h += "</div></div>";
  });
  h += SB_ANLASMA.map(a => `<div class="kucuk">${a.ikon} <b>${a.ad}</b> (${a.il}+ ilişki, kasadan %${a.oran * 100} aylık gelir): ${a.acik}</div>`).join("");
  $("sehirler-icerik").innerHTML = h;
  document.querySelectorAll("#sehirler-icerik [data-g]").forEach(b => b.onclick = () => sbGorus(b.dataset.g));
  document.querySelectorAll("#sehirler-icerik [data-a]").forEach(b => b.onclick = () => sbAnlasma(b.dataset.k, SB_ANLASMA.find(a => a.id === b.dataset.a)));
}
