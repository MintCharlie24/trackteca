// Completar datos: propone una obra del catálogo para cada ficha sin enlazar y espera tu confirmación.
import { D, buscarItem, guardarVarios, guardarItem, traerImagen } from '../estado.js';
import { RAMAS, TIPOS, primeraFecha, horasDe } from '../modelo.js';
import { buscar, detalle, hayTMDB, hayIGDB, modoPaciente } from '../catalogo.js';
import { aplicarDatos } from '../aplicar.js';
import { html, poner, $, $$, ico, cara, plural, dialogo, aviso, acciones, dur } from '../ui.js';
import { buscador } from './alta.js';

const TANDA = 12;
let rama = 'juegos', generosTambien = false, portadasTambien = false, repaso = false, conIGDB = null;
// Juegos que se completaron con Wikipedia, o que no aparecían, y que ahora se pueden buscar en IGDB.
export const repasables = () => (hayIGDB() ? D.items.filter((i) => i.rama === 'juegos' && !i.igdbVisto && (i.sinCatalogo || (i.fuente && i.fuente.cat === 'wikidata'))) : []);
const prop = new Map(); // id → { c, segura } | { nada } ; se conserva al salir y volver

export function elegirCandidato(it, resultados) {
  const vio = +primeraFecha(it).slice(0, 4) || null;
  const suyos = resultados.filter((c) => TIPOS[c.tipo].rama === it.rama), antes = suyos.filter((c) => !(vio && c.anio && c.anio > vio)); // no pudiste verla antes de que saliera
  const l = antes.length ? antes : suyos; // salvo acceso anticipado: se propone, pero sin marcar
  if (!l.length) return null;
  const mejor = l[0].acierto, iguales = l.filter((c) => c.acierto >= mejor - 0.04), dudaTipo = it.revisar.includes('tipo');
  const c = (!dudaTipo && iguales.find((x) => x.tipo === it.tipo)) || iguales[0];
  const dudosos = iguales.filter((x) => !(c.votos && x.votos != null && x.votos < c.votos / 20)); // un juego casi desconocido con el mismo nombre no genera duda
  return { c, segura: antes.length > 0 && c.acierto >= 0.96 && (dudaTipo ? iguales.length === 1 : c.tipo === it.tipo || it.rama === 'lectura') && dudosos.filter((x) => x.tipo === c.tipo && x.anio !== c.anio).length === 0 };
}
export function montar(el) {
  let vivo = true, turno = 0; modoPaciente(true);
  if (conIGDB !== hayIGDB()) { conIGDB = hayIGDB(); prop.clear(); }
  if (!repasables().length) repaso = false; else if (!D.items.some((i) => i.rama === 'juegos' && !i.fuente && !i.sinCatalogo)) repaso = true;
  const cola = () => (rama === 'juegos' && repaso ? repasables() : D.items.filter((i) => i.rama === rama && !i.fuente && !i.sinCatalogo)).sort((a, b) => !!a.portada - !!b.portada || horasDe(b) - horasDe(a));
  function pintar() {
    const todos = D.items.filter((i) => i.rama === rama), l = cola(), hechos = todos.length - l.length, rep = rama === 'juegos' ? repasables().length : 0;
    poner(el, html`<div class="pag" style="max-width:1060px"><div class="cab"><div><a class="b-liso" href="#/ajustes">Ajustes</a><h1>Completar datos</h1></div></div>
      <div class="seg" style="margin-bottom:16px" role="group" aria-label="Rama">${Object.entries(RAMAS).map(([k, r]) => html`<button data-do="rama" data-v="${k}" aria-pressed="${k === rama}">${r.nombre} (${D.items.filter((i) => i.rama === k && !i.fuente && !i.sinCatalogo).length})</button>`)}</div>
      ${rama === 'pantalla' && !hayTMDB() ? html`<div class="franja">${ico('aviso')}<p>Pon antes la clave de TMDB. Sin ella los datos de cine salen peores, en inglés y sin temporadas en muchos casos.</p><a class="b" href="#/ajustes">Ir a Ajustes</a></div>` : ''}
      ${rep || (repaso && rama === 'juegos') ? html`<div class="franja">${ico('buscar')}<p>${repaso ? 'Estás repasando con IGDB los juegos que venían de Wikipedia o que no aparecían.' : `${plural(rep, 'juego viene', 'juegos vienen')} de Wikipedia o no ${rep === 1 ? 'aparecía' : 'aparecían'}. Puedes repasarlos con IGDB.`}</p><button class="b" data-do="repaso">${repaso ? 'Dejar el repaso' : 'Repasar con IGDB'}</button></div>` : ''}
      <div class="progreso" style="margin-bottom:10px"><i style="width:${todos.length ? (100 * hechos) / todos.length : 100}%"></i></div><p class="sec" style="margin-bottom:18px">${hechos} de ${todos.length} hechos. Se conservan tu nota, fechas, precio y portada. El título pasa al original y el tuyo queda como segundo título.</p>
      ${l.length ? html`<div class="cm">${l.slice(0, TANDA).map((i) => html`<div class="cmp" data-id="${i.id}"></div>`)}</div><div class="fila" style="margin-top:18px"><button class="b-ac" data-do="aplicar">Aplicar lo marcado</button><label class="check"><input type="checkbox" data-do="generos" ${generosTambien ? html`checked` : ''}> Cambiar también los géneros que ya tengas</label><label class="check"><input type="checkbox" data-do="portadas" ${portadasTambien ? html`checked` : ''}> Cambiar también las portadas</label></div>` : html`<div class="vacio"><h2>Nada pendiente en ${RAMAS[rama].nombre}</h2></div>`}</div>`);
    l.slice(0, TANDA).forEach((i) => fila(i.id)); proponer(l.slice(0, TANDA + 8));
  }
  function fila(id) {
    const z = $(`.cmp[data-id="${id}"]`, el), it = buscarItem(id), p = prop.get(id); if (!z || !it) return;
    poner(z, html`<div>${cara(it, 'mini')}<span><b>${it.titulo}</b><br><span class="sec peq">${[TIPOS[it.tipo].nombre, primeraFecha(it).slice(0, 4), horasDe(it) ? dur(horasDe(it)) : null].filter(Boolean).join(' · ')}</span></span></div>${ico('der')}
      ${!p ? html`<div class="sec">Buscando…</div>` : p.nada ? html`<div class="sec">${p.nada}</div>` : html`<label style="display:flex;gap:12px;align-items:center;min-width:0;cursor:pointer"><input type="checkbox" data-ok ${p.segura ? html`checked` : ''}>${cara(p.c, 'mini')}<span><b>${p.c.titulo}</b><br><span class="sec peq">${[TIPOS[p.c.tipo].nombre, p.c.anio, p.c.tituloAlt].filter(Boolean).join(' · ')}</span></span></label>`}
      <div class="fila" style="gap:2px"><button class="b-liso" data-do="otra" data-id="${id}">Buscar otra</button><button class="b-ico" data-do="saltar" data-id="${id}" aria-label="Dejar ${it.titulo} como está" title="Dejarla como está">${ico('cerrar')}</button></div>`);
  }
  async function proponer(l) {
    const t = ++turno;
    for (const it of l) {
      if (!vivo || t !== turno) return;
      if (prop.has(it.id)) continue;
      const r = await buscar(it.titulo, { rama: it.rama, tipo: ['anime', 'manga', 'comic'].includes(it.tipo) ? it.tipo : null }).catch((e) => ({ resultados: [], avisos: [e.message] }));
      if (!r.resultados.length && r.avisos.length) { const z = $(`.cmp[data-id="${it.id}"]`, el); if (z) { prop.set(it.id, { nada: `El catálogo no responde: ${r.avisos[0]}` }); fila(it.id); prop.delete(it.id); } continue; }
      prop.set(it.id, elegirCandidato(it, r.resultados) || { nada: 'No aparece en el catálogo' }); fila(it.id);
    }
  }
  async function aplicar(b) {
    const ids = $$('.cmp', el).filter((z) => $('[data-ok]:checked', z)).map((z) => z.dataset.id); if (!ids.length) { aviso('Marca alguna propuesta.'); return; }
    b.disabled = true; turno++; const copias = [], bien = []; let mal = 0, n = 0;
    await Promise.all([0, 1, 2].map(async (k) => {
      for (let i = k; i < ids.length; i += 3) {
        const it = buscarItem(ids[i]), p = prop.get(ids[i]); if (!it) continue;
        try { const d = await detalle(p.c), portada = it.portada && !portadasTambien ? null : await traerImagen(d.portada, 480); copias.push(JSON.stringify(it)); if (!generosTambien && it.generos.length) d.generos = []; aplicarDatos(it, d); if (portada) it.portada = portada; delete it.sinCatalogo; if (repaso && it.rama === 'juegos') it.igdbVisto = true; bien.push(it); prop.delete(it.id); } catch { mal++; }
        b.textContent = `Aplicando ${++n} de ${ids.length}`;
      }
    }));
    if (bien.length) guardarVarios(bien); if (vivo) pintar();
    if (bien.length) aviso(`${plural(bien.length, 'ficha completada', 'fichas completadas')}${mal ? `, ${mal} sin respuesta` : ''}`, { accion: 'Deshacer', hacer: () => { copias.forEach((c) => guardarItem(JSON.parse(c))); if (vivo) pintar(); } }); else aviso('El catálogo no ha respondido. Prueba en un rato.', { mal: true });
  }
  acciones(el, 'click', {
    rama: (b) => { rama = b.dataset.v; pintar(); }, aplicar, generos: (b) => { generosTambien = b.checked; }, portadas: (b) => { portadasTambien = b.checked; }, repaso: () => { repaso = !repaso; pintar(); },
    saltar: (b) => { const it = buscarItem(b.dataset.id); if (repaso && it.rama === 'juegos') it.igdbVisto = true; else it.sinCatalogo = true; guardarItem(it); pintar(); },
    otra: (b) => { const it = buscarItem(b.dataset.id); dialogo({ titulo: `Buscar «${it.titulo}»`, cuerpo: html`<div data-zona style="display:grid;gap:14px"></div>`, montar: (d, fin) => buscador($('[data-zona]', d), { texto: it.titulo, rama: it.rama, fijo: true, elegir: (c) => { prop.set(it.id, { c, segura: true }); fin(); fila(it.id); } }) }); },
  });
  pintar();
  return { refrescar: (m) => { if (m === 'remoto') pintar(); }, salir: () => { vivo = false; modoPaciente(false); } };
}
