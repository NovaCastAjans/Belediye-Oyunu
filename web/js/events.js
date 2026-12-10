"use strict";
// events.js — kriz/skandal olayları, koalisyon belediyesi, açık artırma

const OLAYLAR = [
  { t: "b", b: "✊ Belediye işçileri greve çıktı", m: "Temizlik ve park işçileri ödenmeyen zamları gerekçe göstererek iş bıraktı. Çöpler birikiyor.",
    s: [{ e: "Zam ver (kasadan)", bel: -0.15, g: { isci: 8 } }, { e: "Arabulucu çağır (kasadan)", bel: -0.05, g: { isci: 2, aile: -1 } }, { e: "Sert tutum", g: { isci: -10, esnaf: 3 }, skandal: 3 }] },
  { t: "b", b: "⚖️ Savcılık ihale soruşturması açtı", m: "Bir belediye ihalesi hakkında yolsuzluk iddiası var. Basın peşinde.",
    s: [{ e: "Müdürü görevden al", g: { aile: 3 }, skandal: -2 }, { e: "Her şeyi savun", skandal: 8, g: { esnaf: 1 } }, { e: "Karşı saldırı: rakibi hedef al (kişisel para)", kisi: -300000, skandal: 2, il: -8 }] },
  { t: "h", b: "🗞️ Rakip parti seni suçladı", m: "Bir rakip parti lideri televizyonda seni mülk ve ihale konusunda hedef aldı.",
    s: [{ e: "Basın toplantısıyla yanıtla (kişisel para)", kisi: -100000, kamp: 2, skandal: -1 }, { e: "Dava aç (kişisel para)", kisi: -300000, skandal: -4 }, { e: "Sessiz kal", skandal: 4 }] },
  { t: "b", b: "🚰 Mahallede su kesintisi", m: "Ana boru patladı, bir mahalle günlerdir susuz. Halk sokakta.",
    s: [{ e: "Acil onarım (kasadan)", bel: -0.10, g: { aile: 5 }, mah: [8, 4] }, { e: "Tankerle idare et (kasadan)", bel: -0.03, g: { aile: -2 }, mah: [-8, -3] }] },
  { t: "m", b: "📢 Başkanın kötü bir hamlesi", m: "Yönetimdeki parti bir halkla ilişkiler krizi yaşıyor. Fırsatı değerlendirebilirsin.",
    s: [{ e: "Basın toplantısı düzenle (kişisel para)", kisi: -100000, kamp: 3 }, { e: "Sokakta halkla konuş", kamp: 1.5, g: { esnaf: 2 } }, { e: "Sessiz kal" }] },
  { t: "b", b: "🏭 Fabrika kapanıyor", m: "Şehrin büyük bir fabrikası kapanmak üzere. Yüzlerce işçi işini kaybedecek.",
    s: [{ e: "Teşvik paketi sun (kasadan)", bel: -0.12, g: { isci: 5 } }, { e: "Kapanışı kabul et", g: { isci: -8, esnaf: -2 } }] },
  { t: "b", b: "🌧️ Sel baskını", m: "Şiddetli yağış bir mahalleyi su altında bıraktı.",
    s: [{ e: "Afet yardımı (kasadan)", bel: -0.10, g: { aile: 4 }, mah: [3, 3] }, { e: "Valilikten yardım iste", g: { aile: -2 }, mah: [-5, -2] }] },
  { t: "b", b: "🎪 Yerel festival teklifi", m: "Esnaf ve gençler bir şehir festivali düzenlemek istiyor.",
    s: [{ e: "Destekle (kasadan)", bel: -0.07, g: { genc: 6, esnaf: 4 } }, { e: "Reddet", g: { genc: -3 } }] },
  { t: "h", b: "🎙️ Canlı yayın daveti", m: "Yerel bir kanal seni canlı yayına çağırdı. Zor sorular gelecek.",
    s: [{ e: "Katıl, açık konuş", kamp: 2.5, skandal: 1 }, { e: "Reddet", kamp: -1 }] },
  { t: "b", b: "🚧 Park projesine itiraz", m: "Bir grup mahalle sakini yeşil alanın yerine otopark istiyor.",
    s: [{ e: "Parkı koru", g: { genc: 3, aile: 2 }, mah: [3, 2] }, { e: "Otopark yap (kasaya gelir)", bel: 0.06, g: { esnaf: 3, genc: -3 }, mah: [-2, -3] }] },
];

