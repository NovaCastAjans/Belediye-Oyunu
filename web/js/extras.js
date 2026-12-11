"use strict";
// extras.js — ses/titreşim, başarımlar, hava ve gece, şehirler arası ticaret, seçim gecesi, aylık ek işler

// ---------- Ses ve titreşim ----------
let actx = null;
function ses(t) {
  if (!ayar.ses) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const tonlar = { iyi: [[660, .08], [880, .1]], kotu: [[300, .12], [220, .16]], afet: [[120, .3], [90, .4]], oy: [[520, .1], [660, .1], [784, .2]], tik: [[500, .04]] }[t] || [];
    let ts = actx.currentTime;
    tonlar.forEach(([f, d]) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = t === "afet" ? "sawtooth" : "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.07, ts); g.gain.exponentialRampToValueAtTime(0.001, ts + d);
      o.connect(g); g.connect(actx.destination); o.start(ts); o.stop(ts + d); ts += d * 0.9;
    });
    if (ayar.titresim && navigator.vibrate) navigator.vibrate(t === "afet" ? [200, 80, 200] : t === "kotu" ? 60 : 20);
  } catch (e) {}
}

// ---------- Başarımlar ----------
const BASARIMLAR = [
  { id: "ilk", ad: "İlk Mülk", ikon: "🏠", acik: "İlk dükkanını satın al", ok: () => Object.keys(oyun.sahip).length >= 1 },
  { id: "bes", ad: "Portföy Sahibi", ikon: "🏘️", acik: "5 mülke sahip ol", ok: () => Object.keys(oyun.sahip).length >= 5 },
  { id: "girisim", ad: "Girişimci", ikon: "🔑", acik: "3 dükkan kirala ve işlet", ok: () => Object.keys(oyun.kirada).length >= 3 },
  { id: "elli", ad: "50 Milyon", ikon: "💰", acik: "Net varlık 50M TL", ok: () => netVarlik() >= 50e6 },
  { id: "yuz", ad: "Yüz Milyonluk", ikon: "💎", acik: "Net varlık 100M TL", ok: () => netVarlik() >= 100e6 },
  { id: "baskan", ad: "Sayın Başkan", ikon: "🏛️", acik: "Belediye başkanı ol", ok: () => mayorMu() },
  { id: "cogunluk", ad: "Tek Başına", ikon: "👑", acik: "Mecliste tek başına çoğunluk", ok: () => mayorMu() && (oyun.meclis[oyun.parti] || 0) >= MECLIS_COGUNLUK },
  { id: "koal", ad: "Koalisyon Kurucusu", ikon: "🤝", acik: "Bir partiyle ittifak kur", ok: () => !!oyun.ittifak },
  { id: "donem3", ad: "Üç Dönem", ikon: "🗳️", acik: "4. döneme ulaş", ok: () => oyun.donem >= 4 },
  { id: "refah", ad: "Refah Şehri", ikon: "😊", acik: "Şehir refahı 70+", ok: () => refah() >= 70 },
  { id: "donusum", ad: "Kentsel Dönüşüm", ikon: "🏗️", acik: "Bir mahallede +%30 değer artışı", ok: () => oyun.mah.some(m => m.gel >= 30) },
  { id: "tuccar", ad: "Tüccar", ikon: "🚚", acik: "Ticaretten 1M TL kâr et", ok: () => (oyun.ticKar || 0) >= 1e6 },
  { id: "lider", ad: "Piyasa Lideri", ikon: "🥇", acik: "Net varlıkta tüm rakip yatırımcıları geç", ok: () => oyun.yat.every((_, i) => netVarlik() > yatVarlik(i)) && oyun.gun > 12 },
  { id: "kardes", ad: "Kardeş Şehir", ikon: "🌍", acik: "Bir şehirle kardeş şehir anlaşması imzala", ok: () => Object.values(oyun.sb).some(s => s.an.kardes) },
  { id: "mv", ad: "Sayın Vekil", ikon: "🏛️", acik: "Milletvekili seçil", ok: () => ROL_SIRA[oyun.ulus.rol] >= 1 },
  { id: "gb", ad: "Genel Başkan", ikon: "⭐", acik: "Parti genel başkanı ol", ok: () => ROL_SIRA[oyun.ulus.rol] >= 2 },
  { id: "cb", ad: "Cumhurbaşkanı", ikon: "👑", acik: "Cumhurbaşkanı seçil", ok: () => oyun.ulus.cbDonem >= 1 },
  { id: "insaat", ad: "Müteahhit", ikon: "🏗️", acik: "Arsa alıp bina tamamla", ok: () => Object.values(oyun.sahip).some(p => p.kat && ["Apartman", "Konut sitesi", "İş merkezi", "Alışveriş merkezi"].includes(p.kat)) },
  { id: "bes_yil", ad: "5 Yıl", ikon: "📅", acik: "60 ay oyna", ok: () => oyun.gun >= 60 },
];

