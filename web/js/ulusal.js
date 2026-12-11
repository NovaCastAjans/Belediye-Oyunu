"use strict";
// ulusal.js — genel seçim, milletvekilliği, genel başkanlık ve cumhurbaşkanlığı

const ULUSAL_ILK = 30, ULUSAL_ARA = 48, MV_SAYI = 600;
const ROL_AD = { vatandas: "Yerel siyasetçi", mv: "Milletvekili", gb: "Parti Genel Başkanı", cb: "Cumhurbaşkanı" };
const ROL_IKON = { vatandas: "🏛️", mv: "🏛️", gb: "⭐", cb: "👑" };
const ROL_SIRA = { vatandas: 0, mv: 1, gb: 2, cb: 3 };

function ulusKur() {
  oyun.ulus = { rol: "vatandas", sonraki: ULUSAL_ILK, oy: {}, sandalye: {}, aday: false, kurultay: false, mvDonem: 0, cbDonem: 0, kd: 0, cbParti: null, son: null };
  PARTI_LISTESI.forEach(k => { oyun.ulus.oy[k] = 20 + (Math.random() - 0.5) * 10; });
  ulusNorm(oyun.ulus.oy);
}
function ulusNorm(o) {
  const t = PARTI_LISTESI.reduce((a, k) => a + o[k], 0);
  PARTI_LISTESI.forEach(k => { o[k] = o[k] / t * 100; });
}
const ulusBonus = () => (oyun.ulus && oyun.ulus.cbParti && oyun.ulus.cbParti === oyun.baskanParti && mayorMu()) ? 0.06 : 0;

// Oyuncunun partisi şehir başarına ve rolüne göre ulusal anketlerde değişir
function ulusalAnket() {
  const u = oyun.ulus, o = {};
  PARTI_LISTESI.forEach(k => {
    let v = u.oy[k];
    if (k === oyun.parti) {
      v *= 1 + 0.004 * (refah() - 50) + 0.003 * oyun.kampanya - 0.004 * oyun.skandal + (mayorMu() ? 0.03 : 0)
        + 0.02 * Math.log(sehir.nufus / 1.45e6 + 0.05) + [0, 0.02, 0.04, 0.06][ROL_SIRA[u.rol]];
    }
    o[k] = Math.max(1, v);
  });
  ulusNorm(o);
  return o;
}

function sandalyeDagit(oy, n) {
  const s = {}, kalan = [];
  let top = 0;
  PARTI_LISTESI.forEach(k => { const v = oy[k] / 100 * n; s[k] = Math.floor(v); top += s[k]; kalan.push([v - s[k], k]); });
  kalan.sort((a, b) => b[0] - a[0]);
  for (let i = 0; top < n; i++, top++) s[kalan[i % kalan.length][1]]++;
  return s;
}

function lideriAl(k) { return (k === oyun.parti && ROL_SIRA[oyun.ulus.rol] >= 2) ? "Sen" : PARTILER[k].lider; }

function ulusalAylik() {
  const u = oyun.ulus;
  PARTI_LISTESI.forEach(k => { u.oy[k] = Math.max(2, u.oy[k] * (1 + (Math.random() - 0.5) * 0.05) + (20 - u.oy[k]) * 0.02); });
  ulusNorm(u.oy);
  if (u.rol !== "vatandas") oyun.nakit += u.rol === "cb" ? 300000 : 120000;
  if (oyun.gun === u.sonraki - 5 && !dialogAcik()) {
    if (u.rol === "vatandas") ulusAdayTeklif();
    else if (u.rol === "mv") kurultayTeklif();
  }
  if (oyun.gun === u.sonraki - 5) haber(`🗳️ Genel seçime 5 ay kaldı. Ulusal anket: ${PARTILER[PARTI_LISTESI.slice().sort((a, b) => ulusalAnket()[b] - ulusalAnket()[a])[0]].kisa} önde`, "siyaset");
  if (oyun.gun >= u.sonraki) genelSecim();
}

