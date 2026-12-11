"use strict";
// property.js — mülk işlemleri: satın alma, satış, tamir, sigorta, imar; mülk paneli

function mulkAc(id) {
  const p = oyun.sahip[id] || oyun.kirada[id] || poi[id];
  if (!p) return;
  const own = !!oyun.sahip[id], kirada = !!oyun.kirada[id];
  if (!own && !kirada && p.yat !== undefined) return yatMulkAc(p);
  if (own && p.arsa) return insaatAc(p);
  const d = deger(p) * (1 - p.hasar * 0.5);
  const alisF = deger(p) * (1 + KOMISYON);
  let m = `<b>${esc(p.kat)}</b><br>Piyasa değeri: <b>${tl(d)}</b><br>Kira: ${tl(kiraAy(p))}/ay • Getiri: %${(p.kira * 100).toFixed(2)}/ay`;
  const sec = [];
  if (own) {
    const kz = d - p.alis;
    m += `<br>Alış: ${tl(p.alis)} • ${kz >= 0 ? "Kâr" : "Zarar"}: <b>${tl(Math.abs(kz))}</b>`;
    if (p.hasar > 0.02) m += `<br>⚠️ Hasar: %${Math.round(p.hasar * 100)} (kira ve değer düşük)`;
    m += `<br>Sigorta: ${p.sig ? "✅ var" : "yok"}`;
    const net = deger(p) * (1 - p.hasar * 0.5) * (1 - KOMISYON);
    sec.push({ etiket: `💰 Sat (+${tl(net)})`, fn: () => mulkSat(id) });
    if (p.hasar > 0.05) {
      const t = deger(p) * p.hasar * 0.5;
      sec.push({ etiket: `🔨 Tamir et (−${tl(t)})`, pasif: oyun.nakit < t, ikinci: true, fn: () => mulkTamir(id) });
    }
    sec.push({ etiket: p.sig ? "🛡️ Sigortayı iptal et" : `🛡️ Sigorta yaptır (aylık ${tl(deger(p) * 0.0004)})`, ikinci: true, fn: () => { p.sig = !p.sig; log(`🛡️ ${p.ad}: sigorta ${p.sig ? "yapıldı" : "iptal edildi"}`, "iyi"); yenile(); } });
    const z = p.kiraZam || 1;
    m += `<br>Kira katsayısı: x${z.toFixed(1)}${p.bos > 0 ? " • 🚪 kiracı yok (" + p.bos + " ay)" : ""}`;
    sec.push({ etiket: `📈 Kirayı artır (x${Math.min(1.4, z + 0.1).toFixed(1)}, kiracı çıkma riski)`, pasif: z >= 1.4, ikinci: true, fn: () => { p.kiraZam = Math.min(1.4, z + 0.1); yenile(); mulkAc(id); } });
    if (z > 0.8) sec.push({ etiket: `📉 Kirayı düşür (x${Math.max(0.8, z - 0.1).toFixed(1)})`, ikinci: true, fn: () => { p.kiraZam = Math.max(0.8, z - 0.1); yenile(); mulkAc(id); } });
    if (mayorMu()) sec.push({ etiket: "📐 İmar değişikliği çıkar (+%25 değer, %45 skandal riski)", ikinci: true, fn: () => imarYap(id) });
  } else if (kirada) {
    m = `<b>${esc(p.kat)}</b> — 🔑 kiracısın<br>Aylık kira: <b>${tl(kiraBedeli(p))}</b><br>Depozito: ${tl(p.depozito)} (çıkınca iade)`;
    if (p.sonNet !== undefined) m += `<br>Geçen ay işletme: <b>${p.sonNet >= 0 ? "+" : "−"}${tl(Math.abs(p.sonNet))}</b>`;
    if (p.hasar > 0.05) m += `<br>⚠️ Dükkan hasarlı (%${Math.round(p.hasar * 100)}), ciro düşük. Ev sahibi onarıyor.`;
    const ca = p.calisan || 0, rk = kiraBedeli(p) * 1.5;
    m += `<br>👷 Çalışan: ${ca}/3 (+%8 ciro, maaş kirayın %25'i) • 📣 Reklam: ${p.reklam > 0 ? p.reklam + " ay kaldı" : "yok"}`;
    sec.push({ etiket: `📣 Reklam ver (−${tl(rk)}, 3 ay +%20 ciro)`, pasif: oyun.nakit < rk || p.reklam > 0, ikinci: true, fn: () => { oyun.nakit -= rk; p.reklam = 3; log(`📣 ${p.ad} reklam kampanyası başladı`, "iyi"); yenile(); mulkAc(id); } });
    if (ca < 3) sec.push({ etiket: "👷 Çalışan işe al", ikinci: true, fn: () => { p.calisan = ca + 1; yenile(); mulkAc(id); } });
    if (ca > 0) sec.push({ etiket: "👷 Çalışan çıkar", ikinci: true, fn: () => { p.calisan = ca - 1; yenile(); mulkAc(id); } });
    sec.push({ etiket: `🚪 Kiralamayı bitir (depozito +${tl(p.depozito)})`, fn: () => kiraBitir(id) });
  } else {
    const aylik = kiraBedeli(p), pesin = aylik * (KIRA_DEPOZITO + KIRA_ACILIS);
    const adet = Object.keys(oyun.kirada).length;
    m += `<br><small>🔑 Kiralarsan: aylık kira ${tl(aylik)} • peşin ${tl(pesin)} (depozito ${KIRA_DEPOZITO} ay, iade; açılış ${KIRA_ACILIS} ay). Dükkanı sen işletirsin: kâr da zarar da senin.</small>`;
    sec.push({ etiket: `🛒 Satın al (${tl(alisF)})`, pasif: oyun.nakit < alisF, fn: () => mulkAl(id) });
    sec.push({ etiket: `🔑 Kirala ve işlet (peşin ${tl(pesin)})`, pasif: oyun.nakit < pesin || adet >= KIRA_LIMIT, ikinci: true, fn: () => mulkKirala(id) });
    if (adet >= KIRA_LIMIT) m += `<br>⚠️ En fazla ${KIRA_LIMIT} dükkan kiralayabilirsin.`;
  }
  sec.push({ etiket: "Kapat", ikinci: true });
  dialog(`${p.ikon} ${p.ad}`, m, sec);
}

