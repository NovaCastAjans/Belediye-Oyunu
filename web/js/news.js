"use strict";
// news.js — gazete (haberler), manşetler, istatistik grafikleri

function haber(metin, tip) {
  oyun.haberler.unshift({ ay: oyun.gun, t: metin, tip: tip || "genel" });
  if (oyun.haberler.length > 40) oyun.haberler.length = 40;
}

// Ay sonunda duruma göre bir manşet üretir
function mansetUret(ch) {
  if (Math.abs(ch) > 0.02) {
    const liste = ch > 0 ? HABER_SABLON.piyasaYuk : HABER_SABLON.piyasaDus;
    haber(liste[Math.floor(Math.random() * liste.length)].replace("{x}", Math.abs(ch * 100).toFixed(1)), "piyasa");
    return;
  }
  if (oyun.gun % 4 === 0) {
    const a = anket();
    const s = PARTI_LISTESI.map(k => [k, a.anket[k]]).sort((x, y) => y[1] - x[1]);
    haber(`📊 Anket: ${PARTILER[s[0][0]].kisa} %${s[0][1].toFixed(0)} ile önde, ${PARTILER[s[1][0]].kisa} %${s[1][1].toFixed(0)} ile ikinci`, "anket");
  }
}

// Her ay geçmişe bir nokta ekler (grafikler için)
function gecmisEkle() {
  const a = secimHesapla();
  oyun.gecmis.push({ ay: oyun.gun, endeks: oyun.endeks, varlik: netVarlik(), oy: a.son[oyun.parti] });
  if (oyun.gecmis.length > 120) oyun.gecmis.shift();
}

function haberCiz() {
  let h = `<div class="gazete"><div class="gazete-ad">📰 ${esc(sehir.ad)} Gazetesi</div>`;
  if (!oyun.haberler.length) h += `<p class="kucuk">Henüz haber yok. Birkaç ay geçir.</p>`;
  oyun.haberler.forEach(n => { h += `<div class="haber ${n.tip}"><small>Ay ${n.ay}</small><span>${esc(n.t)}</span></div>`; });
  h += `</div>`;
  $("haber-icerik").innerHTML = h;
}

// Basit çizgi grafiği (SVG)
function grafikSvg(vals, renk, baslik, bicim) {
  if (vals.length < 2) return `<div class="grafik"><b>${baslik}</b><p class="kucuk">Grafik için en az 2 ay gerekir.</p></div>`;
  const W = 300, H = 90, mn = Math.min(...vals), mx = Math.max(...vals), span = (mx - mn) || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * W).toFixed(1)},${(H - 6 - (v - mn) / span * (H - 14)).toFixed(1)}`).join(" ");
  const son = vals[vals.length - 1], ilk = vals[0], d = ((son - ilk) / (ilk || 1)) * 100;
  return `<div class="grafik"><div class="g-ust"><b>${baslik}</b><span style="color:${renk}">${bicim(son)} <small>(${d >= 0 ? "+" : ""}${d.toFixed(0)}%)</small></span></div>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline fill="none" stroke="${renk}" stroke-width="2.2" stroke-linejoin="round" points="${pts}"/></svg></div>`;
}

function istatCiz() {
  const g = oyun.gecmis;
  let h = `<p class="kucuk">Son ${g.length} ayın gidişatı.</p>`;
  h += grafikSvg(g.map(x => x.endeks), "#7fe8a0", "📈 Emlak endeksi", v => v.toFixed(2));
  h += grafikSvg(g.map(x => x.varlik), "#ffdc64", "💰 Net varlığın", v => fmt(v) + " TL");
  h += grafikSvg(g.map(x => x.oy), PARTILER[oyun.parti].renk, "🗳️ Seçim oyun oranın", v => "%" + v.toFixed(1));
  const s = sayimIstat();
  h += `<h3>📋 Özet</h3><p class="kucuk">Mülk: <b>${s.mulk}</b> • Kiralanan: <b>${s.kira}</b><br>Toplam kira geliri: <b>${tl(aylikKira())}</b>/ay<br>Dönem: <b>${oyun.donem}</b> • Ay: <b>${oyun.gun}</b><br>Meclis desteği: <b>${destekKoltuk()}/${MECLIS}</b></p>`;
  $("istat-icerik").innerHTML = h;
}

function sayimIstat() { return { mulk: Object.keys(oyun.sahip).length, kira: Object.keys(oyun.kirada).length }; }
