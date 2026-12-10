"use strict";
// politics.js — halk grupları, parti puanları, ittifaklı seçim, meclis, kampanya, halk talepleri

function efektUygula(e) {
  if (e.g) for (const k in e.g) oyun.gb[k] = clamp(oyun.gb[k] + e.g[k], -25, 25);
  if (e.kamp) oyun.kampanya = clamp(oyun.kampanya + e.kamp, 0, 12);
  if (e.skandal) oyun.skandal = clamp(oyun.skandal + e.skandal, 0, 20);
  if (e.kisi) oyun.nakit = Math.max(0, oyun.nakit + e.kisi);
  if (e.bel) oyun.kasa = Math.max(0, oyun.kasa + e.bel * gelirAy());
}

function gundemAc() {
  const tur = mayorMu() ? "b" : "m";
  const liste = GUNDEM.map((g, i) => [g, i]).filter(([g, i]) => g.t === tur && i !== oyun.sonGundem);
  if (!liste.length) return;
  const [g, i] = liste[Math.floor(Math.random() * liste.length)];
  oyun.sonGundem = i;
  dialog(g.b, g.m, g.s.map(sc => ({
    etiket: sc.e,
    pasif: !!((sc.bel && sc.bel < 0 && oyun.kasa < -sc.bel * gelirAy()) || (sc.kisi && sc.kisi < 0 && oyun.nakit < -sc.kisi)),
    fn: () => { efektUygula(sc); log("📋 " + g.b + " → " + sc.e, "siy"); yenile(); },
  })));
}

// ----- Halk grupları: şehrin gerçek durumundan memnuniyet -----
function gruplar() {
  const m = oyun.m, rf = refah();
  const v = mayorMu() ? oyun.vergi : 1;
  return {
    isci: clamp(10 + 0.35 * rf + 0.2 * m.saglik + 0.2 * m.altyapi + 0.15 * m.sosyal, 0, 100),
    esnaf: clamp(10 + 0.3 * rf + 0.3 * m.altyapi + 0.1 * m.afet + (1 - v) * 35 + oyun.trend * 300, 0, 100),
    aile: clamp(10 + 0.3 * m.saglik + 0.25 * m.sosyal + 0.25 * m.afet + 0.1 * rf, 0, 100),
    genc: clamp(10 + 0.35 * m.cevre + 0.3 * m.sosyal + 0.15 * m.altyapi + 0.1 * rf, 0, 100),
  };
}

// ----- İdeolojik uyum (0..1): iki partinin konumu ne kadar yakın -----
function uyum(a, b) {
  const A = PARTILER[a].pos, B = PARTILER[b].pos;
  return clamp(1 - Math.hypot(A[0] - B[0], A[1] - B[1]) / 2.4, 0, 1);
}

const normYuzde = o => {
  const t = Object.values(o).reduce((a, b) => a + b, 0) || 1;
  const r = {};
  for (const k in o) r[k] = o[k] / t * 100;
  return r;
};

// Bir partinin ham oy puanı
function partiHam(k, g) {
  const P = PARTILER[k], z = ZORLUK[oyun.zorluk] || ZORLUK.normal;
  let A = 0, perf = 0, sem = 0;
  GRUP.forEach(x => { A += oyun.demo[x] * P.aff[x]; perf += oyun.demo[x] * (g[x] - 50); sem += oyun.demo[x] * oyun.gb[x]; });
  let v = 20 + 16 * A + (hash((oyun.seed % 100000) + oyun.donem * 13, k.charCodeAt(0) * 7 + 3) - 0.5) * 8;
  if (oyun.baskanParti === k) v += 0.5 * perf;      // iktidar şehri nasıl yönettiyse onunla ölçülür
  else v -= 0.12 * perf;                            // muhalefet kötü yönetimden kazanır
  if (k === oyun.parti) v += sem + oyun.kampanya - oyun.skandal;
  else v += (oyun.aiKamp[k] || 0) * z.rakip - (oyun.rakipHasar[k] || 0);
  return Math.max(3, v);
}