function basarimKontrol() {
  BASARIMLAR.forEach(b => {
    if (oyun.basarim[b.id]) return;
    let ok = false; try { ok = b.ok(); } catch (e) {}
    if (!ok) return;
    oyun.basarim[b.id] = oyun.gun;
    banner(`🏆 Başarım: ${b.ikon} ${b.ad}`);
    log(`🏆 Başarım açıldı: ${b.ad}`, "iyi"); haber(`🏆 ${PARTILER[oyun.parti].kisa}: "${b.ad}" başarımı`, "yerel"); ses("oy");
  });
}

function basCiz() {
  const n = BASARIMLAR.filter(b => oyun.basarim[b.id]).length;
  let h = `<p class="kucuk">${n} / ${BASARIMLAR.length} başarım açıldı.</p>`;
  BASARIMLAR.forEach(b => {
    const a = oyun.basarim[b.id];
    h += `<div class="basarim${a ? " acik" : ""}"><span class="ikon">${a ? b.ikon : "🔒"}</span><div><b>${b.ad}</b><small>${b.acik}${a ? " • Ay " + a : ""}</small></div></div>`;
  });
  $("basarim-icerik").innerHTML = h;
}

// ---------- Hava ve gece ----------
const SEZON = ["❄️", "❄️", "🌸", "🌸", "🌸", "☀️", "☀️", "☀️", "🍂", "🍂", "🍂", "❄️"];
function havaGuncelle() {
  const ay = (oyun.gun + 1) % 12, sz = SEZON[ay], saat = new Date().getHours();
  const gece = saat >= 20 || saat < 6;
  const el = $("hava");
  let c = "";
  if (ayar.hava) { if (sz === "❄️") c += " kar"; if (sz === "🍂" && ay % 2 === 0) c += " yagmur"; if (sz === "☀️") c += " yaz"; if (gece) c += " gece"; }
  el.className = c.trim();
  $("tarih").textContent = "Ay " + oyun.gun + " " + sz + (gece ? "🌙" : "");
}

// ---------- Ticaret ----------
const MALLAR = [
  { id: "bugday", ad: "Buğday", ikon: "🌾", fiyat: 80e3 }, { id: "celik", ad: "Çelik", ikon: "🔩", fiyat: 450e3 },
  { id: "tekstil", ad: "Tekstil", ikon: "🧵", fiyat: 220e3 }, { id: "seramik", ad: "Seramik", ikon: "🏺", fiyat: 160e3 },
  { id: "zeytin", ad: "Zeytinyağı", ikon: "🫒", fiyat: 300e3 },
];
const TAS = 0.03;

function ticKur() {
  oyun.fiyatB = {}; oyun.fiyat = {}; oyun.sevk = []; oyun.ticKar = 0;
  MALLAR.forEach((m, mi) => {
    oyun.fiyatB[m.id] = {}; oyun.fiyat[m.id] = {};
    Object.keys(SEHIRLER).forEach((s, si) => {
      const b = m.fiyat * (0.8 + 0.4 * hash(oyun.seed % 1000 + mi * 11, si + 3));
      oyun.fiyatB[m.id][s] = b; oyun.fiyat[m.id][s] = b;
    });
  });
}

