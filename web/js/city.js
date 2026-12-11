"use strict";
// city.js — belediye yönetimi: bütçe, vergi, projeler, anlaşmalar

function tahsisDegis(k, d) {
  const t = oyun.tahsis;
  if (d > 0) {
    const kaynak = TAH.filter(x => x !== k && t[x] >= 5).sort((a, b) => t[b] - t[a])[0];
    if (!kaynak) return;
    t[kaynak] -= 5; t[k] += 5;
  } else {
    if (t[k] < 5) return;
    const hedef = TAH.filter(x => x !== k).sort((a, b) => t[a] - t[b])[0];
    t[k] -= 5; t[hedef] += 5;
  }
}

function yonetimCiz() {
  const my = mayorMu();
  let h = "";
  if (!my) {
    h += `<p class="kucuk">🎯 Muhalefettesin. Belediyeyi <b>${PARTILER[oyun.baskanParti].ad}</b> yönetiyor. Seçime ${secimeKalan()} ay var. Şehrin durumu:</p>`;
    TAH.forEach(k => { h += bar(TAH_AD[k], oyun.m[k], "#7fb0ff"); });
    $("yonetim-icerik").innerHTML = h;
    return;
  }
  const gel = gelirAy();
  h += `<p class="kucuk">🏛️ Kasa: <b>${tl(oyun.kasa)}</b><br>Aylık belediye geliri: ${tl(gel)}<br>Her ay gelirin ~%${Math.round((1 - GIDER_PAYI * mayEtki("gider")) * 100)}'i (≈ ${tl(gel * (1 - GIDER_PAYI * mayEtki("gider")))}) kasaya kalır; projeler ve kararlar buradan ödenir.</p>`;
  h += `<p class="kucuk">🏛️ Meclis desteğin: <b>${destekKoltuk()}/${MECLIS}</b> ${destekKoltuk() >= MECLIS_COGUNLUK ? "✅ projeler sorunsuz geçer" : "⚠️ projeler için muhalefetle pazarlık gerekir"}</p>`;
  h += `<h3>📊 Şehir durumu</h3>`;
  TAH.forEach(k => { h += bar(TAH_AD[k], oyun.m[k], "#7fb0ff"); });
  h += `<h3>💶 Emlak vergisi</h3><div class="vergi-satir" id="vergi-satir"></div><p class="kucuk">Yüksek vergi: kasa artar, esnaf ve emlak piyasası zarar görür.</p>`;
  h += `<h3>💼 Bütçe dağılımı (%)</h3><div id="tah-liste"></div>`;
  h += `<h3>🏗️ Projeler</h3><div class="liste" id="proje-liste"></div>`;
  h += `<h3>🤝 Şehirlerarası anlaşmalar</h3><div class="liste" id="anlasma-liste"></div>`;
  h += `<h3>📜 Kararlar</h3><div class="liste" id="karar-liste"></div>`;
  $("yonetim-icerik").innerHTML = h;

  [["Düşük", 0.8], ["Normal", 1], ["Yüksek", 1.25]].forEach(([ad, v]) => {
    const b = document.createElement("button");
    b.textContent = ad + " (x" + v + ")";
    if (oyun.vergi === v) b.className = "aktif";
    b.onclick = () => {
      if (v === oyun.vergi) return;
      meclisOnay("Emlak vergisi x" + v, () => { oyun.vergi = v; haber(`🧾 ${sehir.ad} belediyesi emlak vergisini x${v} yaptı`, "piyasa"); yenile(); yonetimCiz(); });
    };
    $("vergi-satir").appendChild(b);
  });
  TAH.forEach(k => {
    const d = document.createElement("div");
    d.className = "tah";
    d.innerHTML = `<span>${TAH_AD[k]}</span>`;
    const e = document.createElement("button"); e.textContent = "−"; e.onclick = () => { tahsisDegis(k, -1); yenile(); yonetimCiz(); };
    const a = document.createElement("button"); a.textContent = "+"; a.onclick = () => { tahsisDegis(k, 1); yenile(); yonetimCiz(); };
    const s = document.createElement("b"); s.textContent = "%" + oyun.tahsis[k];
    d.appendChild(e); d.appendChild(s); d.appendChild(a);
    $("tah-liste").appendChild(d);
  });
  PROJELER.forEach(p => {
    const mal = p.maliyet * buOlcek() * mayEtki("proje");
    const dev = oyun.projeler.find(x => x.id === p.id);
    const b = document.createElement("button");
    b.className = "liste-btn" + (dev ? " anlasma" : "");
    const bonus = Object.keys(p.bonus).map(k => TAH_AD[k].split(" ")[0] + " +" + p.bonus[k]).join(", ");
    b.innerHTML = `<b>${p.ikon} ${p.ad}</b><small>${tl(mal)} • ${p.sure} ay • ${bonus}${dev ? " • 🚧 " + dev.kalan + " ay kaldı" : ""}</small>`;
    if (dev || oyun.kasa < mal) b.disabled = true;
    b.onclick = () => meclisOnay(p.ad, () => {
      if (oyun.kasa < mal) { log("Kasa yetersiz (pazarlık ödünü sonrası)", "kotu"); yenile(); return; }
      oyun.kasa -= mal; oyun.projeler.push({ id: p.id, kalan: p.sure });
      log(`🚧 ${p.ad} başladı (−${tl(mal)})`, "siy"); haber(`🚧 ${p.ikon} ${p.ad} projesi başladı`, "proje");
      yenile(); yonetimCiz();
    });
    $("proje-liste").appendChild(b);
  });
  ANLASMALAR.forEach(a => {
    const aktif = oyun.anlasma[a.id];
    const mal = gel * 0.05;
    const b = document.createElement("button");
    b.className = "liste-btn" + (aktif ? " anlasma" : "");
    b.innerHTML = `<b>${aktif ? "✅" : "🤝"} ${a.ad}</b><small>${a.ac} • ${a.sure} ay • imza bedeli ${tl(mal)}${aktif ? " • kalan " + aktif + " ay" : ""}</small>`;
    if (aktif || oyun.kasa < mal) b.disabled = true;
    b.onclick = () => meclisOnay(a.ad, () => {
      if (oyun.kasa < mal) { log("Kasa yetersiz (pazarlık ödünü sonrası)", "kotu"); yenile(); return; }
      oyun.kasa -= mal; oyun.anlasma[a.id] = a.sure; log(`🤝 ${a.ad} imzalandı`, "iyi"); yenile(); yonetimCiz();
    });
    $("anlasma-liste").appendChild(b);
  });
  KARARLAR.forEach(k => {
    const mal = gel * k.oran;
    const bk = (oyun.kd[k.id] || 0) - oyun.gun;
    const b = document.createElement("button");
    b.className = "liste-btn";
    b.innerHTML = `<b>${k.ikon} ${k.ad}</b><small>${tl(mal)} (kasadan) • ${k.ac}${bk > 0 ? " • ⏳ " + bk + " ay" : ""}</small>`;
    if (bk > 0 || oyun.kasa < mal) b.disabled = true;
    b.onclick = () => { kararUygula(k, "bel"); yonetimCiz(); };
    $("karar-liste").appendChild(b);
  });
}
