"use strict";
// data.js — sabit veriler: şehirler, partiler, mülk türleri, afetler, projeler, gündem olayları

const KAYIT = "belediye_v6";
const AYAR_KEY = "belediye_ayar";

const DONEM = 24;          // seçim aralığı (ay)
const ILK_ADAY = 12;       // aday olarak başlarsan ilk seçim
const TS = 0.01;           // mülk veri karesi (derece)
const MIN_ZOOM = 15;

const KOMISYON = 0.02;
const KIRA_LIMIT = 3;       // aynı anda en fazla kaç dükkan kiralayıp işletebilirsin
const KIRA_DEPOZITO = 6;    // depozito (aylık kira cinsinden, kiralamayı bitirince iade)
const KIRA_ACILIS = 4;      // açılış masrafı (aylık kira cinsinden, iade edilmez)

const FAIZ = 0.025;        // aylık kredi faizi

const GRUP = ["isci", "esnaf", "aile", "genc"];

const GRUP_AD = { isci: "👷 İşçiler", esnaf: "🧑‍💼 Esnaf", aile: "👨‍👩‍👧 Aileler", genc: "🎓 Gençler" };

const TAH = ["altyapi", "saglik", "cevre", "afet", "sosyal"];

const TAH_AD = { altyapi: "🛣️ Altyapı & Ulaşım", saglik: "🏥 Sağlık & Eğitim", cevre: "🌳 Çevre & Park", afet: "🚒 Afet Hazırlığı", sosyal: "🎭 Sosyal & Kültür" };

const SEHIRLER = {
  kayseri: { ad: "Kayseri", lat: 38.7225, lng: 35.4875, nufus: 1.45e6, fiyat: 1.0, deniz: false, obruk: 2 },
  ankara:  { ad: "Ankara",  lat: 39.9208, lng: 32.8541, nufus: 5.8e6,  fiyat: 1.35, deniz: false, obruk: 0 },
  istanbul:{ ad: "İstanbul", lat: 41.0370, lng: 28.9850, nufus: 15.7e6, fiyat: 2.2, deniz: true,  obruk: 0 },
  izmir:   { ad: "İzmir",   lat: 38.4189, lng: 27.1287, nufus: 4.4e6,  fiyat: 1.4, deniz: true,  obruk: 0 },
  antalya: { ad: "Antalya", lat: 36.8841, lng: 30.7056, nufus: 2.7e6,  fiyat: 1.55, deniz: true, obruk: 1 },
  bursa:   { ad: "Bursa",   lat: 40.1826, lng: 29.0665, nufus: 3.2e6,  fiyat: 1.1, deniz: false, obruk: 0 },
  konya:   { ad: "Konya",   lat: 37.8715, lng: 32.4846, nufus: 2.3e6,  fiyat: 0.95, deniz: false, obruk: 3 },
  trabzon: { ad: "Trabzon", lat: 41.0027, lng: 39.7168, nufus: 0.8e6,  fiyat: 1.0, deniz: true,  obruk: 0 },
};

const PARTILER = {
  emek: { ad: "Emek ve Dayanışma Partisi", kisa: "Emek", ikon: "🌹", renk: "#d94a4a",
    gorus: "Sosyal devlet, işçi hakları, güçlü kamu hizmeti",
    aff: { isci: .9, genc: .5, aile: .3, esnaf: .3 },
    etki: { saglik: 1.2, sosyal: 1.2, gelir: .92 },
    arti: "Başkanken sağlık ve sosyal harcama %20 verimli", eksi: "Belediye geliri −%8" },
  atilim: { ad: "Yeni Atılım Partisi", kisa: "Atılım", ikon: "🚀", renk: "#3a8fe0",
    gorus: "Serbest piyasa, yatırım, girişimcilik",
    aff: { esnaf: .9, genc: .5, isci: .3, aile: .3 },
    etki: { altyapi: 1.1, drift: .004, saglik: .9, sosyal: .9 },
    arti: "Başkanken altyapı verimli, emlak piyasası +%0.4/ay", eksi: "Sağlık ve sosyal verim −%10" },
  vatan: { ad: "Vatan ve Gelenek Partisi", kisa: "Vatan", ikon: "🏛️", renk: "#d9a62a",
    gorus: "Aile, gelenek, istikrar",
    aff: { aile: .9, esnaf: .5, isci: .3, genc: .3 },
    etki: { afet: 1.2, sosyal: 1.1, cevre: .85 },
    arti: "Başkanken afet hazırlığı +%20, sosyal +%10", eksi: "Çevre verimi −%15" },
  yesil: { ad: "Yeşil Gelecek Partisi", kisa: "Yeşil", ikon: "🌿", renk: "#4ab86a",
    gorus: "Çevre, gençlik, sürdürülebilir kalkınma",
    aff: { genc: .9, isci: .5, aile: .3, esnaf: .3 },
    etki: { cevre: 1.35, altyapi: .9 },
    arti: "Başkanken çevre harcaması %35 verimli", eksi: "Altyapı verimi −%10" },
  hamle: { ad: "Millî Hamle Partisi", kisa: "Hamle", ikon: "🏗️", renk: "#9a6ad9",
    gorus: "Kalkınma, büyük projeler, altyapı",
    aff: { esnaf: .6, isci: .6, aile: .5, genc: .3 },
    etki: { proje: .85, altyapi: 1.1, gider: 1.08 },
    arti: "Başkanken projeler %15 ucuz, altyapı +%10", eksi: "Belediye giderleri +%8" },
};