function ulusAdayTeklif() {
  dialog("🗳️ Milletvekili adaylığı", "Genel seçime 5 ay var. Partinin listesinden milletvekili adayı olmak ister misin? Kampanya masrafı 1M TL.", [
    { etiket: "Aday ol (−1M)", pasif: oyun.nakit < 1e6, fn: () => { oyun.nakit -= 1e6; oyun.ulus.aday = true; log("🗳️ Milletvekili adaylığını ilan ettin", "siy"); yenile(); } },
    { etiket: "Şimdilik hayır", ikinci: true },
  ]);
}
function kurultayOlasilik() {
  const u = oyun.ulus;
  return clamp(0.18 + (u.mvDonem >= 2 ? 0.22 : 0) + 0.01 * oyun.kampanya - 0.01 * oyun.skandal + (mayorMu() ? 0.08 : 0), 0.05, 0.75);
}
function kurultayTeklif() {
  const u = oyun.ulus;
  dialog("⭐ Parti kurultayı", `Genel başkanlık için aday olabilirsin. Kazanma şansın yaklaşık %${Math.round(kurultayOlasilik() * 100)}. Kampanya masrafı 3M TL.`, [
    { etiket: "Aday ol (−3M)", pasif: oyun.nakit < 3e6, fn: () => kurultayYap() },
    { etiket: "Hayır", ikinci: true },
  ]);
  u.kurultay = u.kurultay || false;
}
function kurultayYap() {
  const u = oyun.ulus;
  if (u.kurultay || oyun.nakit < 3e6 || u.rol !== "mv") return;
  oyun.nakit -= 3e6; u.kurultay = true;
  if (Math.random() < kurultayOlasilik()) {
    u.rol = "gb"; PARTILER[oyun.parti].lider = "Sen";
    banner("⭐ Genel Başkan seçildin!");
    log(`⭐ ${PARTILER[oyun.parti].ad} genel başkanı oldun!`, "iyi");
    haber(`⭐ ${PARTILER[oyun.parti].kisa} kurultayında yeni genel başkan seçildi`, "siyaset"); ses("oy");
  } else {
    log("⭐ Kurultayı kaybettin. Bir sonraki dönemde tekrar deneyebilirsin.", "kotu"); ses("kotu");
  }
  yenile();
}