function mulkAl(id) {
  const p = poi[id] || oyun.sahip[id];
  const f = deger(p) * (1 + KOMISYON);
  if (oyun.nakit < f) { log("Yetersiz nakit", "kotu"); return; }
  oyun.nakit -= f;
  p.alis = f; p.hasar = 0; p.carpan = 1;
  oyun.sahip[p.id] = p;
  ikonGuncelle(p.id);
  log(`🏘️ ${p.ikon} ${p.ad} satın alındı (−${tl(f)})`, "iyi"); ses("iyi");
  yenile();
}

function mulkKirala(id) {
  const p = poi[id];
  if (!p || oyun.sahip[id] || oyun.kirada[id]) return;
  const aylik = kiraBedeli(p), pesin = aylik * (KIRA_DEPOZITO + KIRA_ACILIS);
  if (Object.keys(oyun.kirada).length >= KIRA_LIMIT) { log(`En fazla ${KIRA_LIMIT} dükkan kiralayabilirsin`, "kotu"); return; }
  if (oyun.nakit < pesin) { log("Yetersiz nakit", "kotu"); return; }
  oyun.nakit -= pesin;
  p.depozito = aylik * KIRA_DEPOZITO;
  p.hasar = 0; p.sonNet = undefined;
  oyun.kirada[p.id] = p;
  ikonGuncelle(p.id);
  log(`🔑 ${p.ikon} ${p.ad} kiralandı ve açıldı (peşin −${tl(pesin)}, aylık kira ${tl(aylik)})`, "iyi");
  yenile();
}

function kiraBitir(id) {
  const p = oyun.kirada[id];
  if (!p) return;
  oyun.nakit += p.depozito;
  log(`🚪 ${p.ad} kiralaması bitti (depozito +${tl(p.depozito)} iade)`, "iyi");
  delete oyun.kirada[id];
  p.depozito = 0; p.hasar = 0; p.sonNet = undefined;
  poi[id] = p;
  ikonGuncelle(id);
  yenile();
}

function mulkSat(id) {
  const p = oyun.sahip[id];
  if (!p) return;
  const net = deger(p) * (1 - p.hasar * 0.5) * (1 - KOMISYON);
  oyun.nakit += net;
  const kz = net - p.alis;
  delete oyun.sahip[id];
  p.sig = false; p.carpan = 1; p.hasar = 0;
  poi[id] = p;
  ikonGuncelle(id);
  log(`💰 ${p.ad} satıldı (+${tl(net)}) • ${kz >= 0 ? "kâr" : "zarar"} ${tl(Math.abs(kz))}`, kz >= 0 ? "iyi" : "kotu");
  yenile();
}

function mulkTamir(id) {
  const p = oyun.sahip[id];
  const t = deger(p) * p.hasar * 0.5;
  if (oyun.nakit < t) return;
  oyun.nakit -= t; p.hasar = 0;
  ikonGuncelle(id);
  log(`🔨 ${p.ad} tamir edildi (−${tl(t)})`, "iyi");
  yenile();
}

