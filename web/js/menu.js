"use strict";
// menu.js — ana menü, yeni oyun sihirbazı, ayarlar, nasıl oynanır, duraklatma menüsü

let sihir = { adim: 1, sehir: "kayseri", parti: "emek", zorluk: "normal", baskan: true };
let menuEkran = "ana";

function menuKapat() { $("menu").classList.add("gizli"); }

function menuAc(ekran) {
  menuEkran = ekran;
  $("menu").classList.remove("gizli");
  const k = $("menu-icerik");
  k.innerHTML = "";
  ({ ana: menuAna, duraklat: menuDuraklat, sihirbaz: menuSihirbaz, ayarlar: menuAyarlar, yardim: menuYardim }[ekran])(k);
}

function mbtn(k, metin, fn, cls) {
  const b = document.createElement("button");
  b.className = "ana-btn" + (cls ? " " + cls : "");
  b.innerHTML = metin; b.onclick = fn;
  k.appendChild(b);
  return b;
}

function skyline() {
  let s = "";
  for (let i = 0; i < 16; i++) {
    const h = 30 + ((i * 37) % 70), w = 18 + ((i * 11) % 16);
    s += `<i style="height:${h}px;width:${w}px;animation-delay:${(i * 0.13).toFixed(2)}s"></i>`;
  }
  return `<div class="sky">${s}</div>`;
}

function menuAna(k) {
  k.innerHTML = `<div class="logo-buyuk">🏛️</div><h1>Belediye Başkanı</h1><p class="alt">Siyaset • Emlak • Şehir yönetimi</p>`;
  const dev = mbtn(k, "▶️ Devam", () => sonKayit && basla(sonKayit));
  if (sonKayit) dev.innerHTML = `▶️ Devam <small>${SEHIRLER[sonKayit.sehirKey].ad} • Ay ${sonKayit.gun} • ${PARTILER[sonKayit.parti].kisa}</small>`;
  else dev.classList.add("gizli");
  mbtn(k, "🆕 Yeni Oyun", () => { sihir.adim = 1; menuAc("sihirbaz"); }, sonKayit ? "ikinci" : "");
  mbtn(k, "⚙️ Ayarlar", () => menuAc("ayarlar"), "ikinci");
  mbtn(k, "❓ Nasıl Oynanır", () => menuAc("yardim"), "ikinci");
  k.insertAdjacentHTML("beforeend", skyline());
}

function menuDuraklat(k) {
  k.innerHTML = `<h2>⏸️ Duraklatıldı</h2><p class="alt">${sehir.ad} • Ay ${oyun.gun}</p>`;
  mbtn(k, "▶️ Oyuna Dön", menuKapat);
  mbtn(k, "💾 Kaydet", () => { kaydet(); log("💾 Kaydedildi", "iyi"); menuKapat(); }, "ikinci");
  mbtn(k, "⚙️ Ayarlar", () => menuAc("ayarlar"), "ikinci");
  mbtn(k, "🏠 Ana Menü", async () => { kaydet(); sonKayit = await yukle(); $("oyun").classList.add("gizli"); menuAc("ana"); }, "ikinci");
}

function menuSihirbaz(k) {
  const a = sihir.adim;
  k.innerHTML = `<div class="adimlar">${[1, 2, 3].map(i => `<i class="${i === a ? "aktif" : i < a ? "bitti" : ""}"></i>`).join("")}</div>`;
  const liste = document.createElement("div"); liste.className = "kartlar";
  if (a === 1) {
    k.insertAdjacentHTML("beforeend", "<h2>1 • Şehrini seç</h2>");
    Object.entries(SEHIRLER).forEach(([key, s]) => {
      const b = document.createElement("button");
      b.className = "kart-sec" + (key === sihir.sehir ? " aktif" : "");
      b.innerHTML = `<b>${s.ad}</b><small>${(SEHIR_ACIKLAMA && SEHIR_ACIKLAMA[key]) || ""}</small>`;
      b.onclick = () => { sihir.sehir = key; menuAc("sihirbaz"); };
      liste.appendChild(b);
    });
  } else if (a === 2) {
    k.insertAdjacentHTML("beforeend", "<h2>2 • Partini seç</h2><p class='alt'>Diğer 4 parti rakibin. Hepsiyle görüşüp ittifak kurabilirsin.</p>");
    PARTI_LISTESI.forEach(key => {
      const P = PARTILER[key], b = document.createElement("button");
      b.className = "kart-sec" + (key === sihir.parti ? " aktif" : "");
      b.innerHTML = `<b>${P.ikon} ${P.ad}</b><small>Lider: ${P.lider} • ${P.gorus}</small><small class="ar">✅ ${P.arti}</small><small class="ek">⚠️ ${P.eksi}</small>`;
      b.onclick = () => { sihir.parti = key; menuAc("sihirbaz"); };
      liste.appendChild(b);
    });
  } else {
    k.insertAdjacentHTML("beforeend", "<h2>3 • Zorluk ve başlangıç</h2>");
    Object.entries(ZORLUK).forEach(([key, z]) => {
      const b = document.createElement("button");
      b.className = "kart-sec" + (key === sihir.zorluk ? " aktif" : "");
      b.innerHTML = `<b>${z.ad}</b><small>${z.ac} • Başlangıç parası ${fmt(z.nakit)}</small>`;
      b.onclick = () => { sihir.zorluk = key; menuAc("sihirbaz"); };
      liste.appendChild(b);
    });
    const l = document.createElement("label"); l.className = "satir";
    l.innerHTML = `<input type="checkbox" ${sihir.baskan ? "checked" : ""}> 🏛️ Belediye başkanı olarak başla <small>(kapalıysa aday olarak 12 ay sonra seçime girersin)</small>`;
    l.querySelector("input").onchange = e => { sihir.baskan = e.target.checked; };
    liste.appendChild(l);
  }
  k.appendChild(liste);
  const alt = document.createElement("div"); alt.className = "alt-btn";
  mbtn(alt, "←", () => { if (a > 1) { sihir.adim--; menuAc("sihirbaz"); } else menuAc("ana"); }, "ikinci");
  if (a < 3) mbtn(alt, "İleri →", () => { sihir.adim++; menuAc("sihirbaz"); });
  else mbtn(alt, "🚀 Başla", () => basla(yeniOyunKur(sihir.sehir, sihir.parti, sihir.baskan, sihir.zorluk)));
  k.appendChild(alt);
}

