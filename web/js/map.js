"use strict";
// map.js — harita yönetimi: motor seçimi (2D/3D), dükkanların sunucudan yüklenmesi, marker'lar
// Motorlar (map2d.js, map3d.js) aynı arayüzü sunar: kur, yoket, olay, markerEkle, markerGuncelle,
// zoom, sinir, git, merkez, daire, boyutla, kapsayici

let H = null;                 // aktif harita motoru
let poi = {}, yuklenen = {}, kuyruk = [], calisiyor = false, hataBildirildi = false;
let haritaMesgul = false;

function markerHtml(p) {
  const own = !!oyun.sahip[p.id], kira = !!oyun.kirada[p.id];
  if (!own && !kira && p.yat !== undefined && oyun.yat) return `<div class="mk rakip" style="border-color:${YATIRIMCILAR[p.yat].renk}">${p.ikon}</div>`;
  const cls = (own ? " own" : "") + (kira ? " rent" : "") + ((own || kira) && p.hasar > 0.15 ? " hasar" : "");
  return `<div class="mk${cls}">${p.ikon}</div>`;
}

function mulkEkle(p) { if (H) H.markerEkle(p); }
function ikonGuncelle(id) {
  const p = oyun.sahip[id] || oyun.kirada[id] || poi[id];
  if (p && H) H.markerGuncelle(p);
}
function haritaGit(lat, lng, z) { if (H) H.git(lat, lng, z); }
function haritaDaire(lat, lng, r) { if (H) H.daire(lat, lng, r); }

function zoomKontrol() {
  if (!H) return;
  const az = H.zoom() < MIN_ZOOM;
  const c = H.kapsayici();
  if (c) { if (az) c.classList.add("azzoom"); else c.classList.remove("azzoom"); }
  $("bilgi").textContent = az ? "🔍 Dükkanları görmek için haritayı yakınlaştır (zoom 15+)."
    : "Dükkana dokun: al/kirala/sat. Boş yere dokun: arsa al, bina yap. (" + Object.keys(poi).length + " dükkan yüklü)";
}

function modButonu() {
  const b = $("mod-btn");
  if (b) b.textContent = (H && H.ad === "3d") ? "🗺️ 2D" : "🧊 3D";
}

// Haritayı verilen modda kurar. 3D açılamazsa 2D'ye döner. merkez verilirse oradan devam eder.
async function haritaKur(mod, merkez) {
  if (haritaMesgul) return;
  haritaMesgul = true;
  try {
    if (H) { H.yoket(); H = null; }
    const eski = $("harita");
    const yeni = eski.cloneNode(false);                       // temiz bir kapsayıcı
    eski.parentNode.replaceChild(yeni, eski);
    const m = merkez || { lat: sehir.lat, lng: sehir.lng, z: 16 };
    const motor = mod === "3d" ? Motor3D() : Motor2D();
    try {
      await motor.kur(m.lat, m.lng, m.z);
    } catch (e) {
      motor.yoket();
      if (mod === "3d") {
        ayar.harita = "2d"; ayarKaydet();
        log("⚠️ 3D harita açılamadı (" + (e && e.message ? e.message : e) + "). 2D haritaya dönüldü.", "kotu");
        haritaMesgul = false;
        return haritaKur("2d", m);
      }
      $("bilgi").textContent = "⚠️ Harita yüklenemedi: " + (e && e.message ? e.message : e);
      modButonu();
      return;
    }
    H = motor;
    H.olay(() => { zoomKontrol(); gorunumYukle(); });
    H.tikla((la, lo) => arsaTikla(la, lo));
    [].concat(Object.values(poi), Object.values(oyun.sahip), Object.values(oyun.kirada), Object.values(oyun.yatMulk || {})).forEach(mulkEkle);
    modButonu();
    zoomKontrol();
    setTimeout(() => { if (H) { H.boyutla(); zoomKontrol(); gorunumYukle(); } }, 350);
  } finally { haritaMesgul = false; }
}

// 2D <-> 3D geçişi (bulunduğun yer korunur)
async function haritaDegistir() {
  if (!H || haritaMesgul) return;
  const hedef = H.ad === "3d" ? "2d" : "3d";
  const m = H.merkez();
  $("bilgi").textContent = hedef === "3d" ? "🧊 3D harita yükleniyor..." : "🗺️ 2D harita yükleniyor...";
  await haritaKur(hedef, m);
  if (H && H.ad === hedef) { ayar.harita = hedef; ayarKaydet(); }
}

