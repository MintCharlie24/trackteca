// Añadir: escribes el título, eliges el resultado y solo rellenas lo tuyo.
import { D, guardarItem, guardarEn, traerImagen, buscarItem } from '../estado.js';
import { RAMAS, TIPOS, ESTADOS, estadosDe, nuevoItem, nuevoPase, nuevoId, norm, ahora } from '../modelo.js';
import { buscar, detalle, hayTMDB } from '../catalogo.js';
import { aplicarDatos, horasParte, horasEstimadas } from '../aplicar.js';
import { html, poner, $, $$, ico, cara, dialogo, aviso, hoy, iso, dur, numero, opciones, hidratar, acciones, nota } from '../ui.js';

const ayer = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };

// Panel de búsqueda reutilizable (alta, «buscar datos» de la ficha y completar datos).
export function buscador(zona, { texto = '', rama = null, tipo = null, elegir, manual, fijo }) {
  let reloj, turno = 0, res = [], sel = 0;
  poner(zona, html`<div class="busca alta-q">${ico('buscar')}<input type="search" placeholder="Título" value="${texto}" aria-label="Título" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
    ${fijo ? '' : html`<div class="seg" role="group" aria-label="Qué buscas"><button data-r="" aria-pressed="${!rama}">Todo</button>${Object.entries(RAMAS).map(([k, r]) => html`<button data-r="${k}" aria-pressed="${rama === k}">${r.nombre}</button>`)}</div>`}
    <div class="carga" hidden></div><div class="res"></div>`);
  const q = $('input', zona), lista = $('.res', zona), carga = $('.carga', zona);
  const mio = (c) => D.items.find((i) => (i.fuente && i.fuente.cat === c.fuente && i.fuente.id === c.id) || (i.rama === TIPOS[c.tipo].rama && norm(i.titulo) === norm(c.titulo) && (!i.anioObra || !c.anio || Math.abs(i.anioObra - c.anio) <= 1)));
  const pintar = (avisos = [], buscando) => {
    const t = q.value.trim();
    poner(lista, html`${res.map((c, i) => html`<button data-i="${i}" class="${i === sel ? 'sel' : ''}">${cara(c, 'mini')}<span><b>${c.titulo}</b><br><span class="sec peq">${[TIPOS[c.tipo].nombre, c.anio, c.tituloAlt].filter(Boolean).join(' · ')}</span></span>${manual && mio(c) ? html`<span class="peq sec">Ya la tienes</span>` : ''}</button>`)}
      ${!res.length && t.length > 1 && !buscando ? html`<p class="sec">${avisos.length ? `El catálogo no responde (${avisos[0]}).` : 'Ningún resultado con ese título. Prueba con el original o en inglés.'}</p>` : ''}
      ${!t ? html`<p class="sec peq">${hayTMDB() ? 'Escribe en español o en el idioma original.' : 'Para que las películas y series salgan completas y en español, añade la clave de TMDB en Ajustes.'}</p>` : ''}
      ${manual && t.length > 1 && !buscando ? html`<button data-manual><span></span><span><b>Añadir «${t}» a mano</b><br><span class="sec peq">Sin catálogo: rellenas tú los datos</span></span></button>` : ''}`);
  };
  const lanzar = async () => {
    const t = q.value.trim(), n = ++turno;
    if (t.length < 2) { res = []; carga.hidden = true; pintar(); return; }
    carga.hidden = false;
    const r = await buscar(t, { rama, tipo }).catch((e) => ({ resultados: [], avisos: [e.message] }));
    if (n !== turno || !zona.isConnected) return;
    carga.hidden = true; res = r.resultados; sel = 0; pintar(r.avisos);
  };
  q.addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(lanzar, 380); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(res.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); $$('[data-i]', lista).forEach((b, i) => { b.classList.toggle('sel', i === sel); if (i === sel) b.scrollIntoView({ block: 'nearest' }); }); }
    if (e.key === 'Enter') { e.preventDefault(); if (res[sel] && carga.hidden) elegir(res[sel], mio(res[sel])); else { clearTimeout(reloj); lanzar(); } }
  });
  zona.onclick = (e) => {
    const r = e.target.closest('[data-r]'), i = e.target.closest('[data-i]');
    if (r) { rama = r.dataset.r || null; tipo = null; $$('[data-r]', zona).forEach((b) => b.setAttribute('aria-pressed', b === r)); lanzar(); q.focus(); } else if (i) elegir(res[+i.dataset.i], mio(res[+i.dataset.i])); else if (e.target.closest('[data-manual]')) manual(q.value.trim(), rama);
  };
  pintar(); if (texto) lanzar(); setTimeout(() => q.focus(), 30);
}

