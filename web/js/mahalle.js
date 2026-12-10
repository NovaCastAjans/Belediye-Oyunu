"use strict";
// mahalle.js — şehir 3x3 mahalleye bölünür; yatırımlar mahalle değerini ve memnuniyetini değiştirir

const MAH_AD = ["Merkez", "Çarşı", "Yeni Mahalle", "Cumhuriyet", "Fatih", "Gültepe", "Sanayi", "Üniversite", "Yıldız", "Bahçelievler", "Atatürk", "Hürriyet", "Kuzey", "Güney"];
const MAH_YAT = [
  { id: "park", ad: "Park ve yeşil alan", ikon: "🌳", oran: 0.06, gel: 4, mem: 6, g: { aile: 1.2, genc: 0.8 } },
  { id: "metro", ad: "Raylı sistem durağı", ikon: "🚇", oran: 0.25, gel: 14, mem: 8, g: { isci: 1.5, genc: 1 } },
  { id: "okul", ad: "Okul ve kütüphane", ikon: "🏫", oran: 0.12, gel: 7, mem: 7, g: { aile: 1.5 } },
  { id: "guvenlik", ad: "Güvenlik ve aydınlatma", ikon: "💡", oran: 0.05, gel: 3, mem: 5, g: { esnaf: 1, aile: 0.8 } },
  { id: "carsi", ad: "Esnaf çarşısı yenileme", ikon: "🏪", oran: 0.10, gel: 8, mem: 5, g: { esnaf: 1.8 } },
];
let mahSec = 4;

function mahKur() {
  const off = oyun.seed % 14, ls = 0.012, lo = 0.016;
  oyun.mah = [];
  for (let i = 0; i < 9; i++) {
    const dx = i % 3 - 1, dy = Math.floor(i / 3) - 1;
    oyun.mah.push({ ad: MAH_AD[(i * 5 + off) % 14], lat: sehir.lat + dy * ls, lng: sehir.lng + dx * lo, gel: 0, mem: 50 + (hash(oyun.seed % 1000 + i, 5) - 0.5) * 16 });
  }
}

function mahIdx(p) {
  let en = 0, ed = 1e9;
  oyun.mah.forEach((m, i) => { const d = (m.lat - p.lat) ** 2 + ((m.lng - p.lng) * 0.78) ** 2; if (d < ed) { ed = d; en = i; } });
  return en;
}
const mahCarpan = p => (oyun.mah ? 1 + clamp(oyun.mah[mahIdx(p)].gel, -30, 60) / 100 : 1);

function mahAylik() {
  let top = 0;
  oyun.mah.forEach(m => {
    m.gel *= 0.992;
    const hedef = 30 + refah() * 0.45 + m.gel * 0.35 - oyun.skandal * 0.5;
    m.mem = clamp(m.mem + (hedef - m.mem) * 0.15, 0, 100);
    top += m.mem;
  });
  const ort = top / 9;
  if (mayorMu()) GRUP.forEach(k => { oyun.gb[k] = clamp(oyun.gb[k] + (ort - 50) * 0.004, -25, 25); });
}

function mahYatirim(i, y) {
  if (!mayorMu()) return;
  const m = oyun.mah[i], t = gelirAy() * y.oran;
  if (oyun.kasa < t) return;
  oyun.kasa -= t;
  m.gel += y.gel; m.mem = clamp(m.mem + y.mem, 0, 100);
  for (const k in y.g) oyun.gb[k] = clamp(oyun.gb[k] + y.g[k], -25, 25);
  log(`${y.ikon} ${m.ad}: ${y.ad} yapıldı (−${fmt(t)}). Çevre mülk değerleri artıyor.`, "iyi");
  haber(`${y.ikon} ${m.ad} mahallesine ${y.ad.toLowerCase()} yatırımı: emlak fiyatları yükselişte`, "piyasa");
  ses("iyi");
  yenile();
}

// 3x3 harita (kuzey üstte). renkFn(i) -> [renk, metin]
function mahIzgara(renkFn, tikla) {
  let h = '<div class="mah-izgara">';
  [6, 7, 8, 3, 4, 5, 0, 1, 2].forEach(i => {
    const [c, t] = renkFn(i);
    h += `<div class="mah-hucre${i === mahSec && tikla ? " secili" : ""}" data-i="${i}" style="background:${c}">${t}</div>`;
  });
  return h + "</div>";
}

function mahRenk(v) { // 0..100 -> kırmızıdan yeşile
  const t = clamp(v, 0, 100) / 100;
  return `hsl(${Math.round(t * 120)},55%,${34 + t * 6}%)`;
}

function mahCiz() {
  const sahipSay = i => [].concat(Object.values(oyun.sahip), Object.values(oyun.kirada)).filter(p => mahIdx(p) === i).length;
  let h = `<p class="kucuk">Şehir 9 mahalleye bölünür. Yatırım yaptığın mahallede emlak değeri ve memnuniyet artar. ${mayorMu() ? "Yatırımlar belediye kasasından ödenir." : "Yatırım yapmak için başkan olmalısın."}</p>`;
  h += mahIzgara(i => [mahRenk(oyun.mah[i].mem), Math.round(oyun.mah[i].mem)], true);
  const m = oyun.mah[mahSec];
  h += `<div class="pkart"><div class="pk-ust"><span class="ikon">📍</span><div><b>${esc(m.ad)}</b><small>Memnuniyet %${Math.round(m.mem)} • Değer etkisi ${m.gel >= 0 ? "+" : ""}${m.gel.toFixed(0)}% • Mülkün: ${sahipSay(mahSec)}</small></div></div>`;
  h += bar("Memnuniyet", m.mem, mahRenk(m.mem));
  h += `<div class="pk-btn"><button id="mah-git">🗺️ Haritada göster</button></div>`;
  h += "</div>";
  MAH_YAT.forEach(y => {
    const t = gelirAy() * y.oran;
    h += `<button class="liste-btn" data-y="${y.id}" ${(!mayorMu() || oyun.kasa < t) ? "disabled" : ""}>${y.ikon} ${y.ad} — ${fmt(t)}<small>Değer +%${y.gel} • memnuniyet +${y.mem}</small></button>`;
  });
  $("mahalle-icerik").innerHTML = h;
  document.querySelectorAll(".mah-hucre").forEach(c => c.onclick = () => { mahSec = +c.dataset.i; mahCiz(); });
  document.querySelectorAll("#mahalle-icerik [data-y]").forEach(b => b.onclick = () => mahYatirim(mahSec, MAH_YAT.find(y => y.id === b.dataset.y)));
  $("mah-git").onclick = () => { panelKapat("mahalle"); haritaGit(m.lat, m.lng, 16); };
}

// Seçim gecesi için mahalle kazananları (gösterim amaçlı)
function mahSonuc(r) {
  return oyun.mah.map((m, i) => {
    let en = null, ev = -1;
    PARTI_LISTESI.forEach(k => {
      let v = r.son[k] + (hash(oyun.seed % 1000 + i * 13 + oyun.donem, k.charCodeAt(0) + k.length) - 0.5) * 14;
      if (k === oyun.baskanParti) v += (m.mem - 50) * 0.15;
      if (v > ev) { ev = v; en = k; }
    });
    return en;
  });
}