function gorunumYukle() {
  if (!H || H.zoom() < MIN_ZOOM) return;
  const b = H.sinir();
  let n = 0;
  for (let la = Math.floor(b.s / TS); la <= Math.floor(b.n / TS); la++) {
    for (let lo = Math.floor(b.w / TS); lo <= Math.floor(b.e / TS); lo++) {
      const key = la + "_" + lo;
      if (!yuklenen[key] && n < 12) { yuklenen[key] = 1; kuyruk.push([la, lo, key]); n++; }
    }
  }
  isle();
}

async function isle() {
  if (calisiyor) return;
  calisiyor = true;
  while (kuyruk.length) {
    const [la, lo, key] = kuyruk.shift();
    const ok = await tileYukle(la, lo);
    if (!ok) delete yuklenen[key];
    await bekle(400);
  }
  calisiyor = false;
}

// Önce kendi sunucumuzdan (app.py, önbellekli) dener; sayfa app.py olmadan açıldıysa doğrudan Overpass'a gider
function overpassSorgu(la, lo) {
  const S = la * TS, Wb = lo * TS, N = S + TS, Eb = Wb + TS, bb = S + "," + Wb + "," + N + "," + Eb;
  return `[out:json][timeout:20];(node["shop"]["name"](${bb});node["amenity"~"^(restaurant|cafe|fast_food|pharmacy|bank|fuel)$"]["name"](${bb});node["tourism"="hotel"]["name"](${bb}););out body 60;`;
}

let sonHata = "";

// Süre sınırlı fetch: sunucu cevap vermezse sonsuza kadar beklemesin
async function fetchSure(url, ms) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { signal: ac.signal }); } finally { clearTimeout(t); }
}

async function tileVeriAl(la, lo) {
  try {
    const r = await fetchSure("/api/pois?la=" + la + "&lo=" + lo, 40000);
    if (r.ok) return await r.json();
    try { sonHata = (await r.json()).error || ("sunucu " + r.status); } catch (e) { sonHata = "sunucu " + r.status; }
  } catch (e) { sonHata = "sunucuya ulaşılamadı"; }
  // Sunucu (app.py) alamadıysa telefonun tarayıcısı doğrudan Overpass'tan dener
  for (const ep of ENDPOINTS) {
    try {
      const r = await fetchSure(ep + "?data=" + encodeURIComponent(overpassSorgu(la, lo)), 15000);
      if (r.ok) {
        const j = await r.json();
        if (j.remark && !(j.elements || []).length) { sonHata = ep.split("/")[2] + " meşgul"; continue; }
        return j;
      }
      sonHata = ep.split("/")[2] + " " + r.status;
    } catch (e) { sonHata = ep.split("/")[2] + " erişilemedi"; }
  }
  return null;
}

async function tileYukle(la, lo) {
  const j = await tileVeriAl(la, lo);
  if (!j) {
    log("⚠️ Dükkan verisi alınamadı (" + sonHata + "). Haritayı biraz kaydırınca tekrar denenecek.", "kotu");
    return false;
  }
  const liste = j.elements || [];
  liste.forEach(e => {
    if (e.type !== "node" || e.lat === undefined) return;
    const p = poiOlustur(e);
    if (p) { poi[p.id] = p; mulkEkle(p); }
  });
  if (!liste.length) log("ℹ️ Bu bölgede (" + la + "," + lo + ") isimli dükkan bulunamadı, başka yere kaydır.", "");
  zoomKontrol();
  return true;
}

function poiOlustur(e) {
  if (oyun.sahip[e.id]) return oyun.sahip[e.id];
  if (oyun.yatMulk && oyun.yatMulk[e.id]) return oyun.yatMulk[e.id];
  if (oyun.kirada[e.id]) return oyun.kirada[e.id];
  if (poi[e.id]) return poi[e.id];
  const k = kategori(e.tags);
  if (!k) return null;
  return {
    id: e.id, ad: e.tags.name || "İsimsiz", kat: k[1], ikon: k[0], lat: e.lat, lng: e.lon,
    baz: k[2] * sehir.fiyat * (0.7 + 0.6 * hash(e.id, 1)), kira: 0.005 + 0.003 * hash(e.id, 2),
    hasar: 0, carpan: 1, sig: false, alis: 0,
  };
}
