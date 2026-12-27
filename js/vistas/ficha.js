import { D, buscarItem, guardarItem, borrar, traerImagen, guardarImagen } from '../estado.js';
import { RAMAS, TIPOS, ESTADOS, estadosDe, nuevoPase, nuevaParte, nuevoId, notaDe, mediaCriterios, horasDe, ultimaFecha, tienePartes } from '../modelo.js';
import { detalle } from '../catalogo.js';
import { aplicarDatos, horasParte, horasEstimadas } from '../aplicar.js';
import { html, poner, $, $$, ico, cara, nota, dur, cuando, fecha, numero, dialogo, aviso, opciones, acciones, hoy, hidratar } from '../ui.js';
import { buscador, otraVez } from './alta.js';
import { filtrarPor } from './biblioteca.js';

const DUDAS = {
  tipo: ['Comprueba si es película o serie', 'En MediaLog no tenía formato o duraba demasiado para ser una película.'],
  estado: ['Confirma el estado', 'En MediaLog estaba como «Sin Fin / En Progreso», que mezclaba varios casos.'],
  repeticion: ['¿De verdad la repetiste?', 'Había dos registros con este título. Los he unido como dos veces; si uno era un duplicado, borra esa vez del historial.'],
};
const v = (x) => (x == null ? '' : String(x).replace('.', ','));

export function elegirPortada(actuales, alElegir) {
  dialogo({
    titulo: 'Cambiar portada', cuerpo: html`${actuales.length ? html`<div class="caras">${actuales.map((u) => html`<button data-u="${u}" aria-label="Usar esta portada"><span class="cara"><img src="${u}" alt="" loading="lazy" referrerpolicy="no-referrer"></span></button>`)}</div>` : ''}<label class="campo"><span>Pegar la dirección de una imagen</span><input type="url" placeholder="https://"></label><div class="fila"><button class="b" data-arch>${ico('imagen')}Elegir un archivo</button><input type="file" accept="image/*" hidden><span class="sec peq">También puedes pegar una imagen copiada con Ctrl+V.</span></div>`,
    montar: (d, fin) => {
      const usa = async (p) => { fin(); try { const n = await p; if (n) alElegir(n); else throw new Error(); } catch { aviso('Esa imagen no se puede usar. Descárgala y elígela como archivo.', { mal: true }); } };
      d.addEventListener('click', (e) => { const b = e.target.closest('[data-u]'); if (b) usa(traerImagen(b.dataset.u, 480)); });
      $('[data-arch]', d).onclick = () => $('[type=file]', d).click();
      $('[type=file]', d).onchange = (e) => e.target.files[0] && usa(guardarImagen(e.target.files[0]));
      $('[type=url]', d).onchange = (e) => /^https:\/\//.test(e.target.value) && usa(traerImagen(e.target.value, 480));
      d.addEventListener('paste', (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); usa(guardarImagen(f)); } });
    },
  });
}