function genelSecim() {
  const u = oyun.ulus, onceki = u.rol;
  const an = ulusalAnket(), oy = {};
  PARTI_LISTESI.forEach(k => { oy[k] = Math.max(1, an[k] + (Math.random() - 0.5) * 4); });
  ulusNorm(oy);
  const sand = sandalyeDagit(oy, MV_SAYI);
  u.oy = Object.assign({}, oy);
  u.sandalye = sand;
  let mvMetin = "";
  // --- Milletvekilliği
  if (ROL_SIRA[u.rol] >= 2) { u.mvDonem++; mvMetin = "Genel başkan olarak milletvekili seçildin."; }
  else if (u.aday || u.rol === "mv") {
    const p = clamp(0.30 + (oy[oyun.parti] - 20) * 0.02 + 0.01 * oyun.kampanya - 0.01 * oyun.skandal + (mayorMu() ? 0.1 : 0) + (u.rol === "mv" ? 0.25 : 0), 0.05, 0.95);
    if (Math.random() < p) { u.rol = "mv"; u.mvDonem++; mvMetin = "🎉 Milletvekili seçildin!"; }
    else { u.rol = "vatandas"; mvMetin = "Milletvekili seçilemedin."; }
  }
  // --- Cumhurbaşkanlığı (ittifaklı bloklar)
  let bloklar = PARTI_LISTESI.map(k => ({ k, v: oy[k], uye: [k] }));
  if (oyun.ittifak) {
    const a = bloklar.find(b => b.k === oyun.parti), b = bloklar.find(b => b.k === oyun.ittifak);
    if (a && b) { a.v += b.v; a.uye.push(b.k); bloklar = bloklar.filter(x => x !== b); }
  }
  bloklar.forEach(b => { b.v = Math.max(1, b.v + (Math.random() - 0.5) * 3); });
  let t = bloklar.reduce((a, b) => a + b.v, 0);
  bloklar.forEach(b => { b.v = b.v / t * 100; });
  bloklar.sort((a, b) => b.v - a.v);
  const r1 = bloklar.map(b => ({ k: b.k, v: b.v, uye: b.uye }));
  let kazanan = bloklar[0], ikinciTur = null;
  if (bloklar[0].v < 50) {
    const A = bloklar[0], B = bloklar[1];
    let a = A.v, b = B.v;
    bloklar.slice(2).forEach(o => {
      const wa = uyum(o.k, A.k) ** 2 * (A.uye.includes(oyun.ittifak) || o.uye.includes(oyun.ittifak) ? 1.2 : 1), wb = uyum(o.k, B.k) ** 2;
      const pa = wa / (wa + wb + 1e-9) * 0.85;      // %15 sandığa gitmez
      a += o.v * pa; b += o.v * (wb / (wa + wb + 1e-9)) * 0.85;
    });
    const tt = a + b; a = a / tt * 100; b = b / tt * 100;
    ikinciTur = { A: A.k, a, B: B.k, b };
    kazanan = a >= b ? A : B;
  }
  const kk = kazanan.k, partiKazandi = kazanan.uye.includes(oyun.parti);
  let cbMetin;
  const eskiCb = u.cbParti;
  u.cbParti = kk;
  if (ROL_SIRA[u.rol] >= 2 && partiKazandi && kk === oyun.parti) {
    u.rol = "cb"; u.cbDonem++; cbMetin = onceki === "cb" ? "👑 Yeniden Cumhurbaşkanı seçildin!" : "👑 CUMHURBAŞKANI SEÇİLDİN!";
    banner("👑 Cumhurbaşkanı seçildin!"); ses("oy");
  } else if (onceki === "cb") {
    u.rol = "gb"; cbMetin = "Cumhurbaşkanlığını kaybettin; genel başkan olarak devam ediyorsun.";
  } else if (ROL_SIRA[u.rol] >= 2) cbMetin = "Cumhurbaşkanlığı seçimini kaybettin.";
  else cbMetin = `Cumhurbaşkanı ${PARTILER[kk].lider} (${PARTILER[kk].kisa}) oldu.`;
  if (u.rol !== "cb" && onceki !== "cb") { /* değişiklik yok */ }
  u.son = { gun: oyun.gun, kk };
  u.sonraki += ULUSAL_ARA; u.aday = false; u.kurultay = false;
  if (u.rol === "vatandas" && PARTILER[oyun.parti].lider === "Sen") PARTILER[oyun.parti].lider = PARTI_EK[oyun.parti].lider;
  if (u.rol === "gb" || u.rol === "cb" || u.rol === "mv") { if (ROL_SIRA[u.rol] >= 2) PARTILER[oyun.parti].lider = "Sen"; }
  haber(`🗳️ Genel seçim: ${PARTILER[kk].kisa} cumhurbaşkanlığını kazandı; en çok sandalye ${PARTILER[PARTI_LISTESI.slice().sort((a, b) => sand[b] - sand[a])[0]].kisa}'de`, "siyaset");
  log("🗳️ Genel seçim yapıldı.", "siy");
  // Sonuç ekranı
  let h = `<h3>🏛️ TBMM (${MV_SAYI} sandalye)</h3>` + PARTI_LISTESI.slice().sort((a, b) => oy[b] - oy[a]).map(k => bar(`${PARTILER[k].ikon} ${PARTILER[k].kisa} (${sand[k]})`, oy[k], PARTILER[k].renk)).join("");
  h += `<p><b>${mvMetin || "Milletvekili adayı değildin."}</b></p><h3>👑 Cumhurbaşkanlığı</h3><div class="kucuk">1. tur: ` + r1.map(b => `${PARTILER[b.k].ikon} ${lideriAl(b.k)} %${b.v.toFixed(1)}`).join(" • ") + "</div>";
  if (ikinciTur) h += `<div class="kucuk">2. tur: ${PARTILER[ikinciTur.A].ikon} ${lideriAl(ikinciTur.A)} %${ikinciTur.a.toFixed(1)} — ${PARTILER[ikinciTur.B].ikon} ${lideriAl(ikinciTur.B)} %${ikinciTur.b.toFixed(1)}</div>`;
  h += `<p><b>${cbMetin}</b></p>`;
  if (eskiCb !== kk && mayorMu() && kk === oyun.baskanParti) h += "<p class='kucuk'>Merkez hükümet senin belediye partinle aynı: şehre ek gelir (+%6).</p>";
  dialog("🗳️ GENEL SEÇİM SONUCU", h, [{ etiket: "Devam", fn: () => yenile() }]);
}

