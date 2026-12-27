import { D } from '../estado.js';
import { TIPOS, ESTADOS, RAMAS, norm, notaDe, horasDe, ultimaFecha, primeraFecha } from '../modelo.js';
import { html, poner, $, $$, ico, cara, nota, dur, fecha, plural, dialogo, opciones, acciones } from '../ui.js';
import { ramaActual, enRama } from '../app.js';
import { abrirAlta } from './alta.js';

const VACIO = () => ({ q: '', estado: [], tipo: [], anio: [], genero: [], sitio: [], saga: [], mas: [] });
let F = VACIO();
const P = { orden: 'fecha', vista: 'portadas', ...JSON.parse(localStorage.getItem('bib') || '{}') };
const MAS = { sinnota: ['Sin nota', (i) => i.nota == null && !i.usarMedia], sinportada: ['Sin portada', (i) => !i.portada], revisar: ['Por revisar', (i) => i.revisar.length > 0], repe: ['Repetidas', (i) => i.pases.length > 1], repetiria: ['Lo repetiría', (i) => i.repetiria] };
const GRUPOS = [
  ['estado', 'Estado', (i) => [i.estado], (v) => ESTADOS[v]], ['tipo', 'Tipo', (i) => [i.tipo], (v) => TIPOS[v].nombre], ['anio', 'Año de inicio', (i) => [primeraFecha(i).slice(0, 4) || '0'], (v) => (v === '0' ? 'Sin fecha' : v)],
  ['genero', 'Género', (i) => i.generos, (v) => v], ['sitio', 'Plataforma o sitio', (i) => [i.plataforma || i.donde].filter(Boolean), (v) => v], ['saga', 'Saga', (i) => (i.saga ? [i.saga] : []), (v) => v], ['mas', 'Más', (i) => Object.keys(MAS).filter((k) => MAS[k][1](i)), (v) => MAS[v][0]],
];
const ORDEN = {
  fecha: ['Inicio más reciente', (a, b) => primeraFecha(b).localeCompare(primeraFecha(a)) || b.creado.localeCompare(a.creado)], antigua: ['Inicio más antiguo', (a, b) => (primeraFecha(a) || '9').localeCompare(primeraFecha(b) || '9')],
  ultima: ['Última vez', (a, b) => ultimaFecha(b).localeCompare(ultimaFecha(a)) || b.creado.localeCompare(a.creado)],
  nota: ['Mejor nota', (a, b) => (notaDe(b, D.config.criterios) ?? -1) - (notaDe(a, D.config.criterios) ?? -1)], horas: ['Más horas', (a, b) => horasDe(b) - horasDe(a)], titulo: ['Título', (a, b) => a.titulo.localeCompare(b.titulo, 'es', { sensitivity: 'base', numeric: true })],
  obra: ['Año de la obra', (a, b) => (b.anioObra || 0) - (a.anioObra || 0)], creado: ['Añadidas hace menos', (a, b) => b.creado.localeCompare(a.creado)],
};
export function filtrarPor(clave, valor) { F = VACIO(); F[clave] = [valor]; location.hash = '#/biblioteca'; }

const cumple = (i, menos) => {
  if (F.q) { const t = norm([i.titulo, i.tituloAlt, i.saga, ...i.creadores, ...i.generos].join(' ')); if (!norm(F.q).split(' ').every((p) => t.includes(p))) return false; }
  return GRUPOS.every(([k, , de]) => k === menos || !F[k].length || de(i).some((v) => F[k].includes(v)));
};

export function tarjeta(i) {
  const n = notaDe(i, D.config.criterios), f = primeraFecha(i);
  const c = { encurso: 'En curso', pausa: 'En pausa', abandonado: 'Abandonado', platinado: 'Platino' }[i.estado];
  return html`<a class="tarj" href="#/ficha/${i.id}" title="${i.titulo}"><span style="position:relative;display:block">${cara(i)}${c ? html`<span class="cinta ${i.estado === 'encurso' ? 'ec' : ''}">${c}</span>` : ''}</span><b>${i.titulo}</b><span class="pie"><span>${[TIPOS[i.tipo].nombre, f && f.slice(0, 4)].filter(Boolean).join(' · ')}</span>${n != null ? html`<strong>${nota(n)}</strong>` : ''}</span></a>`;
}