export function montar(el, [id]) {
  let it = buscarItem(id), datosCat = null, abiertos = new Set();
  if (!it) { poner(el, html`<div class="vacio"><h2>Esta ficha ya no existe</h2><a class="b" href="#/biblioteca">Ir a la biblioteca</a></div>`); return {}; }
  const crit = () => D.config.criterios[it.rama];
  const catalogo = async () => { if (!datosCat && it.fuente) datosCat = await detalle({ fuente: it.fuente.cat, id: it.fuente.id, tipo: it.tipo, titulo: it.titulo, anio: it.anioObra, datos: { autores: it.creadores, temas: [] } }).catch(() => null); return datosCat; };

  function pintar() {
    const R = RAMAS[it.rama], n = notaDe(it, D.config.criterios), media = mediaCriterios(it, D.config.criterios), uf = ultimaFecha(it);
    const campo = (k, t, extra = '') => html`<label class="campo"><span>${t}</span><input data-c="${k}" value="${v(it[k])}" ${extra}></label>`;
    const numCampo = (k, t) => campo(k, t, html`data-num inputmode="decimal"`);
    poner(el, html`<div class="hero">
      <div class="fondo ${it.fondo ? '' : 'dif'}">${it.fondo ? html`<img src="${it.fondo}" alt="" referrerpolicy="no-referrer">` : it.portada ? html`<span data-img="${it.portada}"></span>` : ''}</div>
      <div class="hero-c"><button class="b" style="width:fit-content;background:color-mix(in srgb, var(--f0) 70%, transparent)" data-do="volver">${ico('izq')}Volver</button>
      <div class="hero-d"><button class="cara-b" data-do="portada">${cara(it)}<em>Cambiar portada</em></button><div><h1>${it.titulo}</h1>${it.tituloAlt ? html`<p class="alt">${it.tituloAlt}</p>` : ''}
      <p class="meta"><span class="tipo r-${it.rama}">${TIPOS[it.tipo].nombre}</span>${[it.anioObra, it.creadores.join(', '), it.minutos && !it.partes.length ? dur(it.minutos / 60) : null, it.paginas ? `${it.paginas} páginas` : null].filter(Boolean).map((x) => html`<span>${x}</span>`)}</p></div></div></div></div>
    <div class="accion"><div><label class="campo"><select data-c="estado" aria-label="Estado">${opciones(estadosDe(it.rama).map((e) => [e, ESTADOS[e]]), it.estado)}</select></label>
      <div class="dato"><span>Nota</span><b>${nota(n)}</b></div><div class="dato"><span>Tiempo</span><b>${dur(horasDe(it))}</b></div>${uf ? html`<div class="dato"><span>Última vez</span><b>${uf.endsWith('-00') ? uf.slice(0, 4) : fecha(uf)}</b></div>` : ''}${it.logros != null ? html`<div class="dato"><span>Logros</span><b>${v(it.logros)} %</b></div>` : ''}${it.precio && horasDe(it) ? html`<div class="dato"><span>Por hora</span><b>${v(Math.round((it.precio / horasDe(it)) * 100) / 100)} €</b></div>` : ''}
      <div class="fin"><button class="b" data-do="vez">${ico('repetir')}Otra vez</button><button class="b" data-do="buscar">${ico('buscar')}${it.fuente ? 'Cambiar datos' : 'Traer datos'}</button><button class="b-ico" data-do="borrar" aria-label="Eliminar ficha">${ico('papelera')}</button></div></div></div>
    <div class="ficha"><div>
      ${it.revisar.map((r) => DUDAS[r] && html`<div class="franja">${ico('aviso')}<p><b>${DUDAS[r][0]}.</b> ${DUDAS[r][1]}</p><button class="b" data-do="vale" data-r="${r}">Está bien</button></div>`)}
      <section><h2>Valoración</h2><div class="nota-g"><input type="text" inputmode="decimal" data-nota value="${n == null ? '' : v(n)}" placeholder="–" aria-label="Nota de 0 a 10" ${it.usarMedia ? html`readonly` : ''}><div><input type="range" min="0" max="10" step="0.1" data-notar value="${n ?? 5}" aria-label="Nota" ${it.usarMedia ? html`disabled` : ''}><label class="check"><input type="checkbox" data-do="media" ${it.usarMedia ? html`checked` : ''}> Usar la media de los criterios${media != null ? html` <b>(${nota(media)})</b>` : ''}</label></div></div>
        <details ${Object.keys(it.criterios).length || abiertos.has('crit') ? html`open` : ''} data-ab="crit" style="margin-top:14px"><summary class="b-liso" style="cursor:pointer">Criterios</summary><div class="crit">${crit().map((c) => { const x = it.criterios[c.id]; return html`<label class="${x == null ? 'sin' : ''}"><span>${c.nombre}</span><input type="range" min="0" max="10" step="0.5" value="${x ?? 5}" data-crit="${c.id}"><output>${x == null ? '–' : v(x)}</output></label>`; })}</div>${Object.keys(it.criterios).length ? html`<button class="b-liso" data-do="sincrit">Borrar los criterios de esta ficha</button>` : ''}</details></section>
      ${tienePartes(it.tipo) ? html`<section><h2>${R.partes}<span class="fila">${it.partes.some((p) => !p.vista) && it.partes.length > 1 ? html`<button class="b-liso" data-do="todas">Marcar todas</button>` : ''}<button class="b-liso" data-do="parte">Añadir ${R.parte.toLowerCase()}</button></span></h2><div class="pases">${it.partes.map((p) => html`<details class="pase ${p.vista ? '' : 'no'}" data-ab="${p.id}" ${abiertos.has(p.id) ? html`open` : ''}><summary><span class="n"><input type="checkbox" data-vista="${p.id}" ${p.vista ? html`checked` : ''} aria-label="${R.parte} ${p.n} vista"><span>${R.parte} ${p.n}${p.nombre ? html` <span class="sec">${p.nombre}</span>` : ''}</span></span><span class="sec peq">${p.vista ? (p.fin || p.inicio ? cuando(p) : 'Vista') : [p.episodios && `${p.episodios} episodios`, p.paginas && `${p.paginas} pág.`].filter(Boolean).join(' · ')}</span><b class="num">${p.nota != null ? nota(p.nota) : ''}</b></summary><div class="ed" data-parte="${p.id}"><div class="rej2"><label class="campo"><span>Inicio</span><input type="date" data-k="inicio" value="${p.inicio}"></label><label class="campo"><span>Fin</span><input type="date" data-k="fin" value="${p.fin}"></label><label class="campo"><span>Horas</span><input data-k="horas" data-num inputmode="decimal" value="${v(p.horas)}"></label><label class="campo"><span>Nota</span><input data-k="nota" data-num="10" inputmode="decimal" value="${v(p.nota)}"></label><label class="campo"><span>Nombre</span><input data-k="nombre" value="${p.nombre}"></label><label class="campo"><span>${it.rama === 'lectura' ? 'Páginas' : 'Episodios'}</span><input data-k="${it.rama === 'lectura' ? 'paginas' : 'episodios'}" data-num inputmode="numeric" value="${v(it.rama === 'lectura' ? p.paginas : p.episodios)}"></label></div><button class="b-liso" data-do="quitarparte" data-id="${p.id}">Quitar</button></div></details>`)}</div>${it.partes.length ? '' : html`<p class="sec">Sin ${R.partes.toLowerCase()} apuntadas.</p>`}</section>` : ''}
      <section><h2>Historial<button class="b-liso" data-do="vez">Añadir vez</button></h2><div class="pases">${it.pases.map((p, i) => html`<details class="pase" data-ab="${p.id}" ${abiertos.has(p.id) ? html`open` : ''}><summary><span>${it.pases.length > 1 ? html`<b>${i + 1}.ª vez</b> · ` : ''}${cuando(p)}</span><span class="sec">${dur(p.horas)}</span><b class="num">${p.nota != null ? nota(p.nota) : ''}</b></summary><div class="ed" data-pase="${p.id}"><div class="rej2"><label class="campo"><span>Inicio</span><input type="date" data-k="inicio" value="${p.inicio}"></label><label class="campo"><span>Fin</span><input type="date" data-k="fin" value="${p.fin}"></label><label class="campo"><span>Año (si no sabes el día)</span><input data-k="anio" data-num inputmode="numeric" value="${v(p.anio)}"></label><label class="campo"><span>Hasta el año</span><input data-k="anioFin" data-num inputmode="numeric" value="${v(p.anioFin)}"></label><label class="campo"><span>Horas</span><input data-k="horas" data-num inputmode="decimal" value="${v(p.horas)}"></label>${it.pases.length > 1 ? html`<label class="campo"><span>Nota de esta vez</span><input data-k="nota" data-num="10" inputmode="decimal" value="${v(p.nota)}"></label>` : ''}</div><div class="fila"><button class="b-liso" data-do="findhoy" data-id="${p.id}">Terminada hoy</button><button class="b-liso" data-do="quitarpase" data-id="${p.id}">Quitar</button></div></div></details>`)}</div>${it.pases.length ? '' : html`<p class="sec">${it.partes.some((p) => p.vista) ? `Las fechas están en cada ${R.parte.toLowerCase()}. Añade una vez si la has repetido entera.` : 'Todavía no hay fechas.'}</p>`}</section>
      <section><h2>Personajes<button class="b-liso" data-do="personaje">Añadir</button></h2>${it.personajes.length ? html`<div class="pers">${it.personajes.map((c) => html`<button class="per" data-do="personaje" data-id="${c.id}">${cara({ titulo: c.nombre, portada: c.imagen, rama: it.rama })}<b>${c.nombre}</b><span class="n">${c.nota != null ? nota(c.nota) : ''}</span></button>`)}</div>` : html`<p class="sec">Guarda aquí tus personajes favoritos con su nota.</p>`}</section>
      <section><h2>Reseña</h2><textarea data-c="resena" placeholder="Lo que quieras recordar" aria-label="Reseña">${it.resena}</textarea></section>
    </div><aside class="lado">
      ${it.sinopsis ? html`<p class="sec">${it.sinopsis}</p>` : ''}
      <div class="campo"><span>Géneros</span><div class="chips">${it.generos.map((g) => html`<button class="chip" data-do="sing" data-g="${g}" aria-label="Quitar ${g}">${g}${ico('cerrar')}</button>`)}<input data-genero list="lg" placeholder="Añadir" aria-label="Añadir género"></div><datalist id="lg">${[...new Set(D.items.filter((x) => x.rama === it.rama).flatMap((x) => x.generos))].sort().map((g) => html`<option>${g}</option>`)}</datalist></div>
      <label class="campo"><span>Tipo</span><select data-c="tipo">${opciones(R.tipos.map((t) => [t, TIPOS[t].nombre]), it.tipo)}</select></label>
      <label class="campo"><span>Saga</span><input data-c="saga" list="ls" value="${it.saga}"></label><datalist id="ls">${[...new Set(D.items.map((x) => x.saga).filter(Boolean))].sort().map((g) => html`<option>${g}</option>`)}</datalist>
      ${it.saga && D.items.filter((x) => x.saga === it.saga).length > 1 ? html`<button class="b-liso" data-do="saga">Ver los ${D.items.filter((x) => x.saga === it.saga).length} títulos de la saga</button>` : ''}
      ${it.rama === 'juegos' ? html`<label class="campo"><span>Plataforma</span><select data-c="plataforma">${opciones(D.config.plataformas, it.plataforma, '—')}</select></label>` : it.rama === 'pantalla' ? html`<label class="campo"><span>Dónde la viste</span><select data-c="donde">${opciones(D.config.lugares, it.donde, '—')}</select></label>` : ''}
      <div class="rej2">${numCampo('precio', 'Pagado (€)')}${numCampo('precioOriginal', 'Precio normal (€)')}${it.rama === 'juegos' ? numCampo('logros', 'Logros (%)') : ''}${numCampo('anioObra', 'Año de la obra')}${it.rama === 'pantalla' ? numCampo('minutos', 'Minutos') : it.rama === 'lectura' ? numCampo('paginas', 'Páginas') : ''}</div>
      <label class="check"><input type="checkbox" data-c="repetiria" ${it.repetiria ? html`checked` : ''}> La repetiría</label>
      ${campo('titulo', 'Título')}${campo('tituloAlt', 'Otro título')}<label class="campo"><span>${it.rama === 'juegos' ? 'Estudio' : it.rama === 'lectura' ? 'Autoría' : 'Dirección o creación'}</span><input data-c="creadores" value="${it.creadores.join(', ')}"></label>
    </aside></div>`);
    const f = $('.hero .fondo img', el); if (f) f.onerror = () => { f.remove(); };
    document.title = `${it.titulo} · Trackteca`;
  }
  const guardar = (repinta = true) => { guardarItem(it, 'propio'); if (repinta) { const y = scrollY; pintar(); scrollTo(0, y); } };
  const recordar = () => { abiertos = new Set($$('[data-ab][open]', el).map((x) => x.dataset.ab)); };

  acciones(el, 'click', {
    volver: () => (history.length > 1 ? history.back() : (location.hash = '#/biblioteca')),
    portada: async () => { const d = await catalogo(); elegirPortada([...new Set((d && d.portadas) || [])], (p) => { it.portada = p; guardar(); }); },
    vez: () => { otraVez(it.id); it = buscarItem(id); recordar(); abiertos.add(it.pases[it.pases.length - 1].id); pintar(); },
    buscar: () => dialogo({ titulo: 'Traer datos del catálogo', cuerpo: html`<div data-zona style="display:grid;gap:14px"></div>`, montar: (d, fin) => buscador($('[data-zona]', d), {
      texto: it.titulo.replace(/\s*\([^)]*\)\s*$/, ''), rama: it.rama, fijo: true,
      elegir: async (c) => { poner($('[data-zona]', d), html`<div class="carga"></div><p class="sec">Trayendo los datos…</p>`); try { datosCat = await detalle(c); aplicarDatos(it, datosCat); it.portada = await traerImagen(it.portada, 480); fin(); guardar(); aviso('Datos actualizados. Tu nota, fechas y reseña no han cambiado.'); } catch (e) { fin(); aviso(`No se han podido traer los datos: ${e.message}`, { mal: true }); } },
    }) }),
    borrar: () => { const des = borrar('items', it.id); location.hash = '#/biblioteca'; aviso(`${it.titulo} eliminada`, { accion: 'Deshacer', hacer: des }); },
    vale: (b) => { it.revisar = it.revisar.filter((r) => r !== b.dataset.r); guardar(); },
    media: () => { if (!it.usarMedia && mediaCriterios(it, D.config.criterios) == null) { aviso('Puntúa antes algún criterio.'); abiertos.add('crit'); pintar(); return; } if (it.usarMedia) it.nota = mediaCriterios(it, D.config.criterios) ?? it.nota; it.usarMedia = !it.usarMedia; recordar(); guardar(); },
    sincrit: () => { it.criterios = {}; it.usarMedia = false; guardar(); },
    parte: () => { const p = nuevaParte(Math.max(0, ...it.partes.map((x) => x.n)) + 1); it.partes.push(p); recordar(); abiertos.add(p.id); guardar(); },
    todas: () => { it.partes.forEach((p) => { p.vista = true; }); recordar(); guardar(); },
    quitarparte: (b) => { it.partes = it.partes.filter((p) => p.id !== b.dataset.id); recordar(); guardar(); }, quitarpase: (b) => { it.pases = it.pases.filter((p) => p.id !== b.dataset.id); it.revisar = it.revisar.filter((r) => r !== 'repeticion'); recordar(); guardar(); },
    findhoy: (b) => { const p = it.pases.find((x) => x.id === b.dataset.id); p.fin = hoy(); if (it.estado === 'encurso' || it.estado === 'pausa') it.estado = 'completado'; if (p.horas == null) p.horas = horasEstimadas(it); recordar(); guardar(); },
    sing: (b) => { it.generos = it.generos.filter((g) => g !== b.dataset.g); recordar(); guardar(); }, saga: () => filtrarPor('saga', it.saga), personaje: (b) => editarPersonaje(b.dataset.id),
  });
  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.crit) { t.parentElement.classList.remove('sin'); t.nextElementSibling.textContent = v(t.value); }
    if (t.dataset.notar !== undefined) $('[data-nota]', el).value = v(t.value);
  });
  el.addEventListener('change', (e) => {
    const t = e.target, val = t.type === 'checkbox' ? t.checked : t.value.trim();
    const num = (x) => (x.dataset.num === undefined ? val || null : numero(val, 0, +x.dataset.num || Infinity));
    recordar();
    if (t.dataset.do) return;
    if (t.dataset.crit) { it.criterios[t.dataset.crit] = +t.value; if (it.usarMedia) it.nota = mediaCriterios(it, D.config.criterios); } else if (t.dataset.nota !== undefined || t.dataset.notar !== undefined) it.nota = numero(val, 0, 10);
    else if (t.dataset.vista) { const p = it.partes.find((x) => x.id === t.dataset.vista); p.vista = t.checked; if (p.vista && !p.fin && !it.pases.some((x) => x.horas)) { p.fin = hoy(); p.horas ??= horasParte(it, p); } if (p.vista && it.partes.every((x) => x.vista) && it.estado === 'encurso') aviso(`¿${it.titulo} terminada?`, { accion: 'Marcar completada', hacer: () => { it.estado = 'completado'; guardar(); } }); } else if (t.dataset.genero !== undefined) { if (val && !it.generos.includes(val)) it.generos.push(val); } else if (t.dataset.k) {
      const g = t.closest('[data-pase],[data-parte]'), p = g.dataset.pase ? it.pases.find((x) => x.id === g.dataset.pase) : it.partes.find((x) => x.id === g.dataset.parte), k = t.dataset.k, nuevo = num(t);
      if ((k === 'fin' && nuevo && p.inicio && nuevo < p.inicio) || (k === 'inicio' && nuevo && p.fin && nuevo > p.fin)) { aviso('El fin no puede ser anterior al inicio.', { mal: true }); t.value = p[k] || ''; return; }
      p[k] = nuevo; if (g.dataset.parte && (k === 'fin' || k === 'horas') && nuevo) p.vista = true;
    } else if (t.dataset.c) {
      const k = t.dataset.c;
      if (k === 'titulo' && !val) { t.value = it.titulo; return; }
      it[k] = k === 'creadores' ? val.split(',').map((s) => s.trim()).filter(Boolean) : t.type === 'checkbox' ? val : num(t);
      if (k === 'logros' && it.logros > 100) it.logros = 100;
      if (k === 'estado' || k === 'tipo') it.revisar = it.revisar.filter((r) => r !== k);
      if (k === 'resena') { guardar(false); return; }
    } else return;
    // Se repinta tras el evento para no perder el foco si estás pasando al campo siguiente.
    const sig = () => { const a = document.activeElement; if (el.contains(a) && a.matches('input:not([type=checkbox],[type=range]),textarea,select') && a !== t) { guardar(false); a.addEventListener('blur', () => { recordar(); setTimeout(() => el.isConnected && !el.contains(document.activeElement) && pintar(), 50); }, { once: true }); } else guardar(); };
    setTimeout(sig, 0);
  });

  function editarPersonaje(pid) {
    const c = it.personajes.find((x) => x.id === pid) || { id: nuevoId('c'), nombre: '', nota: null, imagen: null };
    let imagen = c.imagen;
    dialogo({
      titulo: pid ? c.nombre : 'Añadir personaje',
      cuerpo: html`<div data-rep></div><div class="alta2"><button class="cara-b" data-foto>${cara({ titulo: c.nombre || 'Foto', portada: imagen, rama: it.rama })}<em>Cambiar</em></button><div class="der"><label class="campo"><span>Nombre</span><input name="nombre" value="${c.nombre}"></label><label class="campo"><span>Nota (0 a 10)</span><input name="nota" inputmode="decimal" value="${v(c.nota)}"></label></div></div>`,
      pie: html`${pid ? html`<button class="b b-mal" data-fuera>Quitar</button>` : ''}<button class="b-ac" data-ok>Guardar</button>`,
      montar: async (d, fin) => {
        const foto = () => { const z = $('[data-foto] .cara', d); z.outerHTML = String(cara({ titulo: $('[name=nombre]', d).value || 'Foto', portada: imagen, rama: it.rama })); hidratar(d); };
        $('[data-foto]', d).onclick = () => elegirPortada([], (p) => { imagen = p; foto(); });
        $('[data-ok]', d).onclick = () => { const nombre = $('[name=nombre]', d).value.trim(); if (!nombre) { $('[name=nombre]', d).focus(); return; } Object.assign(c, { nombre, nota: numero($('[name=nota]', d).value, 0, 10), imagen }); if (!it.personajes.includes(c)) it.personajes.push(c); fin(); recordar(); guardar(); };
        const q = $('[data-fuera]', d); if (q) q.onclick = () => { it.personajes = it.personajes.filter((x) => x !== c); fin(); recordar(); guardar(); };
        if (pid) return;
        const cat = await catalogo(), r = (cat && cat.reparto) || [];
        if (r.length && d.isConnected) { poner($('[data-rep]', d), html`<div class="caras" style="max-height:290px;overflow:auto">${r.map((x, i) => html`<button data-p="${i}"><span class="cara" style="aspect-ratio:1">${x.imagen ? html`<img src="${x.imagen}" alt="" loading="lazy">` : ''}</span><span class="peq">${x.nombre}</span></button>`)}</div>`); $('[data-rep]', d).onclick = async (e) => { const b = e.target.closest('[data-p]'); if (!b) return; const x = r[+b.dataset.p]; $('[name=nombre]', d).value = x.nombre; $('[name=nota]', d).focus(); imagen = await traerImagen(x.imagen, 240); foto(); }; }
      },
    });
  }
  pintar();
  return { refrescar: (m) => { if (m === 'propio') return; const x = buscarItem(id); if (!x) return; it = x; if (!el.contains(document.activeElement) || document.activeElement === document.body) { recordar(); pintar(); } } };
}
