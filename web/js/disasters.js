"use strict";
// disasters.js — afetler (deprem, sel, fırtına, obruk, tsunami)

function afetUret() {
  const w = [["deprem", 3], ["sel", 3], ["firtina", 3], ["obruk", 1 + (sehir.obruk || 0)]];
  if (sehir.deniz) w.push(["tsunami", 1]);
  let top = w.reduce((a, b) => a + b[1], 0), r = Math.random() * top, tip = w[0][0];
  for (const [t, a] of w) { if (r < a) { tip = t; break; } r -= a; }
  const A = AFET[tip];
  const lat = sehir.lat + (Math.random() - 0.5) * 0.08, lng = sehir.lng + (Math.random() - 0.5) * 0.10;
  const rad = A.r[0] + Math.random() * (A.r[1] - A.r[0]);
  const koruma = 0.6 * oyun.m.afet / 100;
  oyun.bolge.push({ lat, lng, r: rad, c: 1 - A.dmg * 0.5 * (1 - koruma) });
  const cl = Math.cos(lat * Math.PI / 180);
  let etk = 0, oden = 0;
  Object.values(oyun.sahip).forEach(p => {
    const dx = (p.lng - lng) * cl * 111320, dy = (p.lat - lat) * 110540;
    if (Math.sqrt(dx * dx + dy * dy) > rad) return;
    const dmg = clamp(A.dmg * (0.5 + Math.random()) * (1 - koruma), 0, 1);
    etk++;
    if (p.sig) { const od = deger(p) * dmg * 0.8; oyun.nakit += od; oden += od; p.hasar = Math.min(p.hasar, 0.1); }
    else p.hasar = Math.min(1, p.hasar + dmg);
    ikonGuncelle(p.id);
  });
  Object.values(oyun.kirada).forEach(p => {       // kiracı olarak işlettiğin dükkanlar da zarar görür
    const dx = (p.lng - lng) * cl * 111320, dy = (p.lat - lat) * 110540;
    if (Math.sqrt(dx * dx + dy * dy) > rad) return;
    p.hasar = Math.min(1, p.hasar + clamp(A.dmg * (0.5 + Math.random()) * (1 - koruma), 0, 1));
    etk++;
    ikonGuncelle(p.id);
  });
  TAH.forEach(k => { oyun.m[k] = clamp(oyun.m[k] - A.dmg * (4 + Math.random() * 6), 0, 100); });
  haritaDaire(lat, lng, rad);
  const metin = `${A.ad}! ${A.ac} Etkilenen mülkün: ${etk}` + (oden ? ` • sigorta ödemesi +${tl(oden)}` : "") + ` • bölgede fiyatlar düştü (fırsat olabilir).`;
  banner(metin);
  sehirYardim();
  log("⚠️ " + metin, "kotu");
  haber(`${A.ad} ${sehir.ad}'ı vurdu! ${A.ac}`, "afet");
  if (mayorMu()) {
    dialog("🚨 Afet yönetimi", `${A.ad} şehri vurdu. Halk senden açıklama bekliyor.`, [
      { etiket: "Acil yardım paketi (kasadan %20 aylık gelir)", pasif: oyun.kasa < gelirAy() * 0.2, fn: () => { oyun.kasa -= gelirAy() * 0.2; efektUygula({ g: { aile: 5, isci: 3 } }); log("🚨 Acil yardım paketi dağıtıldı.", "siy"); yenile(); } },
      { etiket: "Kaynak ayırma", ikinci: true, fn: () => { efektUygula({ g: { aile: -6, isci: -3 }, skandal: oyun.m.afet < 45 ? 3 : 0 }); log("🎤 Muhalefet: 'Belediye afet halkını yalnız bıraktı!'", "siy"); yenile(); } },
    ]);
  } else {
    dialog("🎤 Muhalefet fırsatı", `${A.ad} şehri vurdu. Şu an belediye yönetimi ${PARTILER[oyun.baskanParti].kisa}'de.`, [
      { etiket: "Afet bölgesine git, yönetimi eleştir (−600.000 TL)", pasif: oyun.nakit < 600000, fn: () => { oyun.nakit -= 600000; efektUygula({ kamp: 2.5, g: { aile: 2 } }); log("🎤 Afet bölgesinden yönetime sert eleştiri.", "siy"); yenile(); } },
      { etiket: "Sessiz kal", ikinci: true },
    ]);
  }
}