// Tüm partilerin oyları, ittifak aktarımları dahil
function secimHesapla() {
  const g = gruplar(), ham = {}, son = {}, baglar = [];
  PARTI_LISTESI.forEach(k => { ham[k] = partiHam(k, g); son[k] = ham[k]; });
  const bagla = (a, b, oran) => {
    const lead = ham[a] >= ham[b] ? a : b, zayif = lead === a ? b : a;
    son[lead] += oran * ham[zayif];                 // ortağın seçmeni büyük ölçüde güçlü olana gider
    son[zayif] = ham[zayif] * (1 - oran) * 0.3;     // zayıf ortak aday çıkarmaz
    baglar.push({ lead, zayif, oran, oyuncu: a === oyun.parti || b === oyun.parti });
  };
  if (oyun.ittifak) bagla(oyun.parti, oyun.ittifak, clamp(0.5 + 0.2 * (oyun.iliski[oyun.ittifak] || 0) / 100, 0.3, 0.7));
  (oyun.aiIttifak || []).forEach(([a, b]) => bagla(a, b, 0.55));
  return { g, ham: normYuzde(ham), son: normYuzde(son), baglar };
}

// Anket: gerçek sonuca ±2.5 puan hata ekler
function anket() {
  const r = secimHesapla(), n = {};
  PARTI_LISTESI.forEach(k => { n[k] = Math.max(1, r.son[k] + (hash(oyun.gun * 31 + 7, k.charCodeAt(0)) - 0.5) * 5); });
  return Object.assign(r, { anket: normYuzde(n) });
}

// En büyük kalan yöntemiyle meclis koltukları
function koltukDagit(pay) {
  const ent = {}, kalan = [];
  let top = 0;
  PARTI_LISTESI.forEach(k => {
    const x = (pay[k] || 0) / 100 * MECLIS;
    ent[k] = Math.floor(x); top += ent[k]; kalan.push([k, x - ent[k]]);
  });
  kalan.sort((a, b) => b[1] - a[1]);
  for (let i = 0; top < MECLIS; i++, top++) ent[kalan[i % kalan.length][0]]++;
  return ent;
}

function meclisKur() { oyun.meclis = koltukDagit(secimHesapla().ham); }

function destekKoltuk(ekler) {
  let s = oyun.meclis[oyun.parti] || 0;
  if (oyun.ittifak) s += oyun.meclis[oyun.ittifak] || 0;
  (ekler || []).forEach(k => { s += oyun.meclis[k] || 0; });
  return s;
}

// Meclis çubuğu (renkli koltuk dizisi + çoğunluk çizgisi)
function meclisSerit() {
  let h = '<div class="meclis">';
  PARTI_LISTESI.forEach(k => {
    const n = oyun.meclis[k] || 0;
    if (n > 0) h += `<div class="mseg${k === oyun.parti ? " ben" : ""}" style="flex:${n};background:${PARTILER[k].renk}" title="${PARTILER[k].kisa}">${n}</div>`;
  });
  h += `<i class="cogunluk" style="left:${MECLIS_COGUNLUK / MECLIS * 100}%"></i></div>`;
  return h;
}