const AI_TAH = {
  emek:   { altyapi: 15, saglik: 30, cevre: 15, afet: 15, sosyal: 25 },
  atilim: { altyapi: 35, saglik: 15, cevre: 10, afet: 20, sosyal: 20 },
  vatan:  { altyapi: 20, saglik: 20, cevre: 10, afet: 25, sosyal: 25 },
  yesil:  { altyapi: 15, saglik: 20, cevre: 35, afet: 15, sosyal: 15 },
  hamle:  { altyapi: 30, saglik: 20, cevre: 15, afet: 20, sosyal: 15 },
};

const SHOP = {
  supermarket: ["🛒", "Market", 9e6], convenience: ["🏪", "Bakkal", 3e6], bakery: ["🥖", "Fırın", 3.5e6],
  clothes: ["👕", "Giyim Mağazası", 5e6], shoes: ["👟", "Ayakkabı Mağazası", 4.5e6], jewelry: ["💍", "Kuyumcu", 14e6],
  mobile_phone: ["📱", "Telefoncu", 5e6], electronics: ["💻", "Elektronik", 6e6], hairdresser: ["💈", "Kuaför", 2.5e6],
  butcher: ["🥩", "Kasap", 3e6], furniture: ["🛋️", "Mobilya", 8e6], car_repair: ["🔧", "Oto Servis", 5e6],
  car: ["🚗", "Oto Galeri", 12e6], books: ["📚", "Kitapçı", 3e6], florist: ["💐", "Çiçekçi", 2.5e6],
  optician: ["👓", "Optik", 4e6], greengrocer: ["🥬", "Manav", 2.5e6], cosmetics: ["💄", "Kozmetik", 4e6],
  stationery: ["✏️", "Kırtasiye", 3e6],
};

const AMEN = {
  restaurant: ["🍽️", "Restoran", 6e6], cafe: ["☕", "Kafe", 4.5e6], fast_food: ["🍔", "Fast Food", 4e6],
  pharmacy: ["💊", "Eczane", 7e6], bank: ["🏦", "Banka Şubesi", 25e6], fuel: ["⛽", "Akaryakıt İstasyonu", 40e6],
};

function kategori(t) {
  if (!t) return null;
  if (t.shop) return SHOP[t.shop] || ["🏬", "Dükkan", 4e6];
  if (t.amenity && AMEN[t.amenity]) return AMEN[t.amenity];
  if (t.tourism === "hotel") return ["🏨", "Otel", 60e6];
  return null;
}

const AFET = {
  deprem:  { ad: "🌋 DEPREM", r: [1200, 3500], dmg: 0.5, ac: "Şiddetli deprem!" },
  sel:     { ad: "🌊 SEL", r: [600, 1500], dmg: 0.3, ac: "Dereler taştı, alt kotlar sular altında!" },
  firtina: { ad: "🌪️ FIRTINA", r: [1000, 2500], dmg: 0.15, ac: "Fırtına çatıları uçurdu!" },
  obruk:   { ad: "🕳️ OBRUK", r: [150, 300], dmg: 0.9, ac: "Zemin çöktü, obruk açıldı!" },
  tsunami: { ad: "🌊 TSUNAMİ", r: [800, 1800], dmg: 0.6, ac: "Kıyıya dev dalga vurdu!" },
};

