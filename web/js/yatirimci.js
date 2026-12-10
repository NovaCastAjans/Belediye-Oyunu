"use strict";
// yatirimci.js — rakip yatırımcılar: dükkan alıp satarlar, sana teklif verirler, piyasayı etkilerler

const YATIRIMCILAR = [
  { ad: "Anadolu Gayrimenkul", ikon: "🏢", renk: "#e0a030", agr: 0.45 },
  { ad: "Boğaz Yatırım", ikon: "🏦", renk: "#4aa3e0", agr: 0.30 },
  { ad: "Girişimci Ahmet", ikon: "🧔", renk: "#c06ad0", agr: 0.20 },
];
const YAT_LIMIT = 15;

function yatKur() {
  const z = (ZORLUK[oyun.zorluk] || ZORLUK.normal).rakip;
  oyun.yat = YATIRIMCILAR.map((y, i) => ({ nakit: (30e6 + hash(oyun.seed % 1000 + i, 9) * 50e6) * sehir.fiyat * z }));
  oyun.yatMulk = {};
}
const yatMulkler = i => Object.values(oyun.yatMulk).filter(p => p.yat === i);
const yatDeger = i => yatMulkler(i).reduce((a, p) => a + deger(p), 0);
const yatVarlik = i => oyun.yat[i].nakit + yatDeger(i);

function yatAl(i, p, f) {
  oyun.yat[i].nakit -= f;
  p.yat = i; oyun.yatMulk[p.id] = p; poi[p.id] = p;
  ikonGuncelle(p.id);
}
function yatSat(p) {
  delete oyun.yatMulk[p.id]; delete p.yat;
  ikonGuncelle(p.id);
}

function yatAylik() {
  const z = (ZORLUK[oyun.zorluk] || ZORLUK.normal).rakip;
  YATIRIMCILAR.forEach((y, i) => {
    const Y = oyun.yat[i], mine = yatMulkler(i);
    Y.nakit += mine.reduce((a, p) => a + deger(p) * p.kira * 0.9, 0);
    // satış: kâr eden mülkü elden çıkarır
    mine.forEach(p => {
      if (Math.random() < 0.04 && deger(p) > p.alis * 1.1) {
        Y.nakit += deger(p) * 0.98; yatSat(p);
        haber(`${y.ikon} ${y.ad}, ${p.ad}'ı kârla sattı`, "piyasa");
      }
    });
    // alım
    if (mine.length < YAT_LIMIT && Math.random() < y.agr * z) {
      const adaylar = Object.values(poi).filter(p => !oyun.sahip[p.id] && !oyun.kirada[p.id] && p.yat === undefined);
      if (adaylar.length) {
        const p = adaylar[Math.floor(Math.random() * adaylar.length)], f = deger(p) * 1.02;
        if (Y.nakit * 0.5 >= f) {
          p.alis = f; p.hasar = 0; yatAl(i, p, f);
          oyun.endeks *= 1.002;
          haber(`${y.ikon} ${y.ad} ${p.ad}'ı ${tl(f)}'ye satın aldı`, "piyasa");
          log(`${y.ikon} ${y.ad} ${p.ikon} ${p.ad}'ı aldı`, "siy");
        }
      }
    }
  });
  // sana satın alma teklifi
  const benim = Object.values(oyun.sahip);
  if (benim.length && !dialogAcik() && Math.random() < 0.07) {
    const p = benim[Math.floor(Math.random() * benim.length)], i = Math.floor(Math.random() * 3), y = YATIRIMCILAR[i];
    const f = deger(p) * (1 - p.hasar * 0.5) * (1.05 + Math.random() * 0.15);
    if (oyun.yat[i].nakit >= f) {
      dialog(`${y.ikon} ${y.ad} teklif verdi`, `${p.ikon} ${p.ad} için <b>${tl(f)}</b> teklif ediyorlar (piyasa değeri ${tl(deger(p) * (1 - p.hasar * 0.5))}).`, [
        { etiket: `Sat (+${tl(f)})`, fn: () => {
          oyun.nakit += f; delete oyun.sahip[p.id]; p.sig = false; p.carpan = 1; p.hasar = 0; p.alis = f;
          yatAl(i, p, f);
          log(`💰 ${p.ad} ${y.ad}'a satıldı (+${tl(f)}, ${f >= p.alis ? "kâr" : "zarar"})`, "iyi");
          haber(`${y.ikon} ${y.ad} ${p.ad}'ı yatırımcıdan satın aldı`, "piyasa"); ses("iyi"); yenile();
        } },
        { etiket: "Reddet", ikinci: true },
      ]);
    }
  }
}

// Rakip yatırımcıya ait dükkana dokununca
function yatMulkAc(p) {
  const y = YATIRIMCILAR[p.yat], f = deger(p) * 1.15;
  const bekle = p.ret && oyun.gun < p.ret;
  dialog(`${p.ikon} ${p.ad}`, `${y.ikon} <b>${y.ad}</b> portföyünde.<br>Piyasa değeri: ${tl(deger(p))}<br>Devralmak için %15 primli teklif: <b>${tl(f)}</b>${bekle ? "<br>⏳ Yakın zamanda teklifini reddetti." : ""}`, [
    { etiket: `📨 Devralma teklifi yap (${tl(f)})`, pasif: oyun.nakit < f || bekle, fn: () => {
      if (Math.random() < 0.8) {
        oyun.nakit -= f; oyun.yat[p.yat].nakit += f;
        delete oyun.yatMulk[p.id]; delete p.yat;
        p.alis = f; p.hasar = 0; p.carpan = 1; oyun.sahip[p.id] = p; ikonGuncelle(p.id);
        log(`🏘️ ${p.ad} ${y.ad}'tan devralındı (−${tl(f)})`, "iyi"); ses("iyi");
      } else { p.ret = oyun.gun + 3; log(`${y.ad} teklifini reddetti`, "kotu"); }
      yenile();
    } },
    { etiket: "Kapat", ikinci: true },
  ]);
}

function yatCiz() {
  const sira = [{ ad: "Sen", ikon: "👤", v: netVarlik(), renk: "#5fd" }]
    .concat(YATIRIMCILAR.map((y, i) => ({ ad: y.ad, ikon: y.ikon, v: yatVarlik(i), renk: y.renk })))
    .sort((a, b) => b.v - a.v);
  const mx = sira[0].v || 1;
  let h = `<p class="kucuk">Rakip yatırımcılar harita üzerinde dükkan alıp satar. Renkli çerçeveli dükkanlar onlara aittir; dokunup devralma teklifi yapabilirsin.</p><h3>Net varlık sıralaması</h3>`;
  sira.forEach((s, n) => { h += `<div class="bar"><span>${n + 1}. ${s.ikon}</span><div class="bar-i"><i style="width:${s.v / mx * 100}%;background:${s.renk}"></i></div><b>${fmt(s.v)}</b></div>`; });
  YATIRIMCILAR.forEach((y, i) => {
    const mm = yatMulkler(i);
    h += `<div class="pkart" style="border-left:5px solid ${y.renk}"><div class="pk-ust"><span class="ikon">${y.ikon}</span><div><b>${y.ad}</b><small>${mm.length} mülk • portföy ${fmt(yatDeger(i))} • nakit ${fmt(oyun.yat[i].nakit)}</small></div></div>`;
    h += mm.slice(0, 4).map(p => `<div class="kucuk">${p.ikon} ${esc(p.ad)}</div>`).join("") + (mm.length > 4 ? `<div class="kucuk">…ve ${mm.length - 4} mülk daha</div>` : "") + "</div>";
  });
  $("yatirimci-icerik").innerHTML = h;
}