// ---------- Yasama / kararname ----------
const KANUNLAR = [
  { id: "pay", ad: "Yerel yönetimlere pay artışı", ikon: "🏛️", acik: "Belediye geliri +%3 (kalıcı, en çok %15)", fn: () => { oyun.gelirBonus = Math.min(0.15, (oyun.gelirBonus || 0) + 0.03); } },
  { id: "tesvik", ad: "Yatırım teşvik paketi", ikon: "📈", acik: "Emlak endeksi +%6, esnaf +4", fn: () => { oyun.endeks *= 1.06; oyun.gb.esnaf = clamp(oyun.gb.esnaf + 4, -25, 25); } },
  { id: "afet", ad: "Afet hazırlık fonu", ikon: "🆘", acik: "Afet hazırlığı +6, aile +2", fn: () => { oyun.pb.afet = clamp(oyun.pb.afet + 6, 0, 30); oyun.gb.aile = clamp(oyun.gb.aile + 2, -25, 25); } },
  { id: "altyapi", ad: "Ulusal altyapı yatırımı", ikon: "🛣️", acik: "Altyapı +5, kasaya 3 aylık gelir", fn: () => { oyun.pb.altyapi = clamp(oyun.pb.altyapi + 5, 0, 30); if (mayorMu()) oyun.kasa += gelirAy() * 3; else oyun.nakit += 3e6; } },
  { id: "hibe", ad: "Şehirlere hibe ve kardeşlik", ikon: "🌍", acik: "Tüm şehir başkanlarıyla ilişki +10", fn: () => { Object.values(oyun.sb).forEach(s => { s.il = clamp(s.il + 10, 0, 100); }); } },
];
function kanunUygula(id) {
  const u = oyun.ulus, k = KANUNLAR.find(x => x.id === id), cb = u.rol === "cb";
  const bekle = cb ? 6 : 12;
  if (oyun.gun < u.kd) return;
  let gecti = true;
  if (!cb) gecti = Math.random() < (u.cbParti === oyun.parti ? 1 : 0.45);   // milletvekili: iktidarda mısın?
  u.kd = oyun.gun + bekle;
  if (gecti) { k.fn(); log(`${k.ikon} ${cb ? "Kararname" : "Kanun"} yürürlüğe girdi: ${k.ad}`, "iyi"); haber(`${k.ikon} ${k.ad} ${cb ? "kararnameyle" : "TBMM'de kabul edilerek"} yürürlüğe girdi`, "siyaset"); ses("oy"); }
  else { log(`${k.ikon} Teklifin meclise takıldı: ${k.ad} reddedildi`, "kotu"); ses("kotu"); }
  yenile();
}