function imarYap(id) {
  const p = oyun.sahip[id];
  if (!p || !mayorMu()) return;
  p.carpan = (p.carpan || 1) * 1.25;
  log(`📐 ${p.ad} çevresinde imar değişikliği çıktı: değer +%25`, "siy");
  if (Math.random() < 0.45) {
    oyun.skandal = clamp(oyun.skandal + 6, 0, 20);
    const r = PARTILER[oyun.rakipler[0]];
    haber(`📰 İmar tartışması: ${PARTILER[oyun.parti].kisa} başkanı kendi mülkünün değerini artırmakla suçlanıyor`, "siyaset");
    banner(`📰 İMAR REZALETİ! ${r.kisa}: "Başkan kendi mülkünün değerini artırdı!"`);
    log("📰 İmar skandalı patladı! Seçim puanın düştü (−6).", "kotu");
  }
  yenile();
}

function mulkPanelCiz() {
  const pf = portfoy(), kira = aylikKira();
  let h = `<p class="kucuk">💵 Nakit: <b>${tl(oyun.nakit)}</b><br>🏘️ Portföy değeri: <b>${tl(pf)}</b><br>🏦 Borç: <b>${tl(oyun.borc)}</b> (aylık faiz %${(FAIZ * 100).toFixed(1)})<br>📊 Net varlık: <b>${tl(netVarlik())}</b><br>🧾 Aylık kira geliri: ${tl(kira)}<br>🔑 Kiracı olarak depozito: ${tl(depozitolar())}<br>📈 Emlak endeksi: ${oyun.endeks.toFixed(2)}</p>`;
  h += `<div id="kredi-satir"></div><h3>Mülklerim (${Object.keys(oyun.sahip).length})</h3><div class="liste" id="mulk-liste"></div>`;
  h += `<h3>🔑 Kiraladıklarım (${Object.keys(oyun.kirada).length}/${KIRA_LIMIT})</h3><div class="liste" id="kira-liste"></div>`;
  $("mulk-icerik").innerHTML = h;
  const ks = $("kredi-satir");
  const limit = pf * 0.6 + 10e6;
  const k1 = document.createElement("button");
  k1.className = "ana-btn ikinci"; k1.textContent = "🏦 Kredi çek (+5.000.000 TL)";
  if (oyun.borc + 5e6 > limit) k1.disabled = true;
  k1.onclick = () => { oyun.borc += 5e6; oyun.nakit += 5e6; log("🏦 5M TL kredi çekildi", "siy"); yenile(); mulkPanelCiz(); };
  const k2 = document.createElement("button");
  k2.className = "ana-btn ikinci"; k2.textContent = "💳 Borç öde (−5.000.000 TL)";
  if (oyun.borc <= 0 || oyun.nakit < Math.min(5e6, oyun.borc)) k2.disabled = true;
  k2.onclick = () => { const o = Math.min(5e6, oyun.borc); oyun.borc -= o; oyun.nakit -= o; yenile(); mulkPanelCiz(); };
  ks.appendChild(k1); ks.appendChild(k2);
  const kutu = $("mulk-liste");
  Object.values(oyun.sahip).sort((a, b) => deger(b) - deger(a)).forEach(p => {
    const b = document.createElement("button");
    b.className = "liste-btn";
    b.innerHTML = `<b>${p.ikon} ${esc(p.ad)}</b><small>${tl(deger(p) * (1 - p.hasar * 0.5))} • kira ${tl(kiraAy(p))}/ay${p.hasar > 0.05 ? " • ⚠️ hasar %" + Math.round(p.hasar * 100) : ""}${p.sig ? " • 🛡️" : ""}</small>`;
    b.onclick = () => { panelKapat("mulk"); haritaGit(p.lat, p.lng, 17); };
    kutu.appendChild(b);
  });
  if (!Object.keys(oyun.sahip).length) kutu.innerHTML = `<p class="kucuk">Henüz mülkün yok. Haritayı yakınlaştır, bir dükkana dokun ve satın al.</p>`;
  const kk = $("kira-liste");
  Object.values(oyun.kirada).forEach(p => {
    const b = document.createElement("button");
    b.className = "liste-btn";
    const son = p.sonNet === undefined ? "henüz ay geçmedi" : "geçen ay " + (p.sonNet >= 0 ? "+" : "−") + tl(Math.abs(p.sonNet));
    b.innerHTML = `<b>${p.ikon} ${esc(p.ad)}</b><small>kira ${tl(kiraBedeli(p))}/ay • ${son}${p.hasar > 0.05 ? " • ⚠️ hasarlı" : ""}</small>`;
    b.onclick = () => { panelKapat("mulk"); haritaGit(p.lat, p.lng, 17); };
    kk.appendChild(b);
  });
  if (!Object.keys(oyun.kirada).length) kk.innerHTML = `<p class="kucuk">Henüz kiraladığın dükkan yok. Haritada bir dükkana dokunup "Kirala ve işlet"i seç.</p>`;
}
