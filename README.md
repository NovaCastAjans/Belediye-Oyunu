# 🏛️ Belediye Başkanı — Siyaset & Emlak

Gerçek harita üzerinde dükkan alıp kiralayan, parti seçip seçime giren, şehri yöneten oyun.

## Çalıştırma (Termux / bilgisayar)
    python app.py
Sonra tarayıcıda `http://127.0.0.1:8080` aç. Sadece Python gerekir, `pip install` yok. Harita ve dükkanlar için internet lazım.

## Klasörler
    app.py            Python sunucusu: oyunu sunar, dükkan verisini (OpenStreetMap) önbelleğe alır, kaydı dosyaya yazar
    web/index.html    sayfa iskeleti
    web/css/style.css görünüm
    web/js/
      util.js         küçük yardımcılar
      data.js         sabitler: şehirler, partiler, mülk türleri, afetler, projeler, gündem
      state.js        oyun durumu, değerleme, kiralama hesabı, kayıt
      map.js          Leaflet haritası, dükkanların yüklenmesi
      property.js     satın al, kirala, sat, tamir, sigorta, imar, mülk paneli
      disasters.js    deprem, sel, fırtına, obruk, tsunami
      politics.js     anket, seçim, halk grupları, kampanya, halk talepleri
      city.js         belediye bütçesi, vergi, projeler, anlaşmalar
      ui.js           diyaloglar, üst bar, günlük
      game.js         aylık döngü, başlangıç ekranı, düğmeler
      hata.js         JS hatasını ekranda kırmızı satırda gösterir
    cache/            (otomatik) indirilen dükkan verisi
    saves/save.json   (otomatik) oyun kaydı

## Yeni özellik eklerken
- Yeni sabit/ayar → `data.js`
- Yeni mülk işlemi → `property.js`
- Yeni afet → `data.js` (AFET) + `disasters.js`
- Yeni halk talebi → `data.js` (GUNDEM)


## v7 — Siyaset, diplomasi ve 3D
- 5 parti seçimde yarışır, 31 kişilik meclis kurulur (çoğunluk 16).
- Diplomasi: görüş (☕), ittifak (🤝), saldırı (🗞️); ittifak oy aktarır, karşılığında para/proje sözü ister.
- Meclis onayı: proje, vergi ve anlaşmalar için.
- Gazete ve istatistik panelleri, seçim ilerleme çubuğu, ana menü, yeni oyun sihirbazı, zorluk, ayarlar.
- 2D (Leaflet) / 3D (MapLibre, eğimli harita + 3D bina) harita; 3D açılamazsa 2D'ye döner.
- Yeni dosyalar: js/menu.js, js/diplomacy.js, js/news.js, js/map2d.js, js/map3d.js

## v8
- Mahalleler (3x3, yatırım ve değer etkisi), kriz/skandal olayları, koalisyon belediyesi (güvensizlik önergesi), açık artırma
- Dükkan yönetimi: reklam, çalışan, kira zammı; şehirler arası ticaret; başarımlar
- Ses/titreşim, hava ve gece görünümü, seçim gecesi ekranı
- Yeni dosyalar: js/mahalle.js, js/events.js, js/extras.js

## v9
- Rakip yatırımcılar (js/yatirimci.js): dükkan alıp satarlar, sana teklif verirler, devralma teklifi yapabilirsin
- Şehirler arası başkan ilişkileri (js/baskanlar.js): kardeş şehir, ticaret ve afet yardım anlaşmaları

## Kayıt (v10)
- Her oyuncunun gizli bir oyuncu kodu vardır (Ana menü → Kayıt ve Yedek). Kayıt bu koda bağlıdır.
- UPSTASH_REDIS_REST_URL ve UPSTASH_REDIS_REST_TOKEN ortam değişkenleri tanımlıysa kayıtlar bulutta kalıcı saklanır (Render için).
- Tanımlı değilse saves/<kod>.json dosyasına yazılır.
- Menüden kaydı dosya olarak indirip yükleyebilirsin.

## v11
- İnşaat (js/insaat.js): haritada boş yere dokun, arsa al, apartman/site/iş merkezi/AVM yap
- Ulusal siyaset (js/ulusal.js): 48 ayda bir genel seçim, milletvekilliği, genel başkanlık, cumhurbaşkanlığı, kanun/kararname
