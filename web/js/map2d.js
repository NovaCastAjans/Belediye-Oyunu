"use strict";
// map2d.js — Leaflet (2D) harita motoru. map.js ile aynı arayüzü (kur, markerEkle, ...) sunar.

function Motor2D() {
  let map = null, grup = null, mk = {}, olayFn = null;
  const ikon = p => L.divIcon({ className: "", html: markerHtml(p), iconSize: [26, 26], iconAnchor: [13, 13] });
  return {
    ad: "2d",
    async kur(lat, lng, z) {
      if (typeof L === "undefined") throw new Error("Leaflet yüklenemedi (internet gerekli)");
      map = L.map("harita", { zoomControl: true }).setView([lat, lng], z);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      grup = L.layerGroup().addTo(map);
      map.on("moveend", () => olayFn && olayFn());
    },
    yoket() { try { if (map) map.remove(); } catch (e) {} map = null; mk = {}; },
    olay(fn) { olayFn = fn; },
    tikla(fn) { map.on("click", e => fn(e.latlng.lat, e.latlng.lng)); },
    markerEkle(p) {
      if (!map || mk[p.id]) return;
      const m = L.marker([p.lat, p.lng], { icon: ikon(p) }).addTo(grup);
      m.on("click", () => mulkAc(p.id));
      mk[p.id] = m;
    },
    markerGuncelle(p) { if (mk[p.id]) mk[p.id].setIcon(ikon(p)); },
    zoom() { return map ? map.getZoom() : 0; },
    sinir() { const b = map.getBounds(); return { s: b.getSouth(), n: b.getNorth(), w: b.getWest(), e: b.getEast() }; },
    git(lat, lng, z) { if (map) map.setView([lat, lng], z || map.getZoom()); },
    merkez() { const c = map.getCenter(); return { lat: c.lat, lng: c.lng, z: map.getZoom() }; },
    daire(lat, lng, r) {
      if (!map) return;
      const c = L.circle([lat, lng], { radius: r, color: "#f33", weight: 2, fillColor: "#f33", fillOpacity: 0.2 }).addTo(map);
      setTimeout(() => { try { map.removeLayer(c); } catch (e) {} }, 9000);
    },
    boyutla() { if (map) map.invalidateSize(); },
    kapsayici() { return map ? map.getContainer() : null; },
  };
}