// ----- SEÇİM -----
function secimYap() {
  sozleriDegerlendir();                            // verilen sözler tutulmadıysa bedelini öde
  const r = secimHesapla();
  const sira = PARTI_LISTESI.map(k => ({ k, v: r.son[k] })).sort((a, b) => b.v - a.v);
  const kazanan = sira[0].k;
  const kazandi = kazanan === oyun.parti;
  const ortakKazandi = !kazandi && kazanan === oyun.ittifak;
  const eskiMayor = mayorMu();
  const benim = r.son[oyun.parti];
  const yeniMeclis = koltukDagit(r.ham);

  let m = sira.map(s => bar(PARTILER[s.k].ikon + " " + PARTILER[s.k].kisa, s.v, PARTILER[s.k].renk)).join("");
  r.baglar.forEach(b => {
    m += `<p class="kucuk">🤝 ${PARTILER[b.lead].kisa} + ${PARTILER[b.zayif].kisa} ittifakı: ortağın oylarının %${Math.round(b.oran * 100)}'i aktarıldı.</p>`;
  });
  m += `<h3>🏛️ Yeni meclis (31 koltuk)</h3>` + meclisSeritDegerli(yeniMeclis);
  m += `<p class="kucuk">Sen: ${yeniMeclis[oyun.parti]} koltuk.</p>`;

  const baslik = kazandi ? (eskiMayor ? `🎉 Seçimi kazandın! (Dönem ${oyun.donem})` : `🎉 Belediye başkanı seçildin!`)
    : ortakKazandi ? "🤝 İttifak ortağın kazandı" : (eskiMayor ? "😞 Seçimi kaybettin, muhalefete düştün" : "😞 Seçimi kaybettin");
  const alt = kazandi ? (eskiMayor ? "Halk sana bir dönem daha güvendi." : "Belediyeyi devraldın! Şehri artık sen yöneteceksin.")
    : `Kazanan: <b>${PARTILER[kazanan].ad}</b> (${PARTILER[kazanan].lider}). ${ortakKazandi ? "Ortağın başkan oldu; ittifakın sürüyor." : "Oyun bitmedi: muhalefette kal, mülk biriktir, " + DONEM + " ay sonraki seçime hazırlan."}`;

  secimGecesi(sira, r, () => dialog(baslik, m + "<br>" + alt, [{ etiket: kazandi ? "Göreve başla 🏛️" : "Devam 🎯", fn: () => {
    oyun.meclis = yeniMeclis;
    oyun.baskanParti = kazanan;
    if (kazandi && !eskiMayor) { oyun.kasa = gelirAy() * 2; oyun.tahsis = { altyapi: 20, saglik: 20, cevre: 20, afet: 20, sosyal: 20 }; oyun.projeler = []; oyun.vergi = 1; oyun.anlasma = {}; }
    else if (kazandi) oyun.kasa += gelirAy() * 0.5;
    else { if (eskiMayor) { oyun.projeler = []; oyun.anlasma = {}; } oyun.aiSkill = Math.round((Math.random() - 0.5) * 16); }
    oyun.donem++; oyun.kampanya = 0; oyun.skandal *= 0.5; oyun.rakipHasar = {}; oyun.aiIttifak = [];
    PARTI_LISTESI.forEach(k => { oyun.aiKamp[k] = (hash(oyun.seed % 1000 + oyun.donem * 17, k.charCodeAt(1)) - 0.35) * 6; });
    if (oyun.ittifak) ilDegis(oyun.ittifak, (kazandi || ortakKazandi) ? 8 : -4);
    oyun.sonrakiSecim = oyun.gun + DONEM;
    haber(kazandi ? `🏆 ${PARTILER[oyun.parti].kisa} ${sehir.ad} belediye seçimini kazandı (%${benim.toFixed(1)})`
      : `🗳️ ${sehir.ad}'da seçimi ${PARTILER[kazanan].kisa} kazandı. ${PARTILER[oyun.parti].kisa} %${benim.toFixed(1)} aldı`, "secim");
    log(kazandi ? `🗳️ Seçimi %${benim.toFixed(1)} ile kazandın!` : `🗳️ Seçimi kaybettin (%${benim.toFixed(1)}). Sonraki seçim ${DONEM} ay sonra.`, kazandi ? "iyi" : "kotu");
    yenile();
  } }]));
}

function meclisSeritDegerli(m) {
  const eski = oyun.meclis; oyun.meclis = m;
  const h = meclisSerit();
  oyun.meclis = eski;
  return h;
}

// ----- Kampanya / belediye kararları -----
function kararUygula(k, tur) {
  const kd = oyun.kd[k.id] || 0;
  if (oyun.gun < kd) return;
  if (tur === "bel") {
    const m = gelirAy() * k.oran;
    if (oyun.kasa < m) return;
    oyun.kasa -= m;
  } else {
    if (oyun.nakit < k.maliyet) return;
    oyun.nakit -= k.maliyet;
  }
  oyun.kd[k.id] = oyun.gun + 2;
  efektUygula(k);
  log(`${k.ikon} ${k.ad} uygulandı`, "siy");
  yenile();
}