function ticAylik() {
  MALLAR.forEach(m => Object.keys(SEHIRLER).forEach(s => {
    const b = oyun.fiyatB[m.id][s];
    oyun.fiyat[m.id][s] = clamp(oyun.fiyat[m.id][s] + (b - oyun.fiyat[m.id][s]) * 0.08 + b * (Math.random() - 0.5) * 0.14, b * 0.5, b * 1.6);
  }));
  oyun.sevk = oyun.sevk.filter(s => {
    if (oyun.gun < s.varis) return true;
    const m = MALLAR.find(x => x.id === s.mal), gelir = s.adet * oyun.fiyat[s.mal][s.hedef], kar = gelir - s.maliyet;
    oyun.nakit += gelir; oyun.ticKar += kar;
    log(`🚚 ${m.ikon} ${s.adet} tır ${m.ad} ${SEHIRLER[s.hedef].ad}'a ulaştı: ${kar >= 0 ? "kâr +" : "zarar −"}${fmt(Math.abs(kar))}`, kar >= 0 ? "iyi" : "kotu");
    return false;
  });
}

function ticGonder(mal, kaynak, hedef, adet) {
  const m = MALLAR.find(x => x.id === mal), c = adet * oyun.fiyat[mal][kaynak] * (1 + tasOran(kaynak, hedef));
  if (oyun.nakit < c) return;
  oyun.nakit -= c;
  oyun.sevk.push({ mal, kaynak, hedef, adet, maliyet: c, varis: oyun.gun + 1 });
  log(`🚚 ${adet} tır ${m.ad}: ${SEHIRLER[kaynak].ad} → ${SEHIRLER[hedef].ad} yola çıktı (−${fmt(c)})`, "siy");
  ses("tik"); yenile();
}

function ticCiz() {
  let h = `<p class="kucuk">Şehirler arasında ucuza al, pahalıya sat. Mal 1 ayda ulaşır ve varış fiyatından satılır; fiyat yolda değişebilir. Taşıma %${TAS * 100} (ticaret anlaşmalı şehirlerle ücretsiz). Şirket nakdin: <b>${fmt(oyun.nakit)}</b> • Toplam kâr: <b>${fmt(oyun.ticKar || 0)}</b></p>`;
  if (oyun.sevk.length) {
    h += "<h3>Yoldakiler</h3>";
    oyun.sevk.forEach(s => { const m = MALLAR.find(x => x.id === s.mal); h += `<div class="kucuk">${m.ikon} ${s.adet} tır ${m.ad}: ${SEHIRLER[s.kaynak].ad} → ${SEHIRLER[s.hedef].ad} (Ay ${s.varis})</div>`; });
  }
  h += "<h3>Piyasa</h3>";
  MALLAR.forEach(m => {
    const ks = Object.keys(SEHIRLER).sort((a, b) => oyun.fiyat[m.id][a] - oyun.fiyat[m.id][b]);
    const ucuz = ks[0], pahali = ks[ks.length - 1], pu = oyun.fiyat[m.id][ucuz], pp = oyun.fiyat[m.id][pahali];
    const tz = tasOran(ucuz, pahali), marj = (pp / (pu * (1 + tz)) - 1) * 100;
    h += `<div class="pkart"><div class="pk-ust"><span class="ikon">${m.ikon}</span><div><b>${m.ad}</b><small>Burada (${sehir.ad}): ${fmt(oyun.fiyat[m.id][oyun.sehirKey])}/tır</small></div></div>
      <div class="kucuk">En ucuz: <b>${SEHIRLER[ucuz].ad}</b> ${fmt(pu)} • En pahalı: <b>${SEHIRLER[pahali].ad}</b> ${fmt(pp)} • Marj <b style="color:${marj > 0 ? "#7fe8a0" : "#f88"}">%${marj.toFixed(0)}</b></div>
      <div class="pk-btn">${[1, 5, 20].map(n => `<button data-m="${m.id}" data-n="${n}" ${oyun.nakit < n * pu * (1 + tz) || ucuz === pahali ? "disabled" : ""}>${n} tır</button>`).join("")}</div></div>`;
  });
  $("ticaret-icerik").innerHTML = h;
  document.querySelectorAll("#ticaret-icerik [data-m]").forEach(b => b.onclick = () => {
    const id = b.dataset.m, ks = Object.keys(SEHIRLER).sort((a, c) => oyun.fiyat[id][a] - oyun.fiyat[id][c]);
    ticGonder(id, ks[0], ks[ks.length - 1], +b.dataset.n); ticCiz();
  });
}