export function montar(el) {
  const base = () => D.items.filter(enRama);
  const panel = () => {
    const todos = base();
    return html`<div class="busca">${ico('buscar')}<input type="search" data-q placeholder="Buscar en tu biblioteca" value="${F.q}" aria-label="Buscar en tu biblioteca"></div>
    ${GRUPOS.map(([k, t, de, nombre], n) => {
      const c = new Map(); todos.filter((i) => cumple(i, k)).forEach((i) => de(i).forEach((v) => c.set(v, (c.get(v) || 0) + 1)));
      F[k].forEach((v) => c.has(v) || c.set(v, 0));
      if (!c.size) return '';
      const l = [...c].sort(k === 'anio' ? (a, b) => b[0] - a[0] : k === 'estado' ? (a, b) => Object.keys(ESTADOS).indexOf(a[0]) - Object.keys(ESTADOS).indexOf(b[0]) : (a, b) => b[1] - a[1]);
      return html`<details class="grupo" data-gr="${k}" ${n < 3 || F[k].length ? html`open` : ''}><summary>${t}</summary>${l.slice(0, 60).map(([v, x]) => html`<button class="op" data-do="filtro" data-k="${k}" data-v="${v}" aria-pressed="${F[k].includes(v)}"><span>${nombre(v)}</span><span>${x}</span></button>`)}</details>`;
    })}`;
  };
  const lista = () => {
    const l = base().filter((i) => cumple(i)).sort(ORDEN[P.orden][1]);
    const activos = GRUPOS.flatMap(([k, , , nombre]) => F[k].map((v) => [k, v, nombre(v)]));
    if (!D.items.length) return html`<div class="vacio"><h2>Tu biblioteca está vacía</h2><p>Escribe el título de lo último que hayas visto, jugado o leído y Trackteca trae la portada y los datos. Si vienes de MediaLog, puedes importar todo tu historial.</p><div class="fila"><button class="b-ac" data-do="alta">Añadir la primera</button><a class="b" href="#/ajustes">Importar de MediaLog</a></div></div>`;
    const horas = l.reduce((s, i) => s + horasDe(i), 0);
    let cuerpo;
    if (!l.length) cuerpo = html`<div class="vacio"><h2>Nada con estos filtros</h2><button class="b" data-do="limpiar">Quitar filtros</button></div>`;
    else if (P.vista === 'lista') {
      const th = (k, t, c = '') => html`<th class="${c}"><button data-do="orden" data-v="${k}">${t}${P.orden === k ? ' ↓' : ''}</button></th>`;
      cuerpo = html`<table class="tabla"><thead><tr>${th('titulo', 'Título')}<th class="o">Tipo</th><th class="o">Estado</th>${P.orden === 'ultima' ? th('ultima', 'Última vez', 'o') : th('fecha', 'Inicio', 'o')}${th('horas', 'Horas', 'd')}${th('nota', 'Nota', 'd')}</tr></thead><tbody>${l.map((i) => { const f = (P.orden === 'ultima' ? ultimaFecha : primeraFecha)(i); return html`<tr data-do="ir" data-id="${i.id}"><td><a class="t" href="#/ficha/${i.id}">${cara(i, 'mini')}<span>${i.titulo}</span></a></td><td class="o sec">${TIPOS[i.tipo].nombre}</td><td class="o sec">${ESTADOS[i.estado]}</td><td class="o sec num">${f.endsWith('-00') ? f.slice(0, 4) : fecha(f)}</td><td class="d sec">${dur(horasDe(i))}</td><td class="d">${nota(notaDe(i, D.config.criterios))}</td></tr>`; })}</tbody></table>`;
    } else if (['fecha', 'antigua', 'ultima'].includes(P.orden)) {
      const g = new Map(), de = P.orden === 'ultima' ? ultimaFecha : primeraFecha; l.forEach((i) => { const a = de(i).slice(0, 4) || 'Sin fecha'; g.has(a) || g.set(a, []); g.get(a).push(i); });
      cuerpo = [...g].map(([a, x]) => html`<div class="sep"><h2>${a}</h2><span>${plural(x.length, 'título', 'títulos')}</span></div><div class="grid">${x.map(tarjeta)}</div>`);
    } else cuerpo = html`<div class="grid">${l.map(tarjeta)}</div>`;
    return html`<div class="cab"><div><h1>${ramaActual() === 'todo' ? 'Biblioteca' : RAMAS[ramaActual()].nombre}</h1><p class="sec">${plural(l.length, 'título', 'títulos')} · ${dur(horas)}</p></div><div class="fin"><button class="b solo-movil" data-do="panel">${ico('filtro')}Filtrar</button><select data-orden aria-label="Ordenar" style="width:auto">${opciones(Object.entries(ORDEN).map(([k, v]) => [k, v[0]]), P.orden)}</select><div class="seg" role="group" aria-label="Vista"><button data-do="vista" data-v="portadas" aria-pressed="${P.vista === 'portadas'}" aria-label="Portadas">${ico('rejilla')}</button><button data-do="vista" data-v="lista" aria-pressed="${P.vista === 'lista'}" aria-label="Lista">${ico('lista')}</button></div></div></div>
      ${activos.length || F.q ? html`<div class="activos">${activos.map(([k, v, t]) => html`<button data-do="filtro" data-k="${k}" data-v="${v}">${t}${ico('cerrar')}</button>`)}<button data-do="limpiar">Quitar todos</button></div>` : ''}${cuerpo}`;
  };
  poner(el, html`<div class="bib"><aside class="filtros" aria-label="Filtros"></aside><div class="bib-c"></div></div>`);
  const fil = $('.filtros', el), cont = $('.bib-c', el);
  let hoja = null;
  const pintar = (conPanel = true) => {
    localStorage.setItem('bib', JSON.stringify(P));
    poner(cont, lista());
    for (const p of [fil, hoja].filter(Boolean)) {
      if (!conPanel && p.contains(document.activeElement)) continue;
      const abiertos = $$('details', p).length ? new Map($$('details', p).map((x) => [x.dataset.gr, x.open])) : null, y = p.scrollTop;
      poner(p, panel());
      if (abiertos) $$('details', p).forEach((x) => { if (abiertos.has(x.dataset.gr)) x.open = abiertos.get(x.dataset.gr); });
      p.scrollTop = y;
    }
  };
  const A = {
    filtro: (b) => { const { k, v } = b.dataset; F[k] = F[k].includes(v) ? F[k].filter((x) => x !== v) : [...F[k], v]; pintar(); },
    limpiar: () => { F = VACIO(); pintar(); }, vista: (b) => { P.vista = b.dataset.v; pintar(false); }, orden: (b) => { P.orden = b.dataset.v; pintar(false); },
    ir: (b, e) => { if (!e.target.closest('a')) location.hash = `#/ficha/${b.dataset.id}`; }, alta: () => abrirAlta(),
    panel: () => dialogo({ titulo: 'Filtrar', cuerpo: html`<div data-hoja></div>`, pie: html`<button class="b-ac" data-x>Ver resultados</button>`, montar: (d) => { hoja = $('[data-hoja]', d); poner(hoja, panel()); acciones(hoja, 'click', A); hoja.addEventListener('input', escribir); }, cerrar: () => { hoja = null; } }),
  };
  let t; const escribir = (e) => { if (e.target.dataset.q === undefined) return; F.q = e.target.value; clearTimeout(t); t = setTimeout(() => pintar(false), 160); };
  acciones(el, 'click', A); el.addEventListener('input', escribir);
  el.addEventListener('change', (e) => { if (e.target.dataset.orden !== undefined) { P.orden = e.target.value; pintar(false); } });
  pintar();
  return { refrescar: () => pintar(false) };
}
