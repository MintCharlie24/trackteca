// Piezas de interfaz compartidas.
import { TIPOS, ESTADOS } from './modelo.js';
import { urlDe, urlYa } from './estado.js';

// ---------- Plantillas: todo lo interpolado se escapa salvo lo que ya sea una plantilla ----------
class Crudo { constructor(s) { this.s = s; } toString() { return this.s; } }
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pinta = (v) => (v == null || v === false || v === true ? '' : v instanceof Crudo ? v.s : Array.isArray(v) ? v.map(pinta).join('') : esc(v));
export const html = (t, ...v) => new Crudo(t.reduce((a, s, i) => a + s + (i < v.length ? (typeof v[i] === 'boolean' && /aria-\w+="$/.test(s) ? String(v[i]) : pinta(v[i])) : ''), ''));
export const poner = (el, t) => { el.innerHTML = pinta(t); hidratar(el); return el; };
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Un solo oyente por contenedor: ejecuta la acción del data-<nombre> más cercano.
export function acciones(raiz, evento, mapa, atributo = 'do') {
  raiz.addEventListener(evento, (e) => {
    const el = e.target.closest(`[data-${atributo}]`);
    if (el && raiz.contains(el) && mapa[el.dataset[atributo]]) mapa[el.dataset[atributo]](el, e);
  });
}

// ---------- Iconos ----------
const I = {
  mas: 'M12 5v14M5 12h14', buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM16 16l5 5', biblioteca: 'M4 4h4v16H4zM10 4h4v16h-4zM16.5 4.8l3.9-.9L23 19l-3.9.9z', calendario: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', stats: 'M4 20V11M10 20V4M16 20v-6M22 20H2', deseos: 'M6 3h12v18l-6-4.5L6 21z', tier: 'M3 5h4v4H3zM10 7h11M3 11h4v4H3zM10 13h8M3 17h4v4H3zM10 19h5', ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  cerrar: 'M6 6l12 12M18 6L6 18', filtro: 'M3 5h18l-7 8.5V20l-4-2v-4.5z', izq: 'M15 5l-7 7 7 7', der: 'M9 5l7 7-7 7', rejilla: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', lista: 'M4 6h16M4 12h16M4 18h16', papelera: 'M5 7h14M10 4h4M7 7l1 13h8l1-13', imagen: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01', repetir: 'M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5', ok: 'M4 12.5l5.5 5.5L20 7', nube: 'M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18Z', arriba: 'M12 19V5M6 11l6-6 6 6', abajo: 'M12 5v14M6 13l6 6 6-6', bajar: 'M12 4v11M7 11l5 5 5-5M4 20h16', dado: 'M4 4h16v16H4zM8.5 8.5h.01M15.5 15.5h.01M12 12h.01M15.5 8.5h.01M8.5 15.5h.01', varita: 'M4 20L15 9M17 3v4M15 5h4M20 11v3M18.5 12.5h3M9 3v3M7.5 4.5h3', editar: 'M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3', aviso: 'M12 4l9.5 16h-19zM12 10v4.5M12 17.2h.01',
};
export const ico = (n) => html`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n] || ''}"/></svg>`;
export const marca = () => html`<svg class="marca" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 4h26v6H19l-2.2 18h-6.6L12.4 10H3z"/><path class="m2" d="M20.6 13H27l-1.8 15h-6.4z"/></svg>`;

// ---------- Portadas ----------
export function cara(x, clase = '') {
  const u = urlYa(x.portada);
  return html`<span class="cara ${clase} r-${x.rama || (TIPOS[x.tipo] || {}).rama || ''}" ${x.portada && !u ? html`data-img="${x.portada}"` : ''}>${u ? html`<img src="${u}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : html`<span class="cara-t">${x.titulo}</span>`}</span>`;
}
const mira = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => es.forEach(async (e) => {
  if (!e.isIntersecting) return;
  const el = e.target; mira.unobserve(el);
  const u = await urlDe(el.dataset.img);
  if (!u) return;
  const i = new Image(); i.alt = ''; i.decoding = 'async'; i.src = u; i.onload = () => { el.replaceChildren(i); el.removeAttribute('data-img'); };
}), { rootMargin: '500px' });
export function hidratar(r) {
  $$('[data-img]', r).forEach((e) => mira.observe(e));
  $$('.cara > img', r).forEach((i) => { i.onerror = () => { const t = document.createElement('span'); t.className = 'cara-t'; t.textContent = i.closest('[data-tit]')?.dataset.tit || ''; i.replaceWith(t); }; });
}

// ---------- Formatos ----------
export const nf = (v, d = 1) => (v == null ? '—' : v.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' }));
export const nota = (v) => (v == null ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
export const eur = (v) => (v == null ? '—' : v === 0 ? 'Gratis' : v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }));
export function dur(h) {
  if (h == null || !h) return '—';
  const m = Math.round(h * 60);
  return m < 60 ? `${m} min` : m < 1200 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${nf(h, 0)} h`;
}
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export function fecha(f, conAnio = true) { if (!f) return ''; const [a, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1].slice(0, 3)}${conAnio ? ` ${a}` : ''}`; }
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoy = () => iso(new Date());
export const cuando = (e) => (e.inicio && e.fin && e.inicio !== e.fin ? `${fecha(e.inicio, e.inicio.slice(0, 4) !== e.fin.slice(0, 4))} – ${fecha(e.fin)}` : e.inicio || e.fin ? (e.inicio && !e.fin ? `Desde ${fecha(e.inicio)}` : fecha(e.inicio || e.fin)) : e.anio ? `${e.anio}${e.anioFin ? `–${e.anioFin}` : ''}` : 'Sin fecha');
export const plural = (n, uno, varios) => `${nf(n, 0)} ${n === 1 ? uno : varios}`;
export const nombreEstado = (e) => ESTADOS[e] || e;
// Acepta coma o punto; devuelve null si está vacío o no es un número.
export function numero(v, min = -Infinity, max = Infinity) { const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null; const n = parseFloat(s); return isFinite(n) ? Math.min(max, Math.max(min, n)) : null; }

// ---------- Avisos y diálogos ----------
export function aviso(texto, { accion, hacer, mal } = {}) {
  const a = document.createElement('div'); a.className = `aviso${mal ? ' mal' : ''}`;
  poner(a, html`<span>${texto}</span>${accion ? html`<button class="b-liso">${accion}</button>` : ''}`);
  $('#avisos').append(a);
  const fuera = () => a.remove(), t = setTimeout(fuera, accion ? 8000 : mal ? 7000 : 3200);
  if (accion) $('button', a).onclick = () => { clearTimeout(t); fuera(); hacer(); };
}
export function dialogo({ titulo, cuerpo, pie, clase = '', montar, cerrar }) {
  const d = document.createElement('dialog'); d.className = `dialogo ${clase}`;
  poner(d, html`<div class="d-caja"><div class="d-cab"><h2>${titulo}</h2><button class="b-ico" data-x aria-label="Cerrar">${ico('cerrar')}</button></div><div class="d-cuerpo">${cuerpo || ''}</div>${pie ? html`<div class="d-pie">${pie}</div>` : ''}</div>`);
  document.body.append(d);
  const fin = () => d.close();
  let abajo = null;
  d.addEventListener('pointerdown', (e) => { abajo = e.target; });
  d.addEventListener('click', (e) => { if ((e.target === d && abajo === d) || e.target.closest('[data-x]')) fin(); });
  d.addEventListener('close', () => { d.remove(); cerrar && cerrar(); });
  d.showModal(); montar && montar(d, fin);
  return { d, fin };
}
export function confirmar(titulo, texto, si = 'Eliminar') {
  return new Promise((ok) => {
    let r = false;
    dialogo({ titulo, clase: 'd-min', cuerpo: html`<p>${texto}</p>`, pie: html`<button class="b" data-x>Cancelar</button><button class="b b-mal" data-si>${si}</button>`, montar: (d, fin) => { $('[data-si]', d).onclick = () => { r = true; fin(); }; }, cerrar: () => ok(r) });
  });
}
export function descargar(nombre, contenido, tipo = 'application/json') {
  const u = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  const a = document.createElement('a'); a.href = u; a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
export const opciones = (lista, sel, vacio) => html`${vacio != null ? html`<option value="">${vacio}</option>` : ''}${lista.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return html`<option value="${v}" ${String(v) === String(sel ?? '') ? html`selected` : ''}>${t}</option>`; })}`;
