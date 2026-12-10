"use strict";
// util.js — küçük yardımcı fonksiyonlar (başka dosyalara bağlı değil)

const $ = id => document.getElementById(id);
const bekle = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const tl = n => Math.round(n).toLocaleString("tr-TR") + " TL";
function fmt(n) {
  n = Math.round(n);
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + "Mr";
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + "M";
  if (a >= 1e4) return Math.round(n / 1e3) + "K";
  return n.toLocaleString("tr-TR");
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function hash(id, k) {
  let x = Math.imul((Number(id) % 2147483647) ^ (k * 7919), 2654435761) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  return (x >>> 0) / 4294967296;
}