function olayAc() {
  const liste = OLAYLAR.filter(o => (o.t === "h" || o.t === (mayorMu() ? "b" : "m")) && o.b !== oyun.sonOlay);
  if (!liste.length) return;
  const o = liste[Math.floor(Math.random() * liste.length)];
  oyun.sonOlay = o.b;
  dialog(o.b, o.m, o.s.map(sc => ({
    etiket: sc.e,
    pasif: !!((sc.bel && sc.bel < 0 && oyun.kasa < -sc.bel * gelirAy()) || (sc.kisi && sc.kisi < 0 && oyun.nakit < -sc.kisi)),
    fn: () => {
      efektUygula(sc);
      if (sc.il) { const r = oyun.rakipler[Math.floor(Math.random() * oyun.rakipler.length)]; ilDegis(r, sc.il); }
      if (sc.mah) { const m = oyun.mah[Math.floor(Math.random() * 9)]; m.gel += sc.mah[0]; m.mem = clamp(m.mem + sc.mah[1], 0, 100); }
      log("⚡ " + o.b + " → " + sc.e, "siy");
      haber(`${o.b}: ${PARTILER[oyun.parti].kisa} "${sc.e.replace(/ \(.*\)/, "")}" yolunu seçti`, "siyaset");
      yenile();
    },
  })));
}

// ----- Koalisyon belediyesi -----
function koalisyonAylik() {
  if (!mayorMu() || !oyun.ittifak || (oyun.meclis[oyun.parti] || 0) >= MECLIS_COGUNLUK) { oyun.koal = 0; return; }
  const o = oyun.ittifak, P = PARTILER[o];
  oyun.koal = (oyun.koal || 0) + 1;
  if (oyun.koal === 1) haber(`🤝 ${sehir.ad} belediyesi koalisyonla yönetiliyor: ${PARTILER[oyun.parti].kisa} + ${P.kisa}`, "siyaset");
  if (oyun.koal % 8 === 0) {
    const t = gelirAy() * 0.12;
    dialog("🤝 Koalisyon ortağı talepte bulundu", `${P.lider}: "Başkan yardımcılığı ve bütçeden pay istiyoruz. Yoksa desteğimizi gözden geçiririz."`, [
      { etiket: `Kabul et (kasadan ${fmt(t)})`, pasif: oyun.kasa < t, fn: () => { oyun.kasa -= t; ilDegis(o, 12); log("🤝 Ortağın talebi karşılandı", "iyi"); yenile(); } },
      { etiket: "Reddet", ikinci: true, fn: () => { ilDegis(o, -15); log("🤝 Ortağın talebi reddedildi, ilişki bozuldu", "kotu"); yenile(); } },
    ]);
  }
  if ((oyun.iliski[o] || 0) < -20 && Math.random() < 0.3) {
    dialog("🗳️ Güvensizlik önergesi!", `${P.kisa} meclis çoğunluğunu arkasına alıp başkanlığını düşürmek istiyor. Ortaklık dağılmış durumda.`, [
      { etiket: "Pazarlık et (kasadan, ilişkiyi kurtarabilir)", pasif: oyun.kasa < gelirAy() * 0.2, fn: () => { oyun.kasa -= gelirAy() * 0.2; ilDegis(o, 25); log("🤝 Güvensizlik önergesi geri çekildi", "iyi"); yenile(); } },
      { etiket: "Kaderine razı ol", ikinci: true, fn: () => {
        oyun.baskanParti = o; oyun.ittifak = null; oyun.projeler = []; oyun.anlasma = {}; oyun.koal = 0;
        ilDegis(o, -10);
        haber(`🗳️ Güvensizlik önergesi geçti: ${P.kisa} ${sehir.ad} belediye başkanlığını devraldı`, "siyaset");
        log("🗳️ Başkanlıktan düşürüldün. Sonraki seçimi bekle.", "kotu"); ses("kotu"); yenile();
      } },
    ]);
  }
}

// ----- Açık artırma -----
function acikArtirma() {
  const adaylar = Object.values(poi).filter(p => !oyun.sahip[p.id] && !oyun.kirada[p.id] && p.yat === undefined);
  if (!adaylar.length || dialogAcik()) return;
  const p = adaylar[Math.floor(Math.random() * adaylar.length)];
  const v = deger(p), rakip = v * (0.88 + Math.random() * 0.25);
  const sec = [0.92, 1.0, 1.1].map(t => ({
    etiket: `Teklif ver: ${tl(v * t)}`, pasif: oyun.nakit < v * t,
    fn: () => {
      const f = v * t;
      if (f >= rakip) {
        oyun.nakit -= f; p.alis = f; p.hasar = 0; p.carpan = 1; oyun.sahip[p.id] = p; ikonGuncelle(p.id);
        log(`🔨 Açık artırmayı kazandın: ${p.ikon} ${p.ad} (−${tl(f)}, piyasa ${tl(v)})`, "iyi");
        haber(`🔨 ${p.ad} açık artırmada ${tl(f)}'ye satıldı`, "piyasa"); ses("iyi");
      } else {
        log(`🔨 Rakip yatırımcı ${tl(rakip)} vererek ${p.ad}'ı aldı`, "kotu");
        haber(`🔨 ${p.ad} başka bir yatırımcıya gitti`, "piyasa");
      }
      yenile();
    },
  }));
  sec.push({ etiket: "Pas geç", ikinci: true });
  dialog(`🔨 Açık artırma: ${p.ikon} ${p.ad}`, `Haciz yoluyla satılan dükkan. Piyasa değeri ${tl(v)}. Rakip yatırımcılar da teklif verecek. Yüksek teklif kazandırır ama kârı yer.`, sec);
}
