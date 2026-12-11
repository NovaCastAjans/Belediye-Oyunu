"use strict";
// map3d.js — MapLibre GL (3D, eğimli harita + 3D binalar). Sadece 3D'ye geçince internetten yüklenir.
// Açılamazsa (WebGL yok, ağ yok) map.js otomatik olarak 2D'ye döner.

const MAPLIBRE_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
const MAPLIBRE_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
const STIL_3D = "https://tiles.openfreemap.org/styles/liberty";
let maplibreSoz = null;

function maplibreYukle() {
  if (typeof maplibregl !== "undefined") return Promise.resolve();
  if (maplibreSoz) return maplibreSoz;
  maplibreSoz = new Promise((res, rej) => {
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = MAPLIBRE_CSS;
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = MAPLIBRE_JS;
    js.onload = () => res();
    js.onerror = () => { maplibreSoz = null; rej(new Error("MapLibre indirilemedi")); };
    document.head.appendChild(js);
  });
  return maplibreSoz;
}

function Motor3D() {
  let map = null, mk = {}, olayFn = null, sayac = 0;

  function bina3dEkle() {
    const st = map.getStyle();
    if ((st.layers || []).some(l => l.type === "fill-extrusion")) return;     // stilde zaten 3D bina var
    let src = null;
    for (const k in st.sources) if (st.sources[k].type === "vector") { src = k; break; }
    if (!src) return;
    map.addLayer({
      id: "bina3d", type: "fill-extrusion", source: src, "source-layer": "building", minzoom: 14,
      paint: {
        "fill-extrusion-color": "#cfc8bb",
        "fill-extrusion-height": ["coalesce", ["get", "render_height"], 9],
        "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
        "fill-extrusion-opacity": 0.88,
      },
    });
  }

  return {
    ad: "3d",
    async kur(lat, lng, z) {
      await maplibreYukle();
      await new Promise((res, rej) => {
        let bitti = false;
        const t = setTimeout(() => { if (!bitti) { bitti = true; rej(new Error("zaman aşımı")); } }, 14000);
        try {
          map = new maplibregl.Map({
            container: "harita", style: STIL_3D, center: [lng, lat], zoom: z - 1,    // MapLibre zoom'u Leaflet'ten 1 küçüktür
            pitch: 58, bearing: -17, maxPitch: 80, attributionControl: { compact: true },
          });
        } catch (e) { bitti = true; clearTimeout(t); return rej(e); }
        map.on("load", () => { if (bitti) return; bitti = true; clearTimeout(t); try { bina3dEkle(); } catch (e) {} res(); });
        map.on("error", e => {                                    // stil/WebGL hatası; tek tek karo hatalarını yok say
          if (!bitti && e && !e.tile && !e.sourceId) { bitti = true; clearTimeout(t); rej(e.error || new Error("stil yüklenemedi")); }
        });
        map.on("moveend", () => olayFn && olayFn());
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-left");
    },
    yoket() { try { if (map) map.remove(); } catch (e) {} map = null; mk = {}; },
    olay(fn) { olayFn = fn; },
    tikla(fn) { map.on("click", e => fn(e.lngLat.lat, e.lngLat.lng)); },
    markerEkle(p) {
      if (!map || mk[p.id]) return;
      const el = document.createElement("div");
      el.innerHTML = markerHtml(p);
      el.addEventListener("click", ev => { ev.stopPropagation(); mulkAc(p.id); });
      mk[p.id] = { el, m: new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map) };
    },
    markerGuncelle(p) { if (mk[p.id]) mk[p.id].el.innerHTML = markerHtml(p); },
    zoom() { return map ? map.getZoom() + 1 : 0; },
    // Eğimli haritada görünür alan çok uzağa uzanır; sadece merkez çevresindeki karelere bakıyoruz
    sinir() {
      const c = map.getCenter(), span = 560 / Math.pow(2, map.getZoom());
      return { s: c.lat - span * 0.4, n: c.lat + span * 0.4, w: c.lng - span * 0.5, e: c.lng + span * 0.5 };
    },
    git(lat, lng, z) { if (map) map.easeTo({ center: [lng, lat], zoom: (z || map.getZoom() + 1) - 1, duration: 700 }); },
    merkez() { const c = map.getCenter(); return { lat: c.lat, lng: c.lng, z: map.getZoom() + 1 }; },
    daire(lat, lng, r) {
      if (!map) return;
      try {
        const id = "afet" + (++sayac), cl = Math.cos(lat * Math.PI / 180), ring = [];
        for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * Math.PI; ring.push([lng + Math.cos(a) * r / (111320 * cl), lat + Math.sin(a) * r / 110540]); }
        map.addSource(id, { type: "geojson", data: { type: "Feature", geometry: { type: "Polygon", coordinates: [ring] } } });
        map.addLayer({ id, type: "fill", source: id, paint: { "fill-color": "#ff3333", "fill-opacity": 0.28 } });
        setTimeout(() => { try { map.removeLayer(id); map.removeSource(id); } catch (e) {} }, 9000);
      } catch (e) {}
    },
    boyutla() { if (map) map.resize(); },
    kapsayici() { return map ? map.getContainer() : null; },
  };
}
