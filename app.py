"""
Belediye Başkanı - yerel sunucu (sadece Python standart kütüphanesi, pip gerekmez)

Görevleri:
  1) web/ klasöründeki oyunu (HTML/CSS/JS) sunar
  2) /api/pois  -> gerçek dükkanları OpenStreetMap (Overpass) üzerinden çeker,
                   cache/ klasörüne kaydeder (aynı bölge bir daha internetten çekilmez)
  3) /api/save  -> oyun kaydını saves/save.json dosyasına yazar
     /api/load  -> kaydı geri verir (telefon tarayıcısı temizlense bile kayıt kalır)

Çalıştırma:  python app.py   (Termux'ta da aynı)
"""
import functools
import http.server
import json
import os
import socket
import socketserver
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

PORT = int(os.environ.get("PORT", "8080"))
BASE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(BASE, "web")
CACHE = os.path.join(BASE, "cache")
SAVES = os.path.join(BASE, "saves")
SAVE_FILE = os.path.join(SAVES, "save.json")

TILE = 0.01                    # derece; web/js/data.js içindeki TS ile aynı olmalı
CACHE_TTL = 30 * 24 * 3600     # önbellek 30 gün geçerli
MAX_SAVE = 8 * 1024 * 1024     # en fazla 8 MB kayıt
OVERPASS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
_iyi = [0]            # en son çalışan sunucunun sırası (bir dahaki sefere önce o denenir)

os.makedirs(CACHE, exist_ok=True)
os.makedirs(SAVES, exist_ok=True)

_upstream_lock = threading.Lock()   # Overpass'a aynı anda tek istek, arada küçük bekleme
_last_call = [0.0]


def overpass_query(la, lo):
    s, w = la * TILE, lo * TILE
    n, e = s + TILE, w + TILE
    bb = "%.5f,%.5f,%.5f,%.5f" % (s, w, n, e)
    return (
        '[out:json][timeout:25];('
        'node["shop"]["name"](%s);'
        'node["amenity"~"^(restaurant|cafe|fast_food|pharmacy|bank|fuel)$"]["name"](%s);'
        'node["tourism"="hotel"]["name"](%s););out body 60;' % (bb, bb, bb)
    )


def fetch_overpass(query, butce=24):
    """Overpass'tan veri çeker. Sunucuları sırayla dener; toplam süre `butce` saniyeyi geçmez.
    Testlerde bu fonksiyon değiştirilebilir."""
    data = urllib.parse.urlencode({"data": query}).encode()
    son = time.time() + butce
    last_err = "hiç sunucu denenemedi"
    sira = [_iyi[0]] + [i for i in range(len(OVERPASS)) if i != _iyi[0]]
    for i in sira:
        kalan = son - time.time()
        if kalan < 3:
            break
        url = OVERPASS[i]
        host = url.split("/")[2]
        try:
            req = urllib.request.Request(url, data=data, headers={"User-Agent": "BelediyeOyunu/1.0 (oyun)"})
            with urllib.request.urlopen(req, timeout=min(14, kalan)) as r:
                body = r.read()
            try:
                res = json.loads(body.decode("utf-8"))
            except ValueError:
                raise RuntimeError("JSON değil: %r" % body[:80])
            # Overpass yoğunken HATA yerine "remark" + boş liste döndürebilir: bunu başarı sayma
            if res.get("remark") and not res.get("elements"):
                raise RuntimeError("Overpass uyarısı: %s" % res["remark"])
            _iyi[0] = i
            return res
        except Exception as ex:  # sıradaki sunucuyu dene
            last_err = "%s: %s" % (host, ex)
            print("⚠️  Overpass hatası (%s): %s" % (host, ex))
    raise RuntimeError(last_err)


def read_cache(path):
    """Geçerli önbellek varsa döndürür. Boş sonuçlar sadece 10 dk güvenilir (hatalı boş yanıt kalıcı olmasın)."""
    if not os.path.exists(path):
        return None
    age = time.time() - os.path.getmtime(path)
    if age >= CACHE_TTL:
        return None
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if not data.get("elements") and age > 600:
        return None
    return data


def get_pois(la, lo):
    path = os.path.join(CACHE, "pois_%d_%d.json" % (la, lo))
    hit = read_cache(path)
    if hit is not None:
        return hit, True
    with _upstream_lock:
        # kilidi beklerken başka istek aynı bölgeyi doldurmuş olabilir
        hit = read_cache(path)
        if hit is not None:
            return hit, True
        wait = 1.0 - (time.time() - _last_call[0])
        if wait > 0:
            time.sleep(wait)
        try:
            data = fetch_overpass(overpass_query(la, lo))
        finally:
            _last_call[0] = time.time()
    # sadece gerekli alanları sakla
    out = {"elements": [
        {"type": e["type"], "id": e["id"], "lat": e["lat"], "lon": e["lon"], "tags": e.get("tags", {})}
        for e in data.get("elements", []) if e.get("type") == "node" and "lat" in e
    ]}
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False)
    os.replace(tmp, path)
    return out, False


def get_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Tarayıcı eski kodu önbellekten göstermesin
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Sadece /api isteklerini konsola yaz (statik dosyalar konsolu doldurmasın)
        if str(getattr(self, "path", "")).startswith("/api/"):
            super().log_message(fmt, *args)

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass   # tarayıcı beklemeyi bırakmış, sorun değil

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == "/api/pois":
            q = urllib.parse.parse_qs(u.query)
            try:
                la, lo = int(q["la"][0]), int(q["lo"][0])
                if not (-9000 <= la <= 9000 and -18000 <= lo <= 18000):
                    raise ValueError("aralık dışı")
            except Exception:
                return self.send_json({"error": "la ve lo tam sayı olmalı"}, 400)
            try:
                data, cached = get_pois(la, lo)
                data["cached"] = cached
                return self.send_json(data)
            except Exception as ex:
                return self.send_json({"error": "Overpass alınamadı: %s" % ex}, 502)
        if u.path == "/api/load":
            if not os.path.exists(SAVE_FILE):
                return self.send_json({"save": None})
            with open(SAVE_FILE, "r", encoding="utf-8") as f:
                return self.send_json({"save": json.load(f)})
        return super().do_GET()

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if u.path != "/api/save":
            return self.send_json({"error": "bulunamadı"}, 404)
        n = int(self.headers.get("Content-Length", "0"))
        if n <= 0 or n > MAX_SAVE:
            return self.send_json({"error": "geçersiz boyut"}, 400)
        try:
            obj = json.loads(self.rfile.read(n).decode("utf-8"))
            if not isinstance(obj, dict):
                raise ValueError("nesne değil")
        except Exception:
            return self.send_json({"error": "geçersiz JSON"}, 400)
        tmp = SAVE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False)
        os.replace(tmp, SAVE_FILE)
        return self.send_json({"ok": True})


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True   # yeniden başlatınca "Address already in use" vermesin


def main():
    handler = functools.partial(Handler, directory=WEB)
    with Server(("", PORT), handler) as httpd:
        print("\n" + "=" * 50)
        print("🏛️  BELEDİYE BAŞKANI - YEREL SUNUCU")
        print("=" * 50)
        print("📱 Bu cihazdan:   http://127.0.0.1:%d" % PORT)
        print("🌐 Ağdaki diğer:  http://%s:%d" % (get_ip(), PORT))
        print("=" * 50)
        print("Durdurmak için: Ctrl + C\n")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nSunucu kapatıldı. Görüşürüz! 👋")


if __name__ == "__main__":
    main()
