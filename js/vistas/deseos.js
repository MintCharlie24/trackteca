import { D, guardarEn, borrar, guardarItem, traerImagen } from '../estado.js';
import { RAMAS, TIPOS, nuevoItem, nuevoPase } from '../modelo.js';
import { detalle } from '../catalogo.js';
import { aplicarDatos } from '../aplicar.js';
import { html, poner, $, ico, cara, dur, eur, hoy, plural, aviso, dialogo, acciones, numero } from '../ui.js';
import { ramaActual, enRama } from '../app.js';
import { abrirAlta, buscador } from './alta.js';

const lista = () => D.deseos.filter(enRama).sort((a, b) => (a.orden || 0) - (b.orden || 0));
const intercambiar = (a, b) => { const o = a.orden; a.orden = b.orden; b.orden = o; if (a.orden === b.orden) b.orden++; guardarEn('deseos', a); guardarEn('deseos', b); };

export async function empezar(w) {
  const it = nuevoItem(w.tipo, { titulo: w.titulo, tituloAlt: w.tituloAlt || null, portada: w.portada, generos: w.generos || [], anioObra: w.anioObra || null, fuente: w.fuente || null, estado: 'encurso', precioOriginal: w.precio ?? null, pases: [nuevoPase({ inicio: hoy() })] });
  borrar('deseos', w.id); guardarItem(it); location.hash = `#/ficha/${it.id}`; aviso(`${it.titulo} está en curso desde hoy`);
  if (w.fuente) try { const d = await detalle({ fuente: w.fuente.cat, id: w.fuente.id, tipo: w.tipo, titulo: w.titulo, anio: w.anioObra, datos: { autores: [], temas: [] } }); aplicarDatos(it, d); it.portada = await traerImagen(it.portada); guardarItem(it); } catch { /* la ficha ya está guardada con lo básico */ }
}
export function ruleta() {
  let origen = 'deseos', tope = null;
  dialogo({
    titulo: 'Ruleta', cuerpo: html`<div class="rej2"><label class="campo"><span>Elegir entre</span><select data-o><option value="deseos">Mi wishlist</option><option value="repetir">Lo que repetiría</option><option value="pausa">Lo que tengo en pausa</option></select></label><label class="campo"><span>Que dure como mucho (horas)</span><input data-t inputmode="decimal" placeholder="Sin límite"></label></div><div class="rul"><div></div></div><div data-r style="min-height:70px"></div>`, pie: html`<button class="b-ac" data-g>${ico('dado')}Girar</button>`,
    montar: (d, fin) => {
      const tira = $('.rul div', d), res = $('[data-r]', d), g = $('[data-g]', d); let sale = null;
      const bolsa = () => (origen === 'deseos' ? D.deseos.filter(enRama).map((w) => ({ ...w, w: true })) : D.items.filter(enRama).filter((i) => (origen === 'pausa' ? i.estado === 'pausa' : i.repetiria))).filter((x) => !tope || !(x.horas || x.minutos) || (x.horas || x.minutos / 60) <= tope);
      const prepara = () => { const b = bolsa(); sale = null; tira.style.transition = 'none'; tira.style.transform = 'none'; poner(tira, html`${b.slice(0, 8).map((x) => cara(x))}`); poner(res, b.length ? html`<p class="sec">${plural(b.length, 'candidato', 'candidatos')}.</p>` : html`<p class="sec">No hay nada que cumpla eso.</p>`); g.disabled = !b.length; };
      g.onclick = () => {
        const b = bolsa(), n = 34, cartas = Array.from({ length: n + 4 }, () => b[Math.floor(Math.random() * b.length)]); sale = cartas[n]; g.disabled = true;
        poner(tira, html`${cartas.map((x) => cara(x))}`); poner(res, ''); const W = $('.rul', d).clientWidth, x = n * 122 + 56 - W / 2, quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
        tira.style.transition = 'none'; tira.style.transform = 'none'; void tira.offsetWidth; tira.style.transition = quieto ? 'none' : 'transform 3.6s cubic-bezier(.1,.7,.1,1)'; tira.style.transform = `translateX(${-x}px)`;
        setTimeout(() => { if (!d.isConnected) return; g.disabled = false; poner(res, html`<div class="fila" style="justify-content:space-between"><div><h2>${sale.titulo}</h2><p class="sec">${TIPOS[sale.tipo].nombre}</p></div><button class="b" data-ir>${sale.w ? 'Empezar hoy' : 'Abrir ficha'}</button></div>`); $('[data-ir]', d).onclick = () => { fin(); if (sale.w) empezar(D.deseos.find((x2) => x2.id === sale.id)); else location.hash = `#/ficha/${sale.id}`; }; }, quieto ? 50 : 3700);
      };
      $('[data-o]', d).onchange = (e) => { origen = e.target.value; prepara(); }; $('[data-t]', d).oninput = (e) => { tope = numero(e.target.value, 0); prepara(); }; prepara();
    },
  });
}
export function montar(el) {
  const pintar = () => {
    const l = lista(), h = l.reduce((s, w) => s + (w.horas || 0), 0);
    poner(el, html`<div class="pag" style="max-width:1000px"><div class="cab"><div><h1>Wishlist</h1><p class="sec">${plural(l.length, 'pendiente', 'pendientes')}${h ? ` · unas ${dur(h)}` : ''}</p></div><div class="fin">${l.length > 1 ? html`<button class="b" data-do="ruleta">${ico('dado')}Ruleta</button>` : ''}<button class="b-ac" data-do="alta">${ico('mas')}Añadir a la wishlist</button></div></div>
      ${l.length ? html`<div class="des">${l.map((w, i) => html`<div class="de"><span class="pos">${i + 1}</span>${cara(w, 'mini')}<div><b>${w.titulo}</b><p class="sec peq">${[TIPOS[w.tipo].nombre, w.anioObra, w.horas ? dur(w.horas) : null, w.precio != null ? eur(w.precio) : null, w.comprado ? (w.rama === 'pantalla' ? 'Disponible' : 'La tienes') : null].filter(Boolean).join(' · ')}</p></div><div class="bs"><button class="b" data-do="empezar" data-id="${w.id}">Empezar</button><button class="b-ico" data-do="editar" data-id="${w.id}" aria-label="Editar ${w.titulo}">${ico('editar')}</button><button class="b-ico" data-do="sube" data-id="${w.id}" ${i ? '' : html`disabled`} aria-label="Subir ${w.titulo}">${ico('arriba')}</button><button class="b-ico" data-do="baja" data-id="${w.id}" ${i < l.length - 1 ? '' : html`disabled`} aria-label="Bajar ${w.titulo}">${ico('abajo')}</button><button class="b-ico" data-do="quitar" data-id="${w.id}" aria-label="Quitar ${w.titulo}">${ico('papelera')}</button></div></div>`)}</div>` : html`<div class="vacio"><h2>Nada pendiente${ramaActual() === 'todo' ? '' : ` en ${RAMAS[ramaActual()].nombre}`}</h2><p>Apunta aquí lo que te recomienden. Cuando lo empieces, pasa a la biblioteca con un botón.</p></div>`}</div>`);
  };
  const de = (b) => D.deseos.find((w) => w.id === b.dataset.id);
  acciones(el, 'click', {
    alta: () => abrirAlta({ deseo: true, rama: ramaActual() === 'todo' ? null : ramaActual() }), ruleta, empezar: (b) => empezar(de(b)), quitar: (b) => { const w = de(b), des = borrar('deseos', w.id); aviso(`${w.titulo} fuera de la wishlist`, { accion: 'Deshacer', hacer: des }); },
    sube: (b) => { const l = lista(), i = l.findIndex((w) => w.id === b.dataset.id); if (i > 0) intercambiar(l[i], l[i - 1]); }, baja: (b) => { const l = lista(), i = l.findIndex((w) => w.id === b.dataset.id); if (i < l.length - 1) intercambiar(l[i], l[i + 1]); },
    editar: (b) => {
      const w = de(b);
      dialogo({
        titulo: w.titulo, cuerpo: html`<div class="rej2"><label class="campo"><span>Título</span><input data-k="titulo" value="${w.titulo}"></label><label class="campo"><span>Duración en horas</span><input data-k="horas" inputmode="decimal" value="${w.horas}"></label><label class="campo"><span>Precio (€)</span><input data-k="precio" inputmode="decimal" value="${w.precio}"></label></div><label class="check"><input type="checkbox" data-k="comprado" ${w.comprado ? html`checked` : ''}> Ya la tengo o está disponible</label><div data-zona style="display:grid;gap:14px"></div>`, pie: html`<button class="b" data-b>Traer datos</button><button class="b-ac" data-ok>Guardar</button>`,
        montar: (d, fin) => {
          $('[data-ok]', d).onclick = () => { const v = (k) => $(`[data-k=${k}]`, d); Object.assign(w, { titulo: v('titulo').value.trim() || w.titulo, horas: numero(v('horas').value, 0), precio: numero(v('precio').value, 0), comprado: v('comprado').checked }); guardarEn('deseos', w); fin(); };
          $('[data-b]', d).onclick = (e) => { e.currentTarget.hidden = true; buscador($('[data-zona]', d), { texto: w.titulo, rama: w.rama, fijo: true, elegir: async (c) => { fin(); try { const x = await detalle(c), min = x.partes.reduce((s, p) => s + (p.minutos || 0), 0) || (w.rama === 'pantalla' ? x.minutos : 0); Object.assign(w, { titulo: x.titulo, tituloAlt: x.tituloAlt, tipo: x.tipo, generos: x.generos, anioObra: x.anioObra, fuente: x.fuente, horas: w.horas || (min ? min / 60 : null), precio: w.precio ?? x.precioOriginal ?? null, portada: await traerImagen(x.portada, 480) }); guardarEn('deseos', w); } catch (err) { aviso(`No se han podido traer los datos: ${err.message}`, { mal: true }); } } }); };
        },
      });
    },
  });
  pintar(); return { refrescar: pintar };
}
