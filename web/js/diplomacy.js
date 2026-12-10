"use strict";
// diplomacy.js — görüşmeler, ittifaklar, meclis onayı ve pazarlık, rakip partilerin hamleleri

const rakipListe = () => PARTI_LISTESI.filter(k => k !== oyun.parti);
const ilDeger = k => oyun.iliski[k] || 0;
function ilDegis(k, d) { oyun.iliski[k] = clamp((oyun.iliski[k] || 0) + d, -100, 100); }
function ilEtiket(v) { return v >= 60 ? "Yakın dost" : v >= 30 ? "Sıcak" : v >= 0 ? "Nötr" : v >= -30 ? "Soğuk" : "Düşman"; }
const ilSayiRenk = v => (v >= 30 ? "#5fd" : v >= 0 ? "#ffdc64" : "#f88");

// ----- Görüşme -----
const GORUSME_SOZ = [
  "Çay eşliğinde uzun bir sohbet ettiniz. Ortak noktalar bulundu.",
  "Şehrin sorunlarını konuştunuz. Karşılıklı anlayış arttı.",
  "Nazik bir görüşme oldu; ama bazı konularda ayrıldınız.",
  "Mahalle gezisine birlikte çıktınız. Fotoğraflar basına yansıdı.",
];

function gorus(k) {
  if (oyun.nakit < GORUSME_MALIYET || oyun.gun < (oyun.gorusmeKd[k] || 0)) return;
  oyun.nakit -= GORUSME_MALIYET;
  oyun.gorusmeKd[k] = oyun.gun + 1;
  const d = Math.round(5 + Math.random() * 8 + uyum(oyun.parti, k) * 6);
  ilDegis(k, d);
  const P = PARTILER[k];
  log(`☕ ${P.lider} ile görüşüldü: ilişki +${d}`, "siy");
  dialog(`☕ ${P.lider} (${P.kisa})`, GORUSME_SOZ[Math.floor(Math.random() * GORUSME_SOZ.length)] + `<br><b>İlişki +${d}</b> (şimdi: ${ilEtiket(ilDeger(k))})`, [{ etiket: "Tamam", fn: yenile }]);
}

// ----- İttifak -----
function ittifakTeklif(k) {
  if (oyun.ittifak) { log("Zaten bir ittifakın var.", "kotu"); return; }
  const P = PARTILER[k], il = ilDeger(k), u = uyum(oyun.parti, k);
  if (il < 20) {
    ilDegis(k, -2);
    dialog(`❌ ${P.kisa} reddetti`, `${P.lider}: "Henüz birbirimizi yeterince tanımıyoruz. Önce görüşmeler yapalım."<br><small>İttifak için ilişki en az 20 olmalı (şu an ${il}).</small>`, [{ etiket: "Tamam", fn: yenile }]);
    return;
  }
  const sans = clamp((il - 10) / 100 * 0.7 + u * 0.55, 0.05, 0.95);
  if (Math.random() > sans) {
    ilDegis(k, -6);
    haber(`🗞️ ${P.kisa}, ${PARTILER[oyun.parti].kisa}'in ittifak teklifini geri çevirdi`, "siyaset");
    dialog(`❌ ${P.kisa} reddetti`, `${P.lider}: "Programlarımız çok farklı, bu ittifak olmaz."<br><small>Uyum %${Math.round(u * 100)} • kabul şansı %${Math.round(sans * 100)} idi.</small>`, [{ etiket: "Tamam", fn: yenile }]);
    return;
  }
  talepDialog(k);
}

function talepDialog(k, gelen) {
  const P = PARTILER[k], il = ilDeger(k), u = uyum(oyun.parti, k);
  const para = Math.round(Math.max(1.5e6, netVarlik() * 0.03) / 1e5) * 1e5;
  const sec = [];
  sec.push({ etiket: `💰 Kampanya katkısı: ${tl(para)}`, pasif: oyun.nakit < para, fn: () => { oyun.nakit -= para; ittifakKur(k); } });
  if (mayorMu()) {
    const pr = PROJELER[Math.floor(Math.random() * PROJELER.length)];
    sec.push({ etiket: `📜 Söz: ${pr.ikon} ${pr.ad} seçime kadar bitsin`, fn: () => {
      oyun.sozler.push({ k, proje: pr.id, bitis: oyun.sonrakiSecim, say0: oyun.tamam.filter(x => x === pr.id).length });
      ittifakKur(k);
    } });
  }
  if (il >= 60 && u >= 0.55) sec.push({ etiket: "🤝 Dostluk gereği karşılıksız", fn: () => ittifakKur(k) });
  sec.push({ etiket: "Vazgeç", ikinci: true, fn: yenile });
  dialog(`🤝 ${P.kisa} ittifak şartı`, `${P.lider}: "${gelen ? "Sizinle seçime birlikte girmek isteriz. " : "Teklifinizi kabul edebiliriz. "}Karşılığında şunu bekliyoruz:"`, sec);
}

