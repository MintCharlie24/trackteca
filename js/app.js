// Arranque, navegación y armazón.
import { D, cargar, alCambiar, sync, vigilar, sincronizar, local, limpiarImagenes } from './estado.js';
import { RAMAS } from './modelo.js';
import { aspectoDe, aplicarAspecto } from './aspecto.js';
import { html, poner, $, ico, marca, aviso, dialogo } from './ui.js';
import * as biblioteca from './vistas/biblioteca.js';
import * as ficha from './vistas/ficha.js';
import * as calendario from './vistas/calendario.js';
import * as estadisticas from './vistas/estadisticas.js';
import * as deseos from './vistas/deseos.js';
import * as tier from './vistas/tier.js';
import * as ajustes from './vistas/ajustes.js';
import * as completar from './vistas/completar.js';
import { abrirAlta } from './vistas/alta.js';
import { mostrarEntrada } from './vistas/entrada.js';

const RUTAS = { biblioteca, ficha, calendario, estadisticas, deseos, tier, ajustes, completar };
export const SECCIONES = [['biblioteca', 'Biblioteca', 'biblioteca'], ['calendario', 'Calendario', 'calendario'], ['estadisticas', 'Estadísticas', 'stats'], ['deseos', 'Wishlist', 'deseos'], ['tier', 'Tier lists', 'tier']];
const CON_RAMA = ['biblioteca', 'calendario', 'estadisticas', 'deseos'];

let rama = localStorage.getItem('rama') || 'todo';
export const ramaActual = () => rama;
export const enRama = (x) => rama === 'todo' || x.rama === rama;

let vista = {}, seccion = '', posiciones = {};
function armazon() {
  const s = seccion === 'ficha' ? 'biblioteca' : seccion;
  const enlaces = (conIcono) => SECCIONES.map(([k, t, i]) => html`<a href="#/${k}" ${k === s ? html`aria-current="page"` : ''}>${conIcono ? ico(i) : ''}${t}</a>`);
  poner($('#barra'), html`<a class="logo" href="#/biblioteca" data-do="inicio">${marca()}Trackteca</a><nav aria-label="Secciones">${enlaces(false)}</nav>
    <div class="fin"><button class="b-ico sync" data-do="sync" data-fase="${sync.fase}" aria-label="Sincronización: ${sync.texto}" title="${sync.texto}">${ico('nube')}</button><a class="b-ico" href="#/ajustes" aria-label="Ajustes" ${seccion === 'ajustes' ? html`aria-current="page"` : ''}>${ico('ajustes')}</a><button class="b-ac" data-do="alta">${ico('mas')}<span>Añadir</span></button></div>`);
  poner($('#pestanas'), html`${enlaces(true)}`);
}
function selectorRama() {
  $('#ramas')?.remove();
  if (!CON_RAMA.includes(seccion)) return;
  const n = document.createElement('div'); n.id = 'ramas';
  poner(n, html`<div class="seg" role="group" aria-label="Rama"><button data-rama="todo" aria-pressed="${rama === 'todo'}">Todo</button>${Object.entries(RAMAS).map(([k, r]) => html`<button data-rama="${k}" aria-pressed="${rama === k}">${r.nombre}</button>`)}</div>`);
  n.onclick = (e) => { const b = e.target.closest('[data-rama]'); if (b) { rama = b.dataset.rama; localStorage.setItem('rama', rama); navegar(true); } };
  $('#vista').before(n);
}
export function navegar(mismo) {
  const [, s = 'biblioteca', ...args] = location.hash.split('/');
  posiciones[seccion] = scrollY;
  const nueva = RUTAS[s] ? s : 'biblioteca', vuelve = seccion === 'ficha' && nueva !== 'ficha';
  if (vista.salir) vista.salir();
  seccion = nueva; document.title = 'Trackteca'; document.body.dataset.s = nueva;
  armazon(); selectorRama();
  const viejo = $('#vista'), el = viejo.cloneNode(false); viejo.replaceWith(el); // descarta los oyentes de la vista anterior
  vista = RUTAS[nueva].montar(el, args.map(decodeURIComponent)) || {};
  scrollTo(0, mismo === true || !vuelve ? 0 : posiciones[nueva] || 0);
}
export function abrirSync() {
  if (sync.fase === 'sin') { location.hash = '#/ajustes'; return; }
  dialogo({ titulo: 'Sincronización', clase: 'd-min', cuerpo: html`<p>${sync.error || `${sync.texto}.`}</p>${local.ultima ? html`<p class="sec">Última vez: ${new Date(local.ultima).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}</p>` : ''}`, pie: html`<a class="b" href="#/ajustes" data-x>Ajustes</a><button class="b-ac" data-ya>Sincronizar ahora</button>`, montar: (d, fin) => { $('[data-ya]', d).onclick = () => { fin(); sincronizar(); }; } });
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('#barra [data-do]'); if (!b) return;
  if (b.dataset.do === 'alta') abrirAlta({ rama: rama === 'todo' ? null : rama, deseo: seccion === 'deseos' });
  if (b.dataset.do === 'sync') abrirSync();
  if (b.dataset.do === 'inicio') { e.preventDefault(); mostrarEntrada(); }
});
addEventListener('keydown', (e) => {
  if (e.target.closest('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey || !$('#entrada').hidden) return;
  if (e.key === 'n') { e.preventDefault(); abrirAlta({ rama: rama === 'todo' ? null : rama, deseo: seccion === 'deseos' }); }
  if (e.key === '/') { const q = $('#vista [data-q]'); if (q) { e.preventDefault(); q.focus(); } }
});
// Pista flotante de los gráficos
{
  let p = null;
  const mover = (e) => {
    const t = e.target.closest && e.target.closest('[data-pista]');
    if (!t) { if (p) { p.remove(); p = null; } return; }
    if (!p) { p = document.createElement('div'); p.className = 'pista'; document.body.append(p); }
    p.textContent = t.dataset.pista; const r = p.getBoundingClientRect();
    p.style.left = `${Math.max(6, Math.min(innerWidth - r.width - 6, e.clientX + 12))}px`; p.style.top = `${e.clientY - r.height - 12 < 6 ? e.clientY + 18 : e.clientY - r.height - 12}px`;
  };
  document.addEventListener('pointermove', mover); document.addEventListener('pointerdown', mover); addEventListener('scroll', () => { if (p) { p.remove(); p = null; } }, { passive: true });
}

await cargar();
aplicarAspecto(aspectoDe(D.config));
alCambiar((m) => {
  if (m === 'config' || m === 'remoto' || m === 'todo') aplicarAspecto(aspectoDe(D.config));
  const s = $('.sync'); if (s) { s.dataset.fase = sync.fase; s.title = sync.texto; s.setAttribute('aria-label', `Sincronización: ${sync.texto}`); }
  if (m === 'sin-espacio') aviso('El navegador no ha podido guardar en este dispositivo. Exporta una copia desde Ajustes.', { mal: true });
  if (vista.refrescar) vista.refrescar(m);
});
addEventListener('hashchange', () => navegar());
if (!location.hash) history.replaceState(null, '', `#/${aspectoDe(D.config).inicio}`);
navegar();
if (D.items.length && aspectoDe(D.config).muro && !/ficha/.test(location.hash)) mostrarEntrada();
vigilar();
setTimeout(() => limpiarImagenes().catch(() => {}), 30000);
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
