"use strict";
// ui.js — diyaloglar, üst bar, günlük, banner

const dialogAcik = () => !$("dialog").classList.contains("gizli");

function dialog(baslik, metin, secenekler) {
  if (dialogAcik()) { dq.push([baslik, metin, secenekler]); return; }
  dialogGoster(baslik, metin, secenekler);
}

function dialogGoster(baslik, metin, secenekler) {
  $("d-baslik").textContent = baslik;
  $("d-metin").innerHTML = metin;
  const k = $("d-secenekler");
  k.innerHTML = "";
  secenekler.forEach(sc => {
    const b = document.createElement("button");
    b.className = "ana-btn" + (sc.ikinci ? " ikinci" : "");
    b.textContent = sc.etiket;
    if (sc.pasif) b.disabled = true;
    b.onclick = () => {
      $("dialog").classList.add("gizli");
      if (sc.fn) sc.fn();
      if (!dialogAcik() && dq.length) { const n = dq.shift(); dialogGoster(n[0], n[1], n[2]); }
    };
    k.appendChild(b);
  });
  $("dialog").classList.remove("gizli");
}

function bar(etiket, v, renk) {
  return `<div class="bar"><span>${etiket}</span><div class="bar-i"><i style="width:${clamp(v, 0, 100)}%;background:${renk}"></i></div><b>${v.toFixed(0)}%</b></div>`;
}

function guncelle() {
  if (!oyun) return;
  const P = PARTILER[oyun.parti], my = mayorMu();
  $("parti-rozet").textContent = P.ikon + " " + P.kisa;
  $("rol").textContent = my ? "🏛️ Başkan" : "🎯 Muhalefet";
  $("nakit").textContent = fmt(oyun.nakit);
  $("portfoy").textContent = fmt(portfoy());
  $("kasa").textContent = fmt(oyun.kasa);
  if (my) $("kasa-sp").classList.remove("gizli"); else $("kasa-sp").classList.add("gizli");
  const g = gruplar();
  $("mem").textContent = Math.round(GRUP.reduce((a, k) => a + oyun.demo[k] * g[k], 0));
  $("tarih").textContent = "Ay " + oyun.gun;
  const k = secimeKalan(), top = oyun.gun >= 1 ? (oyun.donem > 1 || mayorMu() ? DONEM : ILK_ADAY) : DONEM;
  $("secim-bar").style.width = clamp(100 - k / top * 100, 0, 100) + "%";
  $("secim-yazi").textContent = "🗳️ Seçime " + k + " ay";
  const ml = $("ittifak-rozet");
  ml.textContent = oyun.ittifak ? "🤝 " + PARTILER[oyun.ittifak].kisa : "";
}

const PANELLER = {
  mulk: mulkPanelCiz, yonetim: yonetimCiz, siyaset: siyasetCiz,
  gorusme: gorusmeCiz, haber: haberCiz, istat: istatCiz,
  mahalle: mahCiz, daha: dahaCiz, yatirimci: yatCiz, ulusal: ulusCiz, sehirler: sbCiz, ticaret: ticCiz, basarim: basCiz,
};
let acikPanel = null;

function panelAc(ad) {
  if (!oyun) return;
  if (acikPanel === ad) return panelKapat(ad);
  if (acikPanel) panelKapat(acikPanel);
  acikPanel = ad;
  PANELLER[ad]();
  $(ad + "-panel").classList.remove("gizli");
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("aktif", b.dataset.p === ad));
}
function panelKapat(ad) {
  const el = $((ad || acikPanel) + "-panel");
  if (el) el.classList.add("gizli");
  acikPanel = null;
  document.querySelectorAll("#nav button").forEach(b => b.classList.remove("aktif"));
}

function yenile() {
  kaydet(); guncelle();
  if (acikPanel && PANELLER[acikPanel]) PANELLER[acikPanel]();
}

function log(text, tip) {
  const el = document.createElement("div");
  el.textContent = text;
  if (tip) el.className = tip;
  if (tip === "kotu" && !/^📅/.test(text)) ses("kotu");
  const kutu = $("log");
  kutu.appendChild(el);
  kutu.scrollTop = kutu.scrollHeight;
  while (kutu.children.length > 40) kutu.removeChild(kutu.firstChild);
}

function banner(txt) {
  const b = $("olay-banner");
  b.textContent = txt;
  if (/DEPREM|SEL|AFET|FIRTINA|TSUNAMI|OBRUK|YANGIN/i.test(txt)) { ses("afet"); const ha = $("harita-alani"); ha.classList.add("sars"); setTimeout(() => ha.classList.remove("sars"), 900); }
  b.classList.remove("gizli");
  clearTimeout(banner.t);
  banner.t = setTimeout(() => b.classList.add("gizli"), 6000);
}
