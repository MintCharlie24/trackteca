// Aplica el último aspecto antes de pintar, para que la app no parpadee con otros colores al abrirse.
try {
  const a = JSON.parse(localStorage.getItem('aspecto') || 'null');
  if (a) { document.documentElement.style.cssText = a.css; document.documentElement.dataset.pie = a.pie; document.documentElement.dataset.letra = a.letra; }
} catch { /* se queda el tema de siempre */ }