function ittifakKur(k) {
  oyun.ittifak = k;
  ilDegis(k, 10);
  haber(`🤝 ${PARTILER[oyun.parti].kisa} ve ${PARTILER[k].kisa} seçim ittifakı kurdu`, "siyaset");
  log(`🤝 ${PARTILER[k].kisa} ile ittifak kuruldu. Seçimde oyları aktarılacak, meclis desteği artacak.`, "iyi");
  yenile();
}

function ittifakBoz(k) {
  dialog("💔 İttifakı boz?", `${PARTILER[k].kisa} ile ittifak bozulursa ilişki −30 olur, verdiğin sözler de iptal olur.`, [
    { etiket: "Evet, boz", fn: () => {
      oyun.ittifak = null;
      oyun.sozler = oyun.sozler.filter(s => s.k !== k);
      ilDegis(k, -30);
      haber(`💔 ${PARTILER[oyun.parti].kisa}-${PARTILER[k].kisa} ittifakı bozuldu`, "siyaset");
      yenile();
    } },
    { etiket: "Vazgeç", ikinci: true },
  ]);
}

// ----- Kara kampanya -----
function saldir(k) {
  if (oyun.nakit < SALDIRI_MALIYET || k === oyun.ittifak) return;
  oyun.nakit -= SALDIRI_MALIYET;
  oyun.rakipHasar[k] = Math.min(8, (oyun.rakipHasar[k] || 0) + 2.5);
  const P = PARTILER[k];
  if (Math.random() < 0.35) {
    oyun.skandal = clamp(oyun.skandal + 3, 0, 20);
    ilDegis(k, -12);
    haber(`📰 ${PARTILER[oyun.parti].kisa}'e "kara propaganda" suçlaması`, "siyaset");
    log(`📰 ${P.kisa}'e saldırı geri tepti: skandal +3, ilişki −12`, "kotu");
  } else {
    ilDegis(k, -5);
    log(`🗞️ ${P.kisa}'e yönelik kampanya etkili oldu (oyları −2.5)`, "iyi");
  }
  yenile();
}

// ----- Meclis onayı ve pazarlık (başkanken projeler ve vergi değişikliği için) -----
function meclisOnay(ad, devam, ekler) {
  ekler = ekler || [];
  const dest = destekKoltuk(ekler);
  if (dest >= MECLIS_COGUNLUK) { devam(); return; }
  const bedel = Math.round(gelirAy() * 0.06);
  const sec = [];
  rakipListe().filter(k => k !== oyun.ittifak && !ekler.includes(k) && (oyun.meclis[k] || 0) > 0)
    .sort((a, b) => (oyun.meclis[b] || 0) - (oyun.meclis[a] || 0)).forEach(k => {
      const P = PARTILER[k];
      sec.push({ etiket: `${P.ikon} ${P.kisa}: ${oyun.meclis[k]} koltuk • ilişki ${ilDeger(k)} • ödün ${tl(bedel)}`, pasif: oyun.kasa < bedel, fn: () => pazarlik(k, ad, devam, ekler, bedel) });
    });
  sec.push({ etiket: "Vazgeç", ikinci: true, fn: yenile });
  dialog(`🏛️ Meclis onayı: ${ad}`, `Meclis desteğin <b>${dest}/${MECLIS}</b>, çoğunluk için <b>${MECLIS_COGUNLUK}</b> gerekir.<br>Bir muhalefet partisiyle pazarlık yap (kasadan ödün verilir; başarı şansı ilişkine ve ideolojik uyuma bağlı):`, sec);
}

function pazarlik(k, ad, devam, ekler, bedel) {
  if (oyun.kasa < bedel) return;
  oyun.kasa -= bedel;
  const P = PARTILER[k];
  const sans = clamp(0.25 + ilDeger(k) / 160 + uyum(oyun.parti, k) * 0.35, 0.1, 0.92);
  if (Math.random() < sans) {
    ilDegis(k, 6);
    log(`🏛️ ${P.kisa} "${ad}" için destek verdi (+${oyun.meclis[k]} koltuk)`, "iyi");
    meclisOnay(ad, devam, ekler.concat([k]));
  } else {
    ilDegis(k, -8);
    log(`🏛️ ${P.kisa} "${ad}" önerisini reddetti`, "kotu");
    dialog(`❌ ${P.kisa} destek vermedi`, `${P.lider}: "Bu teklife evet diyemeyiz."<br>İlişki −8. Başka bir partiyi deneyebilirsin.`, [
      { etiket: "Başka parti dene", fn: () => meclisOnay(ad, devam, ekler) },
      { etiket: "Vazgeç", ikinci: true, fn: yenile },
    ]);
  }
}