function ulusCiz() {
  const u = oyun.ulus, an = ulusalAnket(), k = u.sonraki - oyun.gun;
  const cb = u.cbParti ? `${PARTILER[u.cbParti].ikon} ${lideriAl(u.cbParti)} (${PARTILER[u.cbParti].kisa})` : "henüz seçim yapılmadı";
  let h = `<div class="parti-baslik" style="--pc:${PARTILER[oyun.parti].renk}"><span class="ikon">${ROL_IKON[u.rol]}</span><div><b>${ROL_AD[u.rol]}</b><small>Cumhurbaşkanı: ${cb}</small><small>Genel seçime ${Math.max(0, k)} ay • ${u.mvDonem} dönem milletvekili${u.cbDonem ? " • " + u.cbDonem + " dönem cumhurbaşkanı" : ""}</small></div></div>`;
  h += "<h3>📊 Ulusal anket</h3>" + PARTI_LISTESI.slice().sort((a, b) => an[b] - an[a]).map(x => bar(`${PARTILER[x].ikon} ${PARTILER[x].kisa}${x === oyun.parti ? " (sen)" : ""}`, an[x], PARTILER[x].renk)).join("");
  if (u.son && Object.keys(u.sandalye).length) h += `<div class="kucuk">Son meclis: ` + PARTI_LISTESI.map(x => `${PARTILER[x].ikon}${u.sandalye[x]}`).join(" ") + "</div>";
  // Kariyer
  h += "<h3>🪜 Kariyer</h3>";
  const yakin = k <= 12 && k > 0;
  if (u.rol === "vatandas") h += `<button class="liste-btn" id="u-aday" ${u.aday || oyun.nakit < 1e6 ? "disabled" : ""}>${u.aday ? "✅ Milletvekili adayısın" : "🗳️ Milletvekili adayı ol (−1M)"}<small>Genel seçimde listeden aday olursun. Şans: anket, kampanya, belediye başarısı.</small></button>`;
  if (u.rol === "mv") h += `<button class="liste-btn" id="u-kur" ${u.kurultay || !yakin || oyun.nakit < 3e6 ? "disabled" : ""}>⭐ Genel başkanlık kurultayı (−3M)<small>${u.kurultay ? "Bu dönem denedin" : yakin ? "Şansın ≈ %" + Math.round(kurultayOlasilik() * 100) : "Seçime 12 ay kala açılır"}</small></button>`;
  if (u.rol === "gb") h += `<p class="kucuk">⭐ Genel başkansın: genel seçimde partinin cumhurbaşkanı adayı sensin.</p>`;
  if (u.rol === "cb") h += `<p class="kucuk">👑 Cumhurbaşkanısın. Genel seçimde yeniden aday olursun. Maaş +300K/ay.</p>`;
  if (ROL_SIRA[u.rol] >= 1) {
    h += `<h3>${u.rol === "cb" ? "📜 Kararnameler" : "📜 Kanun teklifleri"}</h3><p class="kucuk">${u.rol === "cb" ? "Kararnameler hemen yürürlüğe girer (6 ay bekleme)." : u.cbParti === oyun.parti ? "Partin iktidarda: teklifler geçer (12 ay bekleme)." : "Partin iktidarda değil: teklifler %45 ihtimalle geçer (12 ay bekleme)."}</p>`;
    KANUNLAR.forEach(x => { h += `<button class="liste-btn" data-kanun="${x.id}" ${oyun.gun < u.kd ? "disabled" : ""}>${x.ikon} ${x.ad}<small>${x.acik}</small></button>`; });
    if (oyun.gun < u.kd) h += `<p class="kucuk">⏳ Sonraki teklif için ${u.kd - oyun.gun} ay bekle.</p>`;
  } else h += `<p class="kucuk">Milletvekili olunca kanun teklifi verebilir, genel başkan olunca cumhurbaşkanlığına yürüyebilirsin.</p>`;
  $("ulusal-icerik").innerHTML = h;
  const a = $("u-aday"); if (a) a.onclick = () => { oyun.nakit -= 1e6; u.aday = true; log("🗳️ Milletvekili adaylığını ilan ettin", "siy"); yenile(); };
  const c = $("u-kur"); if (c) c.onclick = () => kurultayYap();
  document.querySelectorAll("#ulusal-icerik [data-kanun]").forEach(b => b.onclick = () => kanunUygula(b.dataset.kanun));
}