const PROJELER = [
  { id: "park",   ikon: "🌳", ad: "Yeni park ve yeşil alan", maliyet: 30e6,  sure: 2, bonus: { cevre: 8, sosyal: 3 } },
  { id: "yol",    ikon: "🛣️", ad: "Yol ve köprü yenileme",   maliyet: 90e6,  sure: 4, bonus: { altyapi: 8 } },
  { id: "spor",   ikon: "🏟️", ad: "Spor ve kültür merkezi",  maliyet: 50e6,  sure: 3, bonus: { sosyal: 10 } },
  { id: "hastane", ikon: "🏥", ad: "Yeni şehir hastanesi",    maliyet: 120e6, sure: 5, bonus: { saglik: 12 } },
  { id: "donusum", ikon: "🏗️", ad: "Deprem dönüşüm programı", maliyet: 200e6, sure: 8, bonus: { afet: 12 } },
  { id: "metro",  ikon: "🚇", ad: "Raylı sistem hattı",      maliyet: 150e6, sure: 6, bonus: { altyapi: 12, cevre: 4 } },
];

const ANLASMALAR = [
  { id: "nigde",    ad: "Niğde — OSB'ye 100 işçi anlaşması", gelir: 0.05, sure: 6, ac: "Aylık gelirin %5'i kadar ek bütçe" },
  { id: "sivas",    ad: "Sivas — ihracat anlaşması",          gelir: 0.08, sure: 8, ac: "Aylık gelirin %8'i kadar ek bütçe" },
  { id: "kirsehir", ad: "Kırşehir — tarım ürünleri ticareti", gelir: 0.04, sure: 5, ac: "Aylık gelirin %4'ü kadar ek bütçe" },
];

const KARARLAR = [
  { id: "vergi",  ikon: "🧾", ad: "Esnafa vergi indirimi", oran: 0.15, g: { esnaf: 8, isci: -1 }, ac: "Esnaf +8, işçi −1" },
  { id: "zam",    ikon: "💼", ad: "Belediye işçilerine zam", oran: 0.20, g: { isci: 8, esnaf: -2 }, ac: "İşçi +8, esnaf −2" },
  { id: "festival", ikon: "🎪", ad: "Gençlik festivali", oran: 0.12, g: { genc: 8 }, ac: "Gençler +8" },
  { id: "aile",   ikon: "👨‍👩‍👧", ad: "Aile destek paketi", oran: 0.15, g: { aile: 8 }, ac: "Aileler +8" },
];

const KAMPANYA = [
  { id: "miting",  ikon: "📣", ad: "Meydan mitingi",         maliyet: 1500000, kamp: 4,   ac: "Seçim puanı +4" },
  { id: "reklam",  ikon: "📺", ad: "Medya reklam kampanyası", maliyet: 800000,  kamp: 2,   ac: "Seçim puanı +2" },
  { id: "saha",    ikon: "🚪", ad: "Kapı kapı saha çalışması", maliyet: 500000, kamp: 1, g: { aile: 3 }, ac: "Seçim +1, aileler +3" },
  { id: "aciklama", ikon: "🎤", ad: "Rakibi eleştiren açıklama", maliyet: 400000, kamp: 1.5, ac: "Seçim puanı +1.5" },
];

const GUNDEM = [
  { t: "b", b: "🧑‍💼 Esnaf kira artışından şikayetçi", m: "Çarşı esnafı belediye kiralarının yükseldiğini söylüyor.",
    s: [{ e: "Kira desteği ver (kasadan)", bel: -0.10, g: { esnaf: 6 } }, { e: "Yok say", g: { esnaf: -5 } }] },
  { t: "b", b: "👷 İşçiler zam istiyor", m: "Belediye şirketi işçileri hayat pahalılığına karşı ek ödeme istiyor.",
    s: [{ e: "Ek ödeme yap (kasadan)", bel: -0.15, g: { isci: 7 } }, { e: "Reddet", g: { isci: -6, esnaf: 2 } }] },
  { t: "b", b: "🎓 Gençler spor tesisi istiyor", m: "Üniversiteliler mahalleye spor ve kültür alanı istiyor.",
    s: [{ e: "Yap (kasadan)", bel: -0.10, g: { genc: 7 } }, { e: "Ertele", g: { genc: -4 } }] },
  { t: "b", b: "🏬 Yabancı şirket yatırım teklif etti", m: "Büyük bir şirket belediyeden çevre izni istiyor ve peşin ödeme öneriyor.",
    s: [{ e: "Kabul et (kasaya para girer)", bel: 0.15, g: { esnaf: 3, genc: -5 } }, { e: "Reddet", g: { genc: 3 } }] },
  { t: "b", b: "📰 Basında ihale iddiası", m: "Bir gazete belediye ihalesiyle ilgili iddia yayınladı.",
    s: [{ e: "Soruşturma aç (kasadan)", bel: -0.06, g: { aile: 4, esnaf: -2 } }, { e: "Görmezden gel", skandal: 6 }] },
  { t: "b", b: "🌍 Komşu belediyeden ortak proje", m: "Komşu şehir ortak bir lojistik projesi öneriyor.",
    s: [{ e: "Ortak ol (kasaya para girer)", bel: 0.08, g: { esnaf: 3 } }, { e: "Reddet", g: { esnaf: -1 } }] },
  { t: "m", b: "🎙️ Gazeteciler görüş istiyor", m: "Yerel gazeteciler belediyenin son kararlarına yorumunu soruyor.",
    s: [{ e: "Sert eleştiri yap", kamp: 2, skandal: 1 }, { e: "Ölçülü ol", kamp: 1, g: { aile: 1 } }] },
  { t: "m", b: "🏢 Esnaf odası toplantısı", m: "Esnaf odası seni toplantıya davet etti.",
    s: [{ e: "Katıl (−500.000 TL)", kisi: -500000, g: { esnaf: 5 } }, { e: "Gitme", g: { esnaf: -2 } }] },
  { t: "m", b: "🏘️ Mahalle sakinleri sorun anlatıyor", m: "Bir mahallede yağmurda yollar göle dönüyor, sakinler seni çağırdı.",
    s: [{ e: "Mahalleye git (−300.000 TL)", kisi: -300000, g: { aile: 4 }, kamp: 1 }, { e: "Yetkililere yönlendir", g: { aile: 1 } }] },
];