// ----- Verilen sözler -----
function sozKontrol() {
  oyun.sozler = oyun.sozler.filter(s => {
    if (oyun.tamam.filter(x => x === s.proje).length > s.say0) {
      ilDegis(s.k, 15);
      haber(`✅ ${PARTILER[oyun.parti].kisa}, ${PARTILER[s.k].kisa}'e verdiği sözü tuttu`, "siyaset");
      log(`✅ ${PARTILER[s.k].kisa}'e verilen söz tutuldu: ilişki +15`, "iyi");
      return false;
    }
    return true;
  });
}

function sozleriDegerlendir() {
  sozKontrol();
  oyun.sozler.forEach(s => {
    const pr = PROJELER.find(x => x.id === s.proje);
    ilDegis(s.k, -40);
    oyun.skandal = clamp(oyun.skandal + 4, 0, 20);
    if (oyun.ittifak === s.k) oyun.ittifak = null;
    haber(`😠 ${PARTILER[s.k].kisa}: "${PARTILER[oyun.parti].kisa} sözünü tutmadı: ${pr ? pr.ad : "proje"}"`, "siyaset");
    log(`😠 ${PARTILER[s.k].kisa}'e verilen söz tutulmadı: ilişki −40, skandal +4, ittifak bozuldu`, "kotu");
  });
  oyun.sozler = [];
}

// ----- Aylık siyasi hareketler (yapay zekâ partiler) -----
function aiIttifakUret() {
  oyun.aiIttifak = [];
  const adaylar = [];
  const uygun = rakipListe().filter(k => k !== oyun.ittifak);
  for (let i = 0; i < uygun.length; i++) for (let j = i + 1; j < uygun.length; j++) {
    const u = uyum(uygun[i], uygun[j]);
    if (u >= 0.6) adaylar.push([uygun[i], uygun[j], u]);
  }
  adaylar.sort((a, b) => b[2] - a[2]);
  if (adaylar.length && Math.random() < 0.65) {
    const [a, b] = adaylar[0];
    oyun.aiIttifak = [[a, b]];
    haber(`🤝 ${PARTILER[a].kisa} ve ${PARTILER[b].kisa} seçim ittifakı kurdu. Rekabet sertleşiyor!`, "siyaset");
    log(`🤝 Rakipler birleşti: ${PARTILER[a].kisa} + ${PARTILER[b].kisa}`, "siy");
  }
}

function gelenTeklif() {
  if (oyun.ittifak || secimeKalan() > 14 || secimeKalan() < 2 || Math.random() > 0.12) return;
  const adaylar = rakipListe().filter(k => ilDeger(k) >= 25 && uyum(oyun.parti, k) >= 0.4 && !oyun.aiIttifak.some(p => p.includes(k)));
  if (!adaylar.length) return;
  const k = adaylar.sort((a, b) => ilDeger(b) - ilDeger(a))[0];
  const P = PARTILER[k];
  dialog(`🤝 ${P.kisa}'den ittifak teklifi`, `${P.lider} sana ulaştı: seçime ittifak halinde girmeyi öneriyor. İlişkiniz: ${ilEtiket(ilDeger(k))}.`, [
    { etiket: "Görüşmeyi kabul et", fn: () => talepDialog(k, true) },
    { etiket: "Reddet", ikinci: true, fn: () => { ilDegis(k, -4); yenile(); } },
  ]);
}

function rakipHamle() {
  if (Math.random() > 0.35) return;
  const k = rakipListe()[Math.floor(Math.random() * 4)];
  const P = PARTILER[k];
  const r = Math.random();
  if (r < 0.4) {
    oyun.aiKamp[k] = clamp((oyun.aiKamp[k] || 0) + 1.2, -6, 8);
    haber(`🎤 ${P.kisa} lideri ${P.lider} ${sehir.ad}'da miting yaptı`, "siyaset");
  } else if (r < 0.75 && oyun.baskanParti !== k) {
    const g = GRUP[Math.floor(Math.random() * GRUP.length)];
    if (mayorMu()) { oyun.gb[g] = clamp(oyun.gb[g] - 2, -25, 25); }
    haber(`🗣️ ${P.kisa}: "Belediye ${GRUP_AD[g].replace(/^\S+\s/, "").toLowerCase()} konusunda yetersiz"`, "siyaset");
  } else {
    const d = Math.random() < 0.5 ? 3 : -3;
    ilDegis(k, d);
    haber(`🗞️ ${P.kisa} ile ilişkiler ${d > 0 ? "ısındı" : "gerildi"}`, "siyaset");
  }
}

