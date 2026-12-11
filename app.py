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
import base64
import functools
import http.server
import json
import os
import re
import socket
import socketserver
import threading
import time
import urllib.error
import zlib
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

# ---- Kayıt depolama ----
# UPSTASH_REDIS_REST_URL ve UPSTASH_REDIS_REST_TOKEN tanımlıysa kayıtlar bulutta (kalıcı) tutulur.
# Tanımlı değilse saves/ klasörüne yazılır (Termux'ta kalıcı, Render ücretsiz planda geçici).
CLOUD_URL = os.environ.get("UPSTASH_REDIS_REST_URL", "").rstrip("/")
CLOUD_TOKEN = os.environ.get("UPSTASH_REDIS_REST_TOKEN", "")
CLOUD = bool(CLOUD_URL and CLOUD_TOKEN)
PUBLIC = bool(os.environ.get("RENDER") or CLOUD)      # herkese açık sunucuda ortak kayıt dosyası kullanılmaz
KOD_RE = re.compile(r"^[A-Za-z0-9_-]{8,40}$")


def bulut_komut(cmd):
    req = urllib.request.Request(
        CLOUD_URL, data=json.dumps(cmd).encode("utf-8"),
        headers={"Authorization": "Bearer " + CLOUD_TOKEN, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=12) as r:
        j = json.loads(r.read().decode("utf-8"))
    if "error" in j:
        raise RuntimeError(j["error"])
    return j.get("result")


def kayit_yaz(kod, obj):
    if CLOUD:
        z = base64.b64encode(zlib.compress(json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"), 9)).decode("ascii")
        bulut_komut(["SET", "belediye:" + kod, z])
        return
    dosya = os.path.join(SAVES, kod + ".json") if kod else SAVE_FILE
    tmp = dosya + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)
    os.replace(tmp, dosya)


def kayit_oku(kod):
    if CLOUD:
        z = bulut_komut(["GET", "belediye:" + kod])
        if not z:
            return None
        return json.loads(zlib.decompress(base64.b64decode(z)).decode("utf-8"))
    dosya = os.path.join(SAVES, kod + ".json") if kod else SAVE_FILE
    if not os.path.exists(dosya):
        return None
    with open(dosya, "r", encoding="utf-8") as f:
        return json.load(f)


def kod_al(query):
    k = urllib.parse.parse_qs(query).get("kod", [""])[0]
    if not k:
        return "" if not PUBLIC else None      # herkese açık sunucuda kodsuz kayıt yok
    return k if KOD_RE.match(k) else None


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
            kod = kod_al(u.query)
            if kod is None:
                return self.send_json({"save": None, "bulut": CLOUD})
            try:
                return self.send_json({"save": kayit_oku(kod), "bulut": CLOUD})
            except Exception as ex:
                return self.send_json({"error": "Kayıt okunamadı: %s" % ex}, 502)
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
        kod = kod_al(u.query)
        if kod is None:
            return self.send_json({"error": "geçerli bir oyuncu kodu gerekli"}, 400)
        try:
            kayit_yaz(kod, obj)
        except Exception as ex:
            return self.send_json({"error": "Kayıt yazılamadı: %s" % ex}, 502)
        return self.send_json({"ok": True, "bulut": CLOUD})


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
