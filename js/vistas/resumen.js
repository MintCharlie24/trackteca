// Resumen del año: póster de 1080 × 1920 dibujado en un lienzo, para guardar o compartir.
import { D, urlDe } from '../estado.js';
import { RAMAS, TIPOS, aniosDe, notaDe } from '../modelo.js';
import { resumenAnual } from '../calculos.js';
import { html, $, dialogo, descargar, opciones, nf, nota, dur, MESES, poner, aviso, plural } from '../ui.js';

// Las imágenes remotas sin permiso de lectura bloquearían la exportación: esas se dibujan como texto.
export async function imagenLienzo(p) {
  const u = await urlDe(p); if (!u) return null;
  return new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
}
export function dibujarCara(x, img, it, X, Y, w, h) {
  x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
  if (img) { const e = Math.max(w / img.width, h / img.height); x.drawImage(img, X + (w - img.width * e) / 2, Y + (h - img.height * e) / 2, img.width * e, img.height * e); } else {
    x.fillStyle = '#202c39'; x.fillRect(X, Y, w, h); x.fillStyle = { juegos: '#3f8fd0', pantalla: '#d0713a', lectura: '#3f9d6b' }[it.rama]; x.fillRect(X, Y, w, h * 0.025); x.fillStyle = '#e6ebf0'; const t = Math.round(w * 0.14); x.font = `600 ${t}px "Barlow Condensed"`;
    let l = '', y = Y + h * 0.17; for (const p of it.titulo.split(' ')) { if (l && x.measureText(`${l} ${p}`).width > w * 0.84) { x.fillText(l, X + w * 0.08, y); y += t * 1.1; l = p; } else l = l ? `${l} ${p}` : p; } x.fillText(l, X + w * 0.08, y);
  }
  x.restore();
}
const corta = (x, t, w) => { if (x.measureText(t).width <= w) return t; while (t.length > 1 && x.measureText(`${t}…`).width > w) t = t.slice(0, -1); return `${t.trim()}…`; };

async function dibujar(c, a) {
  const r = resumenAnual(D.items, a, D.config, new Date().toISOString().slice(0, 10)), x = c.getContext('2d'), W = 1080, M = 76; c.width = W; c.height = 1920;
  await Promise.all(['700 100px', '600 40px', '500 30px'].map((f) => document.fonts.load(`${f} "Barlow Condensed"`).catch(() => {})));
  const f = (t, p, c2 = '#e6ebf0') => { x.font = `${p} ${t}px "Barlow Condensed", sans-serif`; x.fillStyle = c2; }, G = '#a3b3c2';
  x.fillStyle = '#0e141b'; x.fillRect(0, 0, W, 1920);
  const top = r.mejores.length ? r.mejores : r.activos.slice(0, 5), im = await Promise.all(top.map((i) => imagenLienzo(i.portada)));
  f(250, 700); x.fillText(String(a), M - 8, 250); f(40, 600, '#c3d94e'); x.fillText('Mi año en Trackteca', M, 316);
  const y0 = 370, w1 = 420;
  if (top[0]) dibujarCara(x, im[0], top[0], M, y0, w1, 630);
  top.slice(1, 5).forEach((i, k) => dibujarCara(x, im[k + 1], i, M + w1 + 16 + (k % 2) * 246, y0 + Math.floor(k / 2) * 323, 230, 307));
  if (top[0]) { f(38, 600); x.fillText(corta(x, r.mejores.length ? `${top[0].titulo}, lo mejor del año con un ${nota(notaDe(top[0], D.config.criterios))}` : top[0].titulo, W - 2 * M), M, 1056); }
  const cif = [[nf(r.activos.length, 0), 'títulos'], [`${nf(r.horas, 0)} h`, 'de tu tiempo'], [nf(r.hechos.length, 0), 'terminados'], [r.media ? nota(r.media) : '—', 'nota media']];
  cif.forEach(([v, t], k) => { const X = M + k * 238; f(76, 700); x.fillText(v, X, 1170); f(32, 500, G); x.fillText(t, X, 1212); });
  f(38, 600); x.fillText('Donde más horas has pasado', M, 1306);
  const mx = r.dedicados[0] ? r.dedicados[0][1] : 1;
  r.dedicados.forEach(([i, h], k) => { const Y = 1340 + k * 56; x.fillStyle = { juegos: '#3f8fd0', pantalla: '#d0713a', lectura: '#3f9d6b' }[i.rama]; x.fillRect(M, Y + 8, Math.max(4, 330 * (h / mx)), 24); f(32, 500); x.fillText(corta(x, i.titulo, 400), M + 350, Y + 31); f(32, 600); x.textAlign = 'right'; x.fillText(dur(h), W - M, Y + 31); x.textAlign = 'left'; });
  f(38, 600); x.fillText('Mes a mes', M, 1680);
  const mm = Math.max(...r.mes, 1), pw = (W - 2 * M) / 12, mejor = r.mes.indexOf(Math.max(...r.mes));
  r.mes.forEach((h, k) => { const al = 94 * (h / mm); x.fillStyle = k === mejor && h ? '#c3d94e' : '#3c4e61'; x.fillRect(M + k * pw, 1806 - al, pw - 8, Math.max(2, al)); f(26, 500, G); x.textAlign = 'center'; x.fillText(MESES[k][0].toUpperCase(), M + k * pw + pw / 2 - 4, 1838); x.textAlign = 'left'; });
  f(30, 500, G); x.fillText([r.genero && `Género del año: ${r.genero}`, r.racha > 1 && `racha de ${r.racha} días`].filter(Boolean).join('  ·  '), M, 1890);
  return r;
}
export function abrirResumen(a) {
  const anios = [...new Set(D.items.flatMap(aniosDe))].sort((p, q) => q - p); if (!anios.length) { aviso('Hace falta algún título con fecha.'); return; }
  let y = a || anios[0];
  dialogo({
    titulo: 'Resumen del año', clase: 'd-ancho', cuerpo: html`<div class="anual"><canvas width="1080" height="1920" aria-label="Póster del año"></canvas><div class="lado"><label class="campo"><span>Año</span><select>${opciones(anios, y)}</select></label><div data-txt class="lado"></div><button class="b-ac" data-bajar style="justify-self:start">Descargar imagen</button></div></div>`,
    montar: (d) => {
      const c = $('canvas', d), ir = async () => { const r = await dibujar(c, y); poner($('[data-txt]', d), html`${r.porRama.filter((x) => x[1]).map(([k, n, h]) => html`<p><b>${RAMAS[k].nombre}</b><br><span class="sec">${plural(n, 'título', 'títulos')}, ${dur(h)}</span></p>`)}${r.mejores.length ? html`<div><h3 style="margin-bottom:8px">Lo mejor de ${y}</h3>${r.mejores.map((i) => html`<a class="lin" data-x href="#/ficha/${i.id}"><span><b>${i.titulo}</b><small class="sec">${TIPOS[i.tipo].nombre}</small></span><strong>${nota(notaDe(i, D.config.criterios))}</strong></a>`)}</div>` : ''}`); };
      $('select', d).onchange = (e) => { y = +e.target.value; ir(); };
      $('[data-bajar]', d).onclick = () => c.toBlob((b) => descargar(`trackteca-${y}.png`, b), 'image/png'); ir();
    },
  });
}
