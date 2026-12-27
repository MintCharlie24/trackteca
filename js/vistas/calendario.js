import { D } from '../estado.js';
import { TIPOS, RAMAS, eventosDe, notaDe } from '../modelo.js';
import { html, poner, ico, cara, nota, hoy, iso, MESES, cuando, plural, acciones } from '../ui.js';
import { enRama } from '../app.js';
import { abrirAlta } from './alta.js';

let mes = hoy().slice(0, 7), dia = null;
const LARGO = 45; // lo que dura más se marca solo al empezar y al terminar, para no tapar el mes
const mas = (f, n) => { const d = new Date(`${f}T12:00`); d.setDate(d.getDate() + n); return iso(d); };

function eventos() {
  const out = [];
  for (const it of D.items.filter(enRama)) for (const e of eventosDe(it)) {
    const a = e.inicio || e.fin; let b = e.fin || e.inicio; if (!a) continue;
    const abierto = !e.fin && it.estado === 'encurso'; if (abierto) b = hoy() > a ? hoy() : a;
    const n = e.clase === 'parte' ? ` · ${RAMAS[it.rama].parte[0]}${e.n}` : '', base = { it, e, n };
    if ((Date.parse(b) - Date.parse(a)) / 864e5 > (abierto ? 6 : LARGO)) out.push({ ...base, a, b: a, t: `Empieza: ${it.titulo}${n}` }, ...(e.fin ? [{ ...base, a: b, b, t: `Termina: ${it.titulo}${n}` }] : [])); else out.push({ ...base, a, b, t: it.titulo + n });
  }
  return out.sort((x, y) => x.a.localeCompare(y.a) || y.b.localeCompare(x.b));
}
export function montar(el) {
  function pintar() {
    const [a, m] = mes.split('-').map(Number), pri = new Date(a, m - 1, 1, 12), ini = mas(iso(pri), -((pri.getDay() + 6) % 7)), evs = eventos(), H = hoy(), semanas = [], movil = innerWidth <= 900, MAX = movil ? 4 : 5;
    for (let s = ini; s.slice(0, 7) <= mes; s = mas(s, 7)) {
      const d = Array.from({ length: 7 }, (_, i) => mas(s, i)), carriles = [], sobra = Array(7).fill(0), pz = [];
      for (const e of evs) {
        if (e.b < s || e.a > d[6]) continue;
        const c0 = Math.max(0, d.indexOf(e.a)), c1 = e.b > d[6] ? 6 : d.indexOf(e.b); let k = carriles.findIndex((x) => x < c0); if (k < 0) { k = carriles.length; carriles.push(-1); } carriles[k] = c1;
        if (k < MAX) pz.push(html`<a class="ev r-${e.it.rama} ${e.a < s ? 'sigue' : ''} ${e.b > d[6] ? 'va' : ''}" href="#/ficha/${e.it.id}" style="grid-column:${c0 + 1}/${c1 + 2};grid-row:${k + 1}" data-pista="${e.t}">${e.t}</a>`); else for (let i = c0; i <= c1; i++) sobra[i]++;
      }
      semanas.push(html`<div class="sem">${d.map((f, i) => html`<button class="dia ${f.slice(0, 7) !== mes ? 'otro' : ''} ${f === H ? 'hoy' : ''} ${f === dia ? 'sel' : ''}" style="left:${(100 * i) / 7}%" data-do="dia" data-f="${f}" aria-label="${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}"><b>${+f.slice(8)}</b></button>`)}${pz}${sobra.map((n, i) => (n ? html`<button class="ev mas" style="grid-column:${i + 1};grid-row:${MAX + 1}" data-do="dia" data-f="${d[i]}">${n} más</button>` : ''))}</div>`);
    }
    const fin = `${mes}-31`, sel = dia && dia.slice(0, 7) === mes ? evs.filter((e) => e.a <= dia && e.b >= dia) : evs.filter((e) => e.a <= fin && e.b >= `${mes}-01`), vis = [...new Map(sel.map((e) => [e.e.id, e])).values()], enDia = dia && dia.slice(0, 7) === mes;
    const anios = [...new Set([...evs.map((e) => e.a.slice(0, 4)), H.slice(0, 4), String(a)])].sort().reverse();
    poner(el, html`<div class="pag"><div class="cab"><h1 style="min-width:7em">${MESES[m - 1][0].toUpperCase() + MESES[m - 1].slice(1)} ${a}</h1><div class="fin"><button class="b-ico" data-do="ant" aria-label="Mes anterior">${ico('izq')}</button><button class="b" data-do="hoy">Hoy</button><button class="b-ico" data-do="sig" aria-label="Mes siguiente">${ico('der')}</button><select data-m aria-label="Mes" style="width:auto">${MESES.map((x, i) => html`<option value="${i + 1}" ${i + 1 === m ? html`selected` : ''}>${x}</option>`)}</select><select data-a aria-label="Año" style="width:auto">${anios.map((x) => html`<option ${+x === a ? html`selected` : ''}>${x}</option>`)}</select></div></div>
      <div class="cal"><div class="cal-g"><div class="cal-n">${['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map((x) => html`<span>${x}</span>`)}</div>${semanas}</div>
      <aside><div class="tit"><h2>${enDia ? `${+dia.slice(8)} de ${MESES[m - 1]}` : 'Este mes'}</h2>${enDia ? html`<button class="b-liso" data-do="mes">Todo el mes</button>` : ''}</div>${enDia ? html`<button class="b" data-do="alta" style="margin-bottom:12px">${ico('mas')}Añadir en este día</button>` : html`<p class="sec" style="margin-bottom:8px">${plural(vis.length, 'título', 'títulos')}</p>`}${vis.map((e) => { const n = notaDe(e.it, D.config.criterios); return html`<a class="lin" href="#/ficha/${e.it.id}">${cara(e.it, 'mini')}<span><b>${e.it.titulo}${e.n}</b><small class="sec">${TIPOS[e.it.tipo].nombre} · ${cuando(e.e)}</small></span>${n != null ? html`<strong>${nota(n)}</strong>` : ''}</a>`; })}${vis.length ? '' : html`<p class="sec">Nada apuntado.</p>`}</aside></div></div>`);
  }
  const mover = (n) => { const [a, m] = mes.split('-').map(Number); mes = iso(new Date(a, m - 1 + n, 1, 12)).slice(0, 7); dia = null; pintar(); };
  acciones(el, 'click', { ant: () => mover(-1), sig: () => mover(1), hoy: () => { mes = hoy().slice(0, 7); dia = hoy(); pintar(); }, dia: (b) => { dia = dia === b.dataset.f ? null : b.dataset.f; if (dia && dia.slice(0, 7) !== mes) mes = dia.slice(0, 7); pintar(); }, mes: () => { dia = null; pintar(); }, alta: () => abrirAlta({ dia }) });
  el.addEventListener('change', (e) => { const [a, m] = mes.split('-'); if (e.target.dataset.m !== undefined) mes = `${a}-${e.target.value.padStart(2, '0')}`; if (e.target.dataset.a !== undefined) mes = `${e.target.value}-${m}`; dia = null; pintar(); });
  pintar();
  return { refrescar: pintar };
}