export function abrirAlta({ rama = null, deseo = false, dia = null, texto = '' } = {}) {
  dialogo({
    titulo: deseo ? 'Añadir a la wishlist' : 'Añadir', cuerpo: html`<div data-zona style="display:grid;gap:14px"></div>`, pie: html`<span></span>`,
    montar: (d, fin) => {
      const zona = $('[data-zona]', d), pie = $('.d-pie', d); pie.hidden = true;
      const elegir = (c, mio) => { if (mio && !deseo) yaEsta(mio, c); else confirmar(c); };
      const manual = (t, r) => { const tipo = { juegos: 'juego', pantalla: 'pelicula', lectura: 'libro' }[r || rama || 'pantalla']; confirmar({ titulo: t, tipo, manual: true }); };
      const paso1 = (t) => { pie.hidden = true; zona.onclick = null; buscador(zona, { texto: t, rama, elegir, manual }); };

      function yaEsta(it, c) {
        zona.onclick = null;
        poner(zona, html`<div class="alta2">${cara(it)}<div class="der"><h3>${it.titulo} ya está en tu biblioteca</h3><p class="sec">${ESTADOS[it.estado]}${it.nota != null ? ` · nota ${nota(it.nota)}` : ''}</p><p>¿La has vuelto a ${RAMAS[it.rama].hacer}? Se guarda como otra vez en la misma ficha.</p></div></div>`);
        poner(pie, html`<button class="b" data-do="otra">Es otra obra distinta</button><button class="b" data-do="abrir">Abrir ficha</button><button class="b-ac" data-do="vez">Registrar otra vez</button>`); pie.hidden = false;
        pie.onclick = (e) => {
          const a = e.target.closest('[data-do]'); if (!a) return;
          if (a.dataset.do === 'otra') { confirmar(c); return; }
          fin();
          if (a.dataset.do === 'vez') otraVez(it.id, dia);
          location.hash = `#/ficha/${it.id}`;
        };
      }

      async function confirmar(c) {
        zona.onclick = null; let it, datos = null;
        if (!c.manual) {
          poner(zona, html`<div class="carga"></div><div class="alta2">${cara(c)}<div class="der"><h3>${c.titulo}</h3><p class="sec">Trayendo los datos…</p></div></div>`); pie.hidden = true;
          try { datos = await detalle(c); } catch (e) { aviso(`Solo he podido traer lo básico: ${e.message}`, { mal: true }); datos = { titulo: c.titulo, tituloAlt: c.tituloAlt, tipo: c.tipo, anioObra: c.anio, portada: c.portada, fuente: { cat: c.fuente, id: c.id } }; }
          if (!zona.isConnected) return;
        }
        it = nuevoItem(datos ? datos.tipo : c.tipo, { titulo: c.titulo, estado: 'encurso' });
        if (datos) aplicarDatos(it, datos);
        it.estado = it.rama === 'juegos' || it.partes.length > 1 ? 'encurso' : 'completado';
        const R = RAMAS[it.rama];
        let modo = dia ? 'dia' : 'hoy';
        poner(zona, html`<div class="alta2">${cara(it)}<div class="der">
            <div><h2>${it.titulo}</h2>${it.tituloAlt ? html`<p class="sec">${it.tituloAlt}</p>` : ''}</div>
            <p class="sec">${[c.manual ? null : TIPOS[it.tipo].nombre, it.anioObra, it.creadores[0], it.minutos && !it.partes.length ? dur(it.minutos / 60) : null, it.paginas ? `${it.paginas} páginas` : null, it.partes.length ? `${it.partes.length} ${it.partes.length === 1 ? R.parte.toLowerCase() : R.partes.toLowerCase()}` : null].filter(Boolean).join(' · ')}</p>
            ${it.generos.length ? html`<div class="chips">${it.generos.map((g) => html`<span class="chip">${g}</span>`)}</div>` : ''}${it.sinopsis ? html`<p class="sinop peq">${it.sinopsis}</p>` : ''}</div>
          <form class="der todo" style="grid-column:1/-1">
            ${c.manual ? html`<label class="campo"><span>Tipo</span><select name="tipo">${opciones(Object.entries(TIPOS).map(([k, v]) => [k, v.nombre]), it.tipo)}</select></label>` : ''}
            ${deseo ? '' : html`<div class="campo"><span>Estado</span><div class="seg" data-g="estado">${estadosDe(it.rama).map((e) => html`<button type="button" data-v="${e}" aria-pressed="${e === it.estado}">${ESTADOS[e]}</button>`)}</div></div>
            <div class="campo"><span data-cuando>¿Cuándo?</span><div class="seg" data-g="modo">${[['hoy', 'Hoy'], ['ayer', 'Ayer'], ['dia', 'Fechas'], ['anio', 'Solo el año'], ['nose', 'No me acuerdo']].map(([k, t]) => html`<button type="button" data-v="${k}" aria-pressed="${k === modo}">${t}</button>`)}</div></div>
            <div class="rej2" data-f="dia" ${modo === 'dia' ? '' : html`hidden`}><label class="campo"><span>Inicio</span><input type="date" name="inicio" value="${dia || ''}"></label><label class="campo"><span>Fin</span><input type="date" name="fin" value="${dia || ''}"></label></div>
            <label class="campo" data-f="anio" hidden><span>Año</span><input name="anio" inputmode="numeric" maxlength="4" value="${new Date().getFullYear()}"></label>
            ${it.partes.length ? html`<label class="campo" data-partes><span>${it.rama === 'lectura' ? '¿Qué tomos has leído esta vez?' : '¿Qué temporadas has visto esta vez?'}</span><select name="hasta"><option value="0">Ninguna completa todavía</option>${it.partes.map((p) => html`<option value="${p.n}">${it.partes.length === 1 ? 'Completa' : `Solo ${R.parte.toLowerCase()} ${p.n}`}</option>`)}${it.partes.slice(1).map((p) => html`<option value="t${p.n}">De la 1 a la ${p.n}</option>`)}</select></label>` : ''}
            <div class="rej2"><label class="campo"><span>Nota (0 a 10)</span><input name="nota" inputmode="decimal" placeholder="Más tarde"></label>
              ${it.rama === 'juegos' ? html`<label class="campo"><span>Plataforma</span><select name="plataforma">${opciones(D.config.plataformas, null, '—')}</select></label><label class="campo"><span>Horas</span><input name="horas" inputmode="decimal"></label><label class="campo"><span>Pagado (€)</span><input name="precio" inputmode="decimal"></label>` : it.rama === 'pantalla' ? html`<label class="campo"><span>Dónde</span><select name="donde">${opciones(D.config.lugares, null, '—')}</select></label>` : ''}</div>`}
          </form></div>`);
        poner(pie, deseo ? html`<button class="b" data-do="volver">Volver</button><button class="b-ac" data-do="deseo">Añadir a la wishlist</button>` : html`<button class="b" data-do="volver">Volver</button><button class="b" data-do="deseo">A la wishlist</button><button class="b" data-do="abrir">Guardar y abrir</button><button class="b-ac" data-do="guardar">Guardar</button>`); pie.hidden = false;
        const f = $('form', zona);
        f.onsubmit = (e) => { e.preventDefault(); guardar(false); };
        acciones(zona, 'click', { estado: () => {} });
        zona.onclick = (e) => {
          const b = e.target.closest('[data-v]'); if (!b) return;
          const g = b.parentElement; $$('button', g).forEach((x) => x.setAttribute('aria-pressed', x === b));
          if (g.dataset.g === 'estado') it.estado = b.dataset.v;
          else { modo = b.dataset.v; $$('[data-f]', zona).forEach((x) => { x.hidden = x.dataset.f !== modo; }); }
        };
        async function guardar(abrir) {
          const v = Object.fromEntries(new FormData(f));
          if (v.tipo && v.tipo !== it.tipo) { it.tipo = v.tipo; it.rama = TIPOS[v.tipo].rama; }
          const abierto = it.estado === 'encurso' || it.estado === 'pausa' || it.estado === 'sinfin';
          const uno = modo === 'hoy' ? hoy() : modo === 'ayer' ? ayer() : null;
          const p = nuevoPase({ inicio: uno || (modo === 'dia' && v.inicio) || null, fin: uno ? (abierto ? null : uno) : (modo === 'dia' && v.fin) || null, anio: modo === 'anio' ? numero(v.anio, 1900, 2100) : null, horas: numero(v.horas, 0) });
          if (modo === 'dia' && p.inicio && p.fin && p.fin < p.inicio) { aviso('La fecha de fin es anterior a la de inicio.', { mal: true }); return; }
          it.nota = numero(v.nota, 0, 10); it.plataforma = v.plataforma || null; it.donde = v.donde || null; it.precio = numero(v.precio, 0);
          it.pases = [p]; it.partes.forEach((x) => { x.vista = false; });
          const h = v.hasta || '0';
          const vistas = it.partes.filter((x) => (h[0] === 't' ? x.n <= +h.slice(1) : x.n === +h));
          if (it.estado === 'completado' && it.partes.length && h === '0' && it.rama === 'pantalla') vistas.push(...it.partes);
          vistas.forEach((x) => { x.vista = true; });
          if (vistas.length === 1) { Object.assign(vistas[0], { inicio: p.inicio, fin: p.fin || p.inicio, horas: horasParte(it, vistas[0]) }); it.pases = p.anio ? [{ ...p, horas: null }] : []; } else if (vistas.length) p.horas = horasEstimadas(it);
          else if (!it.partes.length && p.horas == null && it.estado === 'completado') p.horas = horasEstimadas(it);
          const remota = it.portada; fin(); guardarItem(it);
          aviso(`${it.titulo} añadida`, abrir ? {} : { accion: 'Abrir ficha', hacer: () => { location.hash = `#/ficha/${it.id}`; } });
          if (abrir) location.hash = `#/ficha/${it.id}`;
          const loc = await traerImagen(remota, 480), ya = buscarItem(it.id);
          if (ya && ya.portada === remota && loc !== remota) { ya.portada = loc; guardarItem(ya, 'imagenes'); }
        }
        pie.onclick = async (e) => {
          const a = e.target.closest('[data-do]'); if (!a) return;
          if (a.dataset.do === 'volver') paso1(c.titulo);
          else if (a.dataset.do === 'deseo') {
            const w = { id: nuevoId('w'), rama: it.rama, tipo: it.tipo, titulo: it.titulo, tituloAlt: it.tituloAlt, portada: it.portada, generos: it.generos, anioObra: it.anioObra, horas: horasEstimadas({ ...it, partes: it.partes.map((p) => ({ ...p, vista: true })) }), precio: it.precioOriginal, comprado: false, orden: Math.max(0, ...D.deseos.map((x) => x.orden || 0)) + 1, fuente: it.fuente, creado: ahora() };
            fin(); guardarEn('deseos', w); aviso(`${w.titulo} está en la wishlist`);
            const loc = await traerImagen(w.portada, 480), ya = D.deseos.find((x) => x.id === w.id);
            if (ya && loc !== ya.portada) { ya.portada = loc; guardarEn('deseos', ya); }
          } else guardar(a.dataset.do === 'abrir');
        };
        hidratar(zona);
      }
      paso1(texto);
    },
  });
}
export function otraVez(id, dia) {
  const it = buscarItem(id); if (!it) return;
  if (it.pases.length === 1 && it.pases[0].nota == null && it.nota != null) it.pases[0].nota = it.nota;
  it.pases.push(nuevoPase({ inicio: dia || hoy(), horas: horasEstimadas(it) }));
  it.revisar = it.revisar.filter((r) => r !== 'repeticion');
  guardarItem(it); aviso(`Vez número ${it.pases.length} de ${it.titulo}. Ajusta la fecha en su historial.`);
}