// ----- SİYASET PANELİ -----
function siyasetCiz() {
  const a = anket();
  const P = PARTILER[oyun.parti];
  const sira = PARTI_LISTESI.map(k => ({ k, v: a.anket[k] })).sort((x, y) => y.v - x.v);
  let h = `<div class="parti-baslik" style="--pc:${P.renk}"><span class="ikon">${P.ikon}</span><div><b>${P.ad}</b><small>Lider: ${P.lider} • ${P.gorus}</small></div></div>`;
  h += `<p class="kucuk">✅ ${P.arti}<br>⚠️ ${P.eksi}</p>`;
  h += `<p class="kucuk">Belediye başkanı: <b>${mayorMu() ? "SEN" : PARTILER[oyun.baskanParti].ad}</b>`;
  h += oyun.ittifak ? ` • 🤝 İttifak: <b>${PARTILER[oyun.ittifak].kisa}</b>` : ` • İttifak yok (🤝 Görüşme ekranından kurabilirsin)`;
  h += `</p>`;
  h += `<h3>🗳️ Seçime ${secimeKalan()} ay • Dönem ${oyun.donem}</h3><p class="kucuk">Anket (bugün seçim olsa, ±3, ittifaklar dahil):</p>`;
  sira.forEach(s => { h += bar((s.k === oyun.parti ? "👉 " : "") + PARTILER[s.k].ikon + " " + PARTILER[s.k].kisa, s.v, PARTILER[s.k].renk); });
  const ai = (oyun.aiIttifak || []).map(([x, y]) => `${PARTILER[x].kisa}+${PARTILER[y].kisa}`);
  if (ai.length) h += `<p class="kucuk">🤝 Rakip ittifak: ${ai.join(", ")}</p>`;
  h += `<p class="kucuk">Kampanya: +${oyun.kampanya.toFixed(1)} • Skandal: −${oyun.skandal.toFixed(1)}</p>`;
  h += `<h3>🏛️ Belediye meclisi</h3>${meclisSerit()}<p class="kucuk">Destek (senin + ortağın): <b>${destekKoltuk()}/${MECLIS}</b> • çoğunluk ${MECLIS_COGUNLUK}${destekKoltuk() >= MECLIS_COGUNLUK ? " ✅" : " ⚠️ pazarlık gerekir"}</p>`;
  h += `<h3>👥 Halk grupları</h3><p class="kucuk">Parantez: şehirdeki nüfus payı. Sempati: senin partine olan sıcaklık.</p>`;
  GRUP.forEach(k => { h += bar(GRUP_AD[k] + " (" + Math.round(oyun.demo[k] * 100) + "%)", a.g[k], "#7fb0ff") + `<p class="kucuk alt">sempati: ${oyun.gb[k] >= 0 ? "+" : ""}${oyun.gb[k].toFixed(1)}</p>`; });
  h += `<h3>📣 Kampanya (kişisel paradan)</h3><div class="liste" id="kamp-listesi"></div>`;
  $("siyaset-icerik").innerHTML = h;
  const kutu = $("kamp-listesi");
  KAMPANYA.forEach(k => {
    const b = document.createElement("button");
    b.className = "liste-btn";
    const bekle2 = (oyun.kd[k.id] || 0) - oyun.gun;
    b.innerHTML = `<b>${k.ikon} ${k.ad}</b><small>${tl(k.maliyet)} • ${k.ac}${bekle2 > 0 ? " • ⏳ " + bekle2 + " ay" : ""}</small>`;
    if (bekle2 > 0 || oyun.nakit < k.maliyet) b.disabled = true;
    b.onclick = () => { kararUygula(k, "kisi"); siyasetCiz(); };
    kutu.appendChild(b);
  });
}
