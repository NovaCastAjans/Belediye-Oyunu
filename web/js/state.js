"use strict";
// state.js — oyun durumu, şehir/parti hesapları, mülk değerleme, kayıt

let oyun = null;

let sehir = null;

let dq = [];

// ----- Oyuncu ayarları (tarayıcıda saklanır) -----
const ayar = { harita: "2d", hiz: 3000, ses: true, titresim: true, hava: true };
try { Object.assign(ayar, JSON.parse(localStorage.getItem(AYAR_KEY) || "{}")); } catch (e) {}
function ayarKaydet() { try { localStorage.setItem(AYAR_KEY, JSON.stringify(ayar)); } catch (e) {} }

const mayorMu = () => oyun.baskanParti === oyun.parti;

const mayEtki = k => { const v = PARTILER[oyun.baskanParti].etki[k]; return v === undefined ? 1 : v; };

const secimeKalan = () => oyun.sonrakiSecim - oyun.gun;

function refah() { return Math.round(TAH.reduce((a, k) => a + oyun.m[k], 0) / TAH.length); }
const buOlcek = () => sehir.nufus / 1.45e6;

function gelirAy() {
  const v = mayorMu() ? oyun.vergi : 1;
  return sehir.nufus * 55 * v * (0.8 + refah() / 250) * mayEtki("gelir") * (1 + (oyun.gelirBonus || 0) + (typeof ulusBonus === "function" ? ulusBonus() : 0));
}

const tahsisKullanilan = () => mayorMu() ? oyun.tahsis : AI_TAH[oyun.baskanParti];

function bolgeC(p) {
  let c = 1;
  const cl = Math.cos(p.lat * Math.PI / 180);
  for (const b of oyun.bolge) {
    const dx = (p.lng - b.lng) * cl * 111320, dy = (p.lat - b.lat) * 110540;
    if (Math.sqrt(dx * dx + dy * dy) < b.r) c *= b.c;
  }
  return c;
}

const deger = p => p.baz * oyun.endeks * bolgeC(p) * (p.carpan || 1) * mahCarpan(p);

const kiraAy = p => (p.bos > 0 ? 0 : deger(p) * p.kira * (1 - p.hasar) * (0.85 + refah() / 300) * (p.kiraZam || 1));

const portfoy = () => Object.values(oyun.sahip).reduce((a, p) => a + deger(p) * (1 - p.hasar * 0.5), 0);

const aylikKira = () => Object.values(oyun.sahip).reduce((a, p) => a + kiraAy(p), 0);

const depozitolar = () => Object.values(oyun.kirada).reduce((a, p) => a + (p.depozito || 0), 0);

const netVarlik = () => oyun.nakit + portfoy() + depozitolar() - oyun.borc;

// ----- Kiralayıp işletme -----
// Kiracı olarak ödediğin piyasa kirası (ev sahibi aynı yeri bu kirayla verirdi)
const kiraBedeli = p => deger(p) * p.kira * 1.15;

// Bir ayın işletme sonucu: ciro - işletme gideri - kira. Şans, ekonomi ve hasar etkiler.
function isletmeAy(p) {
  const ciro = kiraBedeli(p) * (4 + 2 * hash(p.id, 3)) * (0.85 + refah() / 300) * (1 + oyun.trend * 6)
    * (1 - Math.min(1, p.hasar * 1.5)) * (0.75 + 0.5 * Math.random())
    * (p.reklam > 0 ? 1.2 : 1) * (1 + 0.08 * (p.calisan || 0));
  const gider = ciro * (0.70 + 0.08 * hash(p.id, 4)) + (p.calisan || 0) * kiraBedeli(p) * 0.25;
  return { ciro, net: ciro - gider - kiraBedeli(p) };
}

