// Jenerik: başka bir sitenin, bu sayfayı kendi içinde (iframe) gösterip
// kendi sitesiymiş gibi sunmasını engeller. Aynı sitenin kendi çerçeveleri serbesttir.
(function () {
  if (window.top === window.self) return;
  var sameOrigin = false;
  try { sameOrigin = window.top.location.origin === window.location.origin; } catch (e) { sameOrigin = false; }
  if (sameOrigin) return;
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch (e) { /* sayfa gizli kalır */ }
})();
