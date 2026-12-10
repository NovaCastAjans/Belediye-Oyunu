// hata.js — bir JS hatası olursa ekranın üstünde kırmızı satırda gösterir (hangi dosya, hangi satır)
window.onerror = function (m, s, l) {
  var h = document.getElementById("hata");
  if (!h) return;
  var f = (s || "").split("/").pop();
  h.style.display = "block";
  h.textContent = "⚠️ Hata: " + m + " (" + f + ":" + l + ")";
};
