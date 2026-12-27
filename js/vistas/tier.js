import { color } from '../aspecto.js';
import { D, guardarEn, borrar, buscarItem } from '../estado.js';
import { RAMAS, TIPOS, ESTADOS, nuevoId, norm, notaDe, aniosDe, terminado, ahora } from '../modelo.js';
import { html, poner, $, $$, ico, cara, plural, aviso, dialogo, confirmar, opciones, acciones, descargar } from '../ui.js';
import { imagenLienzo, dibujarCara } from './resumen.js';

const COLORES = ['#d9534f', '#e08e45', '#d9b945', '#7fae5a', '#4f8fbf', '#8a7bc0', '#b0718f', '#7a8794'];
const filasNuevas = () => ['S', 'A', 'B', 'C', 'D'].map((nombre, i) => ({ id: nuevoId('f'), nombre, color: COLORES[i], items: [] }));
const F = { q: '', ver: 'terminado', anio: '', genero: '' };

function crear() {
  dialogo({
    titulo: 'Nueva tier list', clase: 'd-min', cuerpo: html`<label class="campo"><span>Nombre</span><input data-n placeholder="Pixar, Juegos de 2026…"></label><label class="campo"><span>Con títulos de</span><select data-r>${opciones(Object.entries(RAMAS).map(([k, r]) => [k, r.nombre]), 'todo', 'Todo')}</select></label>`, pie: html`<button class="b-ac" data-ok>Crear</button>`,
    montar: (d, fin) => { $('[data-ok]', d).onclick = () => { const t = { id: nuevoId('l'), nombre: $('[data-n]', d).value.trim() || 'Sin nombre', rama: $('[data-r]', d).value || 'todo', filas: filasNuevas(), creado: ahora() }; guardarEn('tiers', t); fin(); location.hash = `#/tier/${t.id}`; }; },
  });
}
function indice(el) {
  const pintar = () => poner(el, html`<div class="pag"><div class="cab"><h1>Tier lists</h1><div class="fin"><button class="b-ac" data-do="nueva">${ico('mas')}Nueva tier list</button></div></div>${D.tiers.length ? html`<div class="tls">${D.tiers.map((t) => { const l = t.filas.flatMap((f) => f.items).map(buscarItem).filter(Boolean); return html`<a href="#/tier/${t.id}"><h2>${t.nombre}</h2><span class="sec peq">${t.rama === 'todo' ? 'Todo' : RAMAS[t.rama].nombre} · ${plural(l.length, 'título', 'títulos')}</span><div class="m">${l.slice(0, 6).map((i) => cara(i))}</div></a>`; })}</div>` : html`<div class="vacio"><h2>Todavía no hay ninguna</h2><p>Crea las que quieras: una saga, un año, un género o todo mezclado.</p></div>`}</div>`);
  acciones(el, 'click', { nueva: crear }); pintar(); return { refrescar: pintar };
}
export function montar(el, [id]) {
  if (!id) return indice(el);
  let t = D.tiers.find((x) => x.id === id), marcado = null, arrastre = null;
  if (!t) { poner(el, html`<div class="vacio"><h2>Esta tier list ya no existe</h2><a class="b" href="#/tier">Ver todas</a></div>`); return {}; }
  const ficha = (i) => html`<div class="ti ${i.id === marcado ? 'sel' : ''}" data-i="${i.id}" data-pista="${i.titulo}" role="button" tabindex="0" aria-label="${i.titulo}">${cara(i)}</div>`;
  const libres = () => { const en = new Set(t.filas.flatMap((f) => f.items)); return D.items.filter((i) => (t.rama === 'todo' || i.rama === t.rama) && !en.has(i.id) && (F.ver === 'todo' || (F.ver === 'terminado' ? terminado(i) : i.estado === F.ver)) && (!F.anio || aniosDe(i).includes(+F.anio)) && (!F.genero || i.generos.includes(F.genero)) && (!F.q || norm(`${i.titulo} ${i.tituloAlt || ''} ${i.saga || ''}`).includes(norm(F.q)))).sort((a, b) => (notaDe(b, D.config.criterios) ?? -1) - (notaDe(a, D.config.criterios) ?? -1)); };
  const poza = () => { const l = libres(), z = $('.poza .tz', el); poner(z, html`${l.slice(0, 240).map(ficha)}${l.length ? '' : html`<p class="sec">Nada más con estos filtros.</p>`}`); $('[data-cuenta]', el).textContent = `Sin colocar (${l.length})`; };
  const filas = () => poner($('.tl', el), html`${t.filas.map((f) => html`<div class="tf"><button class="et" style="background:${f.color}" data-do="fila" data-id="${f.id}" aria-label="Editar fila ${f.nombre}">${f.nombre}</button><div class="tz" data-f="${f.id}">${f.items.map(buscarItem).filter(Boolean).map(ficha)}</div><button class="b-ico" data-do="fila" data-id="${f.id}" aria-label="Opciones de ${f.nombre}">${ico('editar')}</button></div>`)}`);
  function pintar() {
    const mios = D.items.filter((i) => t.rama === 'todo' || i.rama === t.rama), y = [...new Set(mios.flatMap(aniosDe))].sort().reverse(), g = [...new Set(mios.flatMap((i) => i.generos))].sort((a, b) => a.localeCompare(b, 'es'));
    poner(el, html`<div class="pag"><div class="cab"><div><a class="b-liso" href="#/tier">Tier lists</a><h1>${t.nombre}</h1></div><div class="fin"><button class="b" data-do="auto">${ico('varita')}Por nota</button><button class="b" data-do="masfila">Añadir fila</button><button class="b" data-do="bajar">${ico('bajar')}Imagen</button><button class="b-ico" data-do="renombrar" aria-label="Cambiar nombre">${ico('editar')}</button><button class="b-ico" data-do="borrar" aria-label="Eliminar tier list">${ico('papelera')}</button></div></div><div class="tl"></div>
      <div class="poza"><div class="cab"><h3 data-cuenta></h3><div class="fin"><input type="search" data-k="q" placeholder="Buscar" aria-label="Buscar" style="width:130px" value="${F.q}"><select data-k="ver" style="width:auto" aria-label="Estado">${opciones([['terminado', 'Terminados'], ['todo', 'Todos'], ...Object.entries(ESTADOS)], F.ver)}</select><select data-k="anio" style="width:auto" aria-label="Año">${opciones(y, F.anio, 'Año')}</select><select data-k="genero" style="width:auto;max-width:150px" aria-label="Género">${opciones(g, F.genero, 'Género')}</select></div></div><div class="tz" data-f=""></div></div><p class="sec peq" style="margin-top:12px">Arrastra las portadas, o toca una y después la fila donde va.</p></div>`);
    filas(); poza();
  }
  function mover(item, fila, antes) {
    if (item === antes) return;
    t.filas.forEach((f) => { f.items = f.items.filter((x) => x !== item); });
    const f = t.filas.find((x) => x.id === fila); if (f) { const k = antes ? f.items.indexOf(antes) : -1; if (k < 0) f.items.push(item); else f.items.splice(k, 0, item); }
    marcado = null; guardarEn('tiers', t);
  }
  // Arrastre con ratón o dedo. En pantalla táctil empieza tras mantener pulsado, para no estorbar al desplazamiento.
  el.addEventListener('pointerdown', (e) => {
    const x = e.target.closest('.ti'); if (!x || e.button) return;
    const a = { el: x, id: x.dataset.i, x: e.clientX, y: e.clientY, tactil: e.pointerType !== 'mouse', activo: false, p: e.pointerId };
    a.reloj = a.tactil ? setTimeout(() => empezar(a), 260) : null; arrastre = a;
  });
  const empezar = (a) => { a.activo = true; a.el.classList.add('lleva'); a.f = a.el.cloneNode(true); a.f.className = 'fant'; document.body.append(a.f); a.f.style.left = `${a.x}px`; a.f.style.top = `${a.y}px`; if (a.tactil && navigator.vibrate) navigator.vibrate(12); };
  const fin = () => { if (!arrastre) return; clearTimeout(arrastre.reloj); arrastre.f?.remove(); arrastre.el.classList.remove('lleva'); $$('.sobre', el).forEach((z) => z.classList.remove('sobre')); arrastre = null; };
  const alMover = (e) => {
    const a = arrastre; if (!a || e.pointerId !== a.p) return;
    if (!a.activo) { if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 6) { if (a.tactil) fin(); else empezar(a); } if (!arrastre || !a.activo) return; }
    a.f.style.left = `${e.clientX}px`; a.f.style.top = `${e.clientY}px`; const z = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tz'); $$('.sobre', el).forEach((q) => q !== z && q.classList.remove('sobre')); if (z) z.classList.add('sobre');
    if (e.clientY < 90) scrollBy(0, -12); else if (e.clientY > innerHeight - 90) scrollBy(0, 12);
  };
  const alSoltar = (e) => { const a = arrastre; if (!a) return; if (a.activo) { const s = document.elementFromPoint(e.clientX, e.clientY), z = s?.closest('.tz'), antes = s?.closest('.ti')?.dataset.i; fin(); a.el.dataset.fue = '1'; setTimeout(() => delete a.el.dataset.fue, 60); if (z) mover(a.id, z.dataset.f, antes); } else fin(); };
  const noDeslizar = (e) => { if (arrastre && arrastre.activo) e.preventDefault(); };
  addEventListener('pointermove', alMover); addEventListener('pointerup', alSoltar); addEventListener('pointercancel', fin); el.addEventListener('touchmove', noDeslizar, { passive: false }); el.addEventListener('contextmenu', (e) => { if (e.target.closest('.ti')) e.preventDefault(); });
  const tocar = (e) => { const x = e.target.closest('.ti'), z = e.target.closest('.tz'); if (x && x.dataset.fue) return; if (marcado && z && (!x || x.dataset.i !== marcado)) { mover(marcado, z.dataset.f, x ? x.dataset.i : null); return; } if (x) { marcado = marcado === x.dataset.i ? null : x.dataset.i; $$('.ti', el).forEach((q) => q.classList.toggle('sel', q.dataset.i === marcado)); } };
  el.addEventListener('click', tocar); el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.ti')) { e.preventDefault(); tocar(e); } else if (/^[1-9]$/.test(e.key) && marcado && t.filas[+e.key - 1] && !e.target.matches('input')) mover(marcado, t.filas[+e.key - 1].id); });
  acciones(el, 'click', {
    masfila: () => { t.filas.push({ id: nuevoId('f'), nombre: 'Nueva', color: COLORES[t.filas.length % COLORES.length], items: [] }); guardarEn('tiers', t); },
    auto: () => { const copia = JSON.stringify(t.filas), l = libres().filter((i) => notaDe(i, D.config.criterios) != null); if (!l.length) { aviso('No hay títulos con nota sin colocar.'); return; } const n = t.filas.length, max = 9, min = 4; l.forEach((i) => { const v = notaDe(i, D.config.criterios), k = v >= max ? 0 : v < min ? n - 1 : Math.min(n - 1, 1 + Math.floor(((max - v) / (max - min)) * (n - 2))); t.filas[k].items.push(i.id); }); guardarEn('tiers', t); aviso(`${plural(l.length, 'título colocado', 'títulos colocados')} según su nota`, { accion: 'Deshacer', hacer: () => { t.filas = JSON.parse(copia); guardarEn('tiers', t); } }); },
    renombrar: () => dialogo({ titulo: 'Nombre de la tier list', clase: 'd-min', cuerpo: html`<input value="${t.nombre}" aria-label="Nombre">`, pie: html`<button class="b-ac" data-ok>Guardar</button>`, montar: (d, f) => { $('[data-ok]', d).onclick = () => { t.nombre = $('input', d).value.trim() || t.nombre; guardarEn('tiers', t); f(); }; } }),
    borrar: async () => { if (await confirmar(`¿Eliminar «${t.nombre}»?`, 'Se borra la clasificación. Los títulos siguen en tu biblioteca.')) { const des = borrar('tiers', t.id); location.hash = '#/tier'; aviso('Tier list eliminada', { accion: 'Deshacer', hacer: des }); } },
    fila: (b) => { const f = t.filas.find((x) => x.id === b.dataset.id), k = t.filas.indexOf(f); dialogo({ titulo: 'Editar fila', clase: 'd-min', cuerpo: html`<label class="campo"><span>Nombre</span><input data-n value="${f.nombre}"></label><div class="campo"><span>Color</span><div class="chips">${COLORES.map((c) => html`<label style="background:${c};width:38px;height:38px;display:grid;place-items:center;border-radius:3px"><input type="radio" name="c" value="${c}" ${c === f.color ? html`checked` : ''} aria-label="${c}"></label>`)}</div></div><div class="fila"><button class="b" data-m="-1" ${k ? '' : html`disabled`}>Subir</button><button class="b" data-m="1" ${k < t.filas.length - 1 ? '' : html`disabled`}>Bajar</button><button class="b b-mal" data-q>Quitar fila</button></div>`, pie: html`<button class="b-ac" data-ok>Guardar</button>`, montar: (d, cerrar) => { d.addEventListener('click', (e) => { const m = e.target.closest('[data-m]'); if (m) { t.filas.splice(k, 1); t.filas.splice(k + +m.dataset.m, 0, f); } else if (e.target.closest('[data-q]')) t.filas.splice(k, 1); else if (!e.target.closest('[data-ok]')) return; f.nombre = $('[data-n]', d).value.trim() || f.nombre; f.color = $('[name=c]:checked', d)?.value || f.color; cerrar(); guardarEn('tiers', t); }); } }); },
    bajar: async () => {
      const A = 1400, w = 96, h = 144, E = 150, col = Math.floor((A - E - 12) / (w + 6)), fl = t.filas.map((f) => ({ ...f, l: f.items.map(buscarItem).filter(Boolean) })), alt = fl.map((f) => Math.max(1, Math.ceil(f.l.length / col)) * (h + 6) + 8), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = A; c.height = 96 + alt.reduce((s, a) => s + a + 4, 0) + 16;
      await document.fonts.load('700 54px "Barlow Condensed"').catch(() => {}); x.fillStyle = color('f0'); x.fillRect(0, 0, A, c.height); x.fillStyle = color('t1'); x.font = '700 54px "Barlow Condensed", sans-serif'; x.fillText(t.nombre, 20, 66); let y = 96;
      for (const [k, f] of fl.entries()) { x.fillStyle = color('f1'); x.fillRect(0, y, A, alt[k]); x.fillStyle = f.color; x.fillRect(0, y, E, alt[k]); x.fillStyle = '#10161d'; x.textAlign = 'center'; let s = 58; do { x.font = `700 ${s}px "Barlow Condensed", sans-serif`; s -= 4; } while (x.measureText(f.nombre).width > E - 16 && s > 16); x.fillText(f.nombre, E / 2, y + alt[k] / 2 + s / 3); x.textAlign = 'left'; const im = await Promise.all(f.l.map((i) => imagenLienzo(i.portada))); f.l.forEach((i, n) => dibujarCara(x, im[n], i, E + 8 + (n % col) * (w + 6), y + 6 + Math.floor(n / col) * (h + 6), w, h)); y += alt[k] + 4; }
      c.toBlob((b) => descargar(`${norm(t.nombre).replace(/ /g, '-') || 'tier-list'}.png`, b), 'image/png');
    },
  });
  const filtro = (e) => { const k = e.target.dataset.k; if (k) { F[k] = e.target.value; poza(); } }; el.addEventListener('input', filtro);
  pintar();
  return { refrescar: (m) => { t = D.tiers.find((x) => x.id === id) || t; if (m === 'tiers') { const y = $('.poza .tz', el)?.scrollTop; $('h1', el).textContent = t.nombre; filas(); poza(); $('.poza .tz', el).scrollTop = y; } else pintar(); }, salir: () => { fin(); removeEventListener('pointermove', alMover); removeEventListener('pointerup', alSoltar); removeEventListener('pointercancel', fin); } };
}
