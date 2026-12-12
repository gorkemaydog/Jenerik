// Mobilde klavye açılınca süre şeridi, soru ve cevap kutusu birlikte görünsün.
// Tarayıcı kendi başına yalnızca cevap kutusunu gösterecek kadar kaydırır; soru ekranın üstünden çıkar.
// Burada sayfayı, süre şeridi en üstte olacak şekilde hizalıyoruz (sığmazsa cevap kutusu en altta kalır).

const mobile = window.matchMedia('(max-width: 860px)');

export function setupMobileView(topEl, inputEl) {
  if (!topEl || !inputEl) return () => {};

  const align = () => {
    if (!mobile.matches || document.activeElement !== inputEl) return;
    const vv = window.visualViewport;
    const visible = vv ? vv.height : window.innerHeight;
    // Şerit yapışkan olduğu için konumunu, içinde durduğu panelden ölçüyoruz.
    const top = (topEl.parentElement || topEl).getBoundingClientRect().top + window.scrollY;
    const bottom = inputEl.getBoundingClientRect().bottom + window.scrollY;
    const target = bottom - top <= visible - 8 ? top : bottom - visible + 8;
    window.scrollTo({ top: Math.max(0, target), behavior: 'instant' });
  };
  // Klavye animasyonu bitince bir kez daha hizala.
  const alignSoon = () => { align(); setTimeout(align, 120); setTimeout(align, 350); };

  inputEl.addEventListener('focus', alignSoon);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', alignSoon);
  window.addEventListener('orientationchange', alignSoon);
  return alignSoon;
}