const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.openstreetmap.fr/api/interpreter"];


// ===================== PARTİ EKLERİ (lider ve ideoloji konumu) =====================
// pos: [ekonomi: -1 sol … +1 piyasa, değerler: -1 gelenekçi … +1 özgürlükçü]; yakın konum = uyumlu partiler
const PARTI_EK = {
  emek:   { lider: "Defne Karahan",   pos: [-0.8, 0.4] },
  atilim: { lider: "REÇEL TAHİN ERSOĞAN",    pos: [0.8, 0.3] },
  vatan:  { lider: "Halil Sönmez",    pos: [0.3, -0.8] },
  yesil:  { lider: "KE MAL KOLTUKDAR",     pos: [-0.4, 0.8] },
  hamle:  { lider: "Cengiz Aydoğan",  pos: [0.4, -0.2] },
};
Object.keys(PARTI_EK).forEach(k => Object.assign(PARTILER[k], PARTI_EK[k]));
const PARTI_LISTESI = Object.keys(PARTILER);

// ===================== MECLİS & SİYASET =====================
const GIDER_PAYI = 0.5;   // gelirin ne kadarı belediye giderlerine gider (kalanı kasaya girer)
const MECLIS = 31;                              // belediye meclisi üye sayısı
const MECLIS_COGUNLUK = 16;
const GORUSME_MALIYET = 150000;                 // bir görüşme (kişisel para)
const SALDIRI_MALIYET = 600000;                 // rakibi eleştiren kampanya (kişisel para)
const ZORLUK = {
  kolay:  { ad: "Kolay",  ac: "Bol nakit, az afet, zayıf rakipler", nakit: 25e6, afet: 0.8, rakip: 0.85 },
  normal: { ad: "Normal", ac: "Dengeli oyun",                        nakit: 15e6, afet: 1,   rakip: 1 },
  zor:    { ad: "Zor",    ac: "Az nakit, sık afet, güçlü rakipler",  nakit: 8e6,  afet: 1.3, rakip: 1.2 },
};
const SEHIR_ACIKLAMA = {
  kayseri: "Sanayi ve ticaret şehri. Obruk riski var.",
  ankara:  "Başkent. Büyük pazar, yüksek rekabet.",
  istanbul: "Dev metropol, en pahalı mülkler, deprem ve tsunami riski.",
  izmir:   "Ege kıyısı, liman ve turizm.",
  antalya: "Turizm şehri, kıyı, tsunami ve obruk riski.",
  bursa:   "Sanayi ve tarih. Orta fiyatlar.",
  konya:   "Geniş ova, ucuz mülk, yüksek obruk riski.",
  trabzon: "Karadeniz kıyısı, küçük ve canlı şehir.",
};

// Parti hedefleri (ittifak şartı "söz" verirken)
const HABER_SABLON = {
  piyasaYuk: ["📈 Emlak piyasası hareketli: fiyatlar %{x} yükseldi", "📈 Dükkan fiyatlarında rekor: %{x} artış"],
  piyasaDus: ["📉 Emlak piyasasında soğuma: fiyatlar %{x} düştü", "📉 Yatırımcılar temkinli: fiyatlar %{x} geriledi"],
};