function menuAyarlar(k) {
  k.innerHTML = "<h2>⚙️ Ayarlar</h2>";
  const sec = (baslik, secenekler, mevcut, fn) => {
    const d = document.createElement("div"); d.className = "ayar";
    d.innerHTML = `<span>${baslik}</span>`;
    const g = document.createElement("div"); g.className = "seg";
    secenekler.forEach(([v, ad]) => {
      const b = document.createElement("button");
      b.textContent = ad; b.className = v === mevcut ? "aktif" : "";
      b.onclick = () => { fn(v); menuAc("ayarlar"); };
      g.appendChild(b);
    });
    d.appendChild(g); k.appendChild(d);
  };
  sec("Harita", [["2d", "🗺️ 2D"], ["3d", "🧊 3D"]], ayar.harita, v => {
    ayar.harita = v; ayarKaydet();
    if (oyun && H && H.ad !== v) { menuKapat(); haritaKur(v, H.merkez()); }
  });
  sec("Oto ay hızı", [[5000, "Yavaş"], [3000, "Normal"], [1500, "Hızlı"]], ayar.hiz, v => { ayar.hiz = v; ayarKaydet(); });
  sec("Ses", [[true, "🔊 Açık"], [false, "🔇 Kapalı"]], ayar.ses, v => { ayar.ses = v; ayarKaydet(); ses("iyi"); });
  sec("Titreşim", [[true, "📳 Açık"], [false, "Kapalı"]], ayar.titresim, v => { ayar.titresim = v; ayarKaydet(); ses("tik"); });
  sec("Hava ve gece", [[true, "🌦️ Açık"], [false, "Kapalı"]], ayar.hava, v => { ayar.hava = v; ayarKaydet(); if (oyun) havaGuncelle(); });
  k.insertAdjacentHTML("beforeend", "<p class='alt'>3D harita internetten ek dosya yükler; açılmazsa 2D'ye dönülür.</p>");
  mbtn(k, "🗑️ Kaydı Sil", () => {
    if (!confirm("Kayıtlı oyun silinsin mi?")) return;
    try { localStorage.removeItem(KAYIT); } catch (e) {}
    fetch("/api/save", { method: "POST", body: "{}" }).catch(() => {});
    sonKayit = null; menuAc(oyun ? "duraklat" : "ana");
  }, "ikinci");
  mbtn(k, "← Geri", () => menuAc(oyun && !$("oyun").classList.contains("gizli") ? "duraklat" : "ana"), "ikinci");
}

function menuYardim(k) {
  k.innerHTML = `<h2>❓ Nasıl Oynanır</h2><div class="yardim">
  <p>🗺️ <b>Harita:</b> Yakınlaştır (zoom 15+), gerçek dükkanlara dokun. Satın al, kirala, sat, onar.</p>
  <p>🏘️ <b>Emlak:</b> Değer endeksle oynar; kira gelir getirir. Afet ve faiz riskini yönet.</p>
  <p>🗳️ <b>Seçim:</b> ${DONEM} ayda bir. 5 parti yarışır, 31 kişilik meclis oluşur. Kaybedersen oyun bitmez.</p>
  <p>🤝 <b>Diplomasi:</b> Partilerle görüş (☕), ittifak kur. İttifak oy aktarır ve mecliste çoğunluk sağlar; karşılığında para ya da proje sözü ister.</p>
  <p>🏛️ <b>Meclis:</b> Başkansan proje, vergi ve anlaşmalar için meclis onayı gerekir; yoksa pazarlık edersin.</p>
  <p>📰 <b>Gazete ve 📊 İstatistik:</b> Piyasayı ve rakipleri takip et.</p></div>`;
  mbtn(k, "← Geri", () => menuAc(oyun && !$("oyun").classList.contains("gizli") ? "duraklat" : "ana"), "ikinci");
}

async function menuBaslat() {
  menuAc("ana");
  sonKayit = await yukle();
  if (menuEkran === "ana") menuAc("ana");
  $("yukleme").textContent = typeof L === "undefined" ? "⚠️ Harita kütüphanesi yüklenemedi (internet gerekli)" : "";
}