function yeniOyunKur(sehirKey, parti, baskanBasla, zorluk) {
  zorluk = ZORLUK[zorluk] ? zorluk : "normal";
  const seed = (Date.now() % 1000000000) | 0;
  let t = seed + 7;
  const r = () => { t = (t + 0x6D2B79F5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const d = GRUP.map(() => 0.25 + (r() - 0.5) * 0.2);
  const top = d.reduce((a, b) => a + b, 0);
  const demo = {};
  GRUP.forEach((k, i) => { demo[k] = d[i] / top; });
  const digerleri = Object.keys(PARTILER).filter(k => k !== parti).sort(() => r() - 0.5);
  const o = {
    sehirKey, parti, rakipler: digerleri, baskanParti: baskanBasla ? parti : digerleri[0],
    demo, seed, gun: 1, donem: 1, sonrakiSecim: baskanBasla ? DONEM : ILK_ADAY,
    zorluk, nakit: ZORLUK[zorluk].nakit, borc: 0, endeks: 1, trend: 0, sahip: {}, kirada: {}, bolge: [],
    m: { altyapi: 50, saglik: 50, cevre: 50, afet: 50, sosyal: 50 }, pb: { altyapi: 0, saglik: 0, cevre: 0, afet: 0, sosyal: 0 },
    tahsis: { altyapi: 20, saglik: 20, cevre: 20, afet: 20, sosyal: 20 }, vergi: 1, kasa: 0, projeler: [], anlasma: {}, aiSkill: Math.round((r() - 0.5) * 16),
    kampanya: 0, skandal: 0, gb: { isci: 0, esnaf: 0, aile: 0, genc: 0 }, kd: {}, sonGundem: -1,
    // --- siyaset: diğer partiler, ilişkiler, ittifak, meclis, haberler ---
    iliski: {}, ittifak: null, aiIttifak: [], sozler: [], tamam: [], gorusmeKd: {}, rakipHasar: {}, aiKamp: {},
    meclis: null, haberler: [], gecmis: [],
  };
  digerleri.forEach(k => { o.iliski[k] = Math.round(uyum(parti, k) * 70 - 25 + (r() - 0.5) * 16); });
  return o;
}

// ----- Kayıt: önce tarayıcıya, sonra (varsa) app.py sunucusundaki saves/save.json dosyasına -----
let sonKayit = null;      // başlangıç ekranında "devam et" için bulunan kayıt
let kaydetTimer = null;

// Oyuncu kodu: bulut kaydının anahtarı. Aynı kodu başka cihaza yazarsan oyun oradan devam eder.
const KOD_KEY = "belediye_kod";
function kodAl() {
  let k = "";
  try { k = localStorage.getItem(KOD_KEY) || ""; } catch (e) {}
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(k)) {
    const a = "abcdefghjkmnpqrstuvwxyz23456789";
    k = Array.from(crypto.getRandomValues(new Uint8Array(12)), v => a[v % a.length]).join("");
    try { localStorage.setItem(KOD_KEY, k); } catch (e) {}
  }
  return k;
}
let sunucuDurum = { ok: null, bulut: null, zaman: 0, hata: "" };

function sunucuyaYaz() {
  return fetch("/api/save?kod=" + encodeURIComponent(kodAl()), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(oyun) })
    .then(r => r.json().then(j => { sunucuDurum = { ok: r.ok, bulut: !!j.bulut, zaman: Date.now(), hata: j.error || "" }; }))
    .catch(e => { sunucuDurum = { ok: false, bulut: null, zaman: Date.now(), hata: "sunucuya ulaşılamadı" }; });
}

function kaydet() {
  try { localStorage.setItem(KAYIT, JSON.stringify(oyun)); } catch (e) {}
  clearTimeout(kaydetTimer);
  kaydetTimer = setTimeout(() => {
    try { sunucuyaYaz(); } catch (e) {}
  }, 1500);
}

function kayitGecerli(k) { return k && k.sahip && k.sehirKey && SEHIRLER[k.sehirKey] && k.parti && PARTILER[k.parti]; }

// Sunucudaki ve tarayıcıdaki kayıttan daha ilerde olanı döndürür
async function yukle() {
  let a = null, b = null;
  try { const v = localStorage.getItem(KAYIT); a = v ? JSON.parse(v) : null; } catch (e) {}
  try { const r = await fetch("/api/load?kod=" + encodeURIComponent(kodAl())); if (r.ok) { const j = await r.json(); b = j.save; sunucuDurum.bulut = !!j.bulut; } } catch (e) {}
  const adaylar = [a, b].filter(kayitGecerli);
  if (!adaylar.length) return null;
  return adaylar.reduce((x, y) => (y.gun > x.gun ? y : x));
}