function siyasetAylik() {
  // ilişkiler yavaş yavaş nötre döner; ittifak ortağıyla bakım yapılıyorsa korunur
  rakipListe().forEach(k => {
    const il = ilDeger(k);
    oyun.iliski[k] = clamp(il * 0.985 + (oyun.ittifak === k ? 0.8 : 0), -100, 100);
  });
  if (oyun.ittifak && ilDeger(oyun.ittifak) < -10) {
    haber(`💔 ${PARTILER[oyun.parti].kisa}-${PARTILER[oyun.ittifak].kisa} ittifakı çöktü (ilişkiler bozuldu)`, "siyaset");
    log("💔 İttifak çöktü: ilişkiler çok bozuldu.", "kotu");
    oyun.ittifak = null;
  }
  sozKontrol();
  if (secimeKalan() === 6) aiIttifakUret();
  rakipHamle();
  gelenTeklif();
}

// ----- GÖRÜŞME PANELİ -----
function iliskiBar(v) {
  const w = (v + 100) / 2;
  return `<div class="bar"><span>İlişki: ${ilEtiket(v)}</span><div class="bar-i"><i style="width:${w}%;background:${ilSayiRenk(v)}"></i></div><b>${Math.round(v)}</b></div>`;
}

function gorusmeCiz() {
  const dest = destekKoltuk();
  let h = `<p class="kucuk">Meclis desteğin: <b>${dest}/${MECLIS}</b> (çoğunluk ${MECLIS_COGUNLUK}). Seçime <b>${secimeKalan()}</b> ay var.</p>${meclisSerit()}`;
  if (oyun.sozler.length) {
    h += `<h3>📜 Verdiğin sözler</h3>` + oyun.sozler.map(s => {
      const pr = PROJELER.find(x => x.id === s.proje);
      return `<p class="kucuk">${PARTILER[s.k].ikon} ${PARTILER[s.k].kisa}: <b>${pr ? pr.ikon + " " + pr.ad : s.proje}</b> seçime (${s.bitis - oyun.gun} ay) kadar bitmeli</p>`;
    }).join("");
  }
  h += `<h3>🤝 Partiler</h3><div id="gorusme-liste"></div>`;
  h += `<p class="kucuk alt">☕ Görüşme ${tl(GORUSME_MALIYET)} • 🗞️ Saldırı ${tl(SALDIRI_MALIYET)} (rakibin oyunu düşürür, %35 geri tepebilir) • İttifak: ortak seçime birlikte girer, oylarının çoğu sana geçer.</p>`;
  $("gorusme-icerik").innerHTML = h;
  const kutu = $("gorusme-liste");
  rakipListe().sort((a, b) => (oyun.meclis[b] || 0) - (oyun.meclis[a] || 0)).forEach(k => {
    const P = PARTILER[k], il = ilDeger(k), ort = oyun.ittifak === k;
    const kart = document.createElement("div");
    kart.className = "pkart" + (ort ? " ortak" : "");
    kart.style.setProperty("--pc", P.renk);
    kart.innerHTML = `<div class="pk-ust"><span class="ikon">${P.ikon}</span><div><b>${P.ad}</b><small>${P.lider} • ${oyun.meclis[k] || 0} koltuk • uyum %${Math.round(uyum(oyun.parti, k) * 100)}${oyun.baskanParti === k ? " • 🏛️ başkan" : ""}${ort ? " • 🤝 ORTAK" : ""}</small></div></div>${iliskiBar(il)}<div class="pk-btn"></div>`;
    const bt = kart.querySelector(".pk-btn");
    const bekle2 = (oyun.gorusmeKd[k] || 0) - oyun.gun;
    const ekle = (txt, fn, pasif) => { const b = document.createElement("button"); b.textContent = txt; if (pasif) b.disabled = true; b.onclick = fn; bt.appendChild(b); };
    ekle(bekle2 > 0 ? "☕ Görüştün" : "☕ Görüş", () => gorus(k), oyun.nakit < GORUSME_MALIYET || bekle2 > 0);
    if (ort) ekle("💔 İttifakı boz", () => ittifakBoz(k), false);
    else ekle("🤝 İttifak", () => ittifakTeklif(k), !!oyun.ittifak);
    ekle("🗞️ Saldır", () => saldir(k), ort || oyun.nakit < SALDIRI_MALIYET);
    kutu.appendChild(kart);
  });
}