// ---------- Daha menüsü ----------
function dahaCiz() {
  const k = $("daha-icerik");
  k.innerHTML = "";
  [["ulusal", "🏛️ Ulusal Siyaset", ROL_AD[oyun.ulus.rol] + " • genel seçime " + Math.max(0, oyun.ulus.sonraki - oyun.gun) + " ay"], ["yatirimci", "🏢 Yatırımcılar", "Rakip yatırımcılar ve sıralama"], ["sehirler", "🌍 Şehirler", "Diğer şehirlerin başkanlarıyla ilişkiler"], ["istat", "📊 İstatistik", "Grafikler: emlak, varlık, oy oranı"], ["ticaret", "🚚 Ticaret", "Şehirler arası mal sevkiyatı"], ["basarim", "🏆 Başarımlar", BASARIMLAR.filter(b => oyun.basarim[b.id]).length + "/" + BASARIMLAR.length + " açık"]].forEach(([p, ad, alt]) => {
    const b = document.createElement("button");
    b.className = "liste-btn"; b.innerHTML = `${ad}<small>${alt}</small>`;
    b.onclick = () => panelAc(p);
    k.appendChild(b);
  });
  const a = document.createElement("button");
  a.className = "liste-btn"; a.innerHTML = "⚙️ Ayarlar / Menü<small>Harita, ses, kayıt</small>";
  a.onclick = () => { panelKapat(); otoDurdur(); menuAc("duraklat"); };
  k.appendChild(a);
}

// ---------- Seçim gecesi ----------
function secimGecesi(sira, r, devam) {
  const el = $("gece"), mw = mahSonuc(r);
  el.querySelector(".kart").innerHTML = `<h2>🗳️ Seçim Gecesi</h2><div id="gece-sayi" class="gece-sayi">Sandıklar açılıyor…</div><div id="gece-barlar"></div>
    <h3>Mahalle sonuçları</h3><div id="gece-mah"></div><button class="ana-btn" id="gece-btn">⏩ Sonucu gör</button>`;
  el.classList.remove("gizli");
  let t = 0, bitti = false;
  const ciz = () => {
    const p = t / 100;
    $("gece-sayi").textContent = t >= 100 ? "Sandıkların %100'ü açıldı" : "Sandıkların %" + Math.floor(t) + "'i açıldı";
    $("gece-barlar").innerHTML = sira.map(s => {
      const jit = 1 + (1 - p) * (hash(Math.floor(t / 7) + 3, s.k.charCodeAt(0)) - 0.5) * 0.9;
      return bar(PARTILER[s.k].ikon + " " + PARTILER[s.k].kisa, s.v * (p ** 0.7) * jit, PARTILER[s.k].renk);
    }).join("");
    $("gece-mah").innerHTML = mahIzgara(i => (t >= (i + 1) / 9 * 90) ? [PARTILER[mw[i]].renk, PARTILER[mw[i]].ikon] : ["#1a2540", "…"], false);
  };
  const bit = () => { bitti = true; clearInterval(iv); t = 100; ciz(); $("gece-btn").textContent = "Devam ➜"; ses("oy"); };
  const iv = setInterval(() => { t += 2.5; if (t >= 100) bit(); else ciz(); }, 130);
  ciz();
  $("gece-btn").onclick = () => { if (!bitti) { bit(); return; } el.classList.add("gizli"); devam(); };
}

// ---------- Dükkan yönetimi (aylık) ----------
function dukkanAylik() {
  Object.values(oyun.kirada).forEach(p => { if (p.reklam > 0) p.reklam--; });
  Object.values(oyun.sahip).forEach(p => {
    if (p.bos > 0) { p.bos--; if (p.bos === 0) log(`🔑 ${p.ad}'a yeni kiracı bulundu`, "iyi"); return; }
    if (p.kiraZam > 1 && Math.random() < (p.kiraZam - 1) * 0.3) { p.bos = 2; log(`🚪 ${p.ad}: kira zammı yüzünden kiracı çıktı (2 ay boş)`, "kotu"); }
  });
}

// ---------- Her ayın ek işleri (game.js çağırır) ----------
function ekAylik() {
  mahAylik();
  dukkanAylik();
  ticAylik();
  yatAylik();
  insaatAylik();
  ulusalAylik();
  sbAylik();
  koalisyonAylik();
  if (!dialogAcik()) {
    if (Math.random() < 0.18) olayAc();
    else if (Math.random() < 0.07) acikArtirma();
  }
  basarimKontrol();
  havaGuncelle();
}
