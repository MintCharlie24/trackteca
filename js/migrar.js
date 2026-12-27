// Convierte el data.json de MediaLog al formato de Trackteca. Función pura: nunca toca el original.
import { datosVacios, nuevoItem, nuevoPase, nuevaParte, nuevoId, norm, ahora } from './modelo.js';

const TIPO = { pelicula: 'pelicula', serie: 'serie', corto: 'corto', documental: 'documental', anime: 'anime' };
const PLATAFORMA = { appstore: 'App Store', webpage: 'Web', website: 'Web' };
const GENERO = { survival: 'Supervivencia', metroadvania: 'Metroidvania', sports: 'Deportes', driving: 'Conducción', racing: 'Carreras', simulation: 'Simulación', multiplayer: 'Multijugador', crimenes: 'Crimen', 'science fiction horror': 'Terror de ciencia ficción', platafromer: 'Plataformas', plataformer: 'Plataformas', plataformet: 'Plataformas', plataform: 'Plataformas', platformer: 'Plataformas', puzles: 'Puzle', puzzle: 'Puzle', aventure: 'Aventura', adventure: 'Aventura', aventuras: 'Aventura', action: 'Acción', suspenso: 'Suspense', horror: 'Terror', 'cine familiar': 'Familiar', 'cine romantico': 'Romance', 'cine historico': 'Histórico', 'cine belico': 'Bélico', 'cine musical': 'Musical', 'comedia musical': 'Musical', 'cine fantastico': 'Fantasía' };

const generos = (s) => {
  const out = [];
  for (const g of String(s || '').split(/[,/]/).map((x) => x.trim()).filter(Boolean)) { const v = GENERO[norm(g)] || g; if (!out.includes(v)) out.push(v); }
  return out;
};
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : null);

function estadoDe(r, hoy) {
  if (r.estado === 'Platinado') return ['platinado'];
  if (r.estado === 'Abandonado') return ['abandonado'];
  if (r.estado === 'Completado') return ['completado'];
  if (r.enCurso) return ['encurso'];
  if (r.estadoOriginal === 'Sin Fin') return ['sinfin'];
  if (r.estadoOriginal === 'Incompleto') return ['pausa', 'estado'];
  if (r.estadoOriginal === 'En Progreso') return ['encurso'];
  const reciente = r.fechaInicio && !r.fechaFin && (new Date(hoy) - new Date(r.fechaInicio)) / 864e5 < 120;
  return reciente ? ['encurso'] : ['encurso', 'estado'];
}

export function migrar(viejo, hoy = ahora()) {
  if (!viejo || !Array.isArray(viejo.log)) throw new Error('Este archivo no parece un data.json de MediaLog.');
  const d = datosVacios();
  const informe = { registros: viejo.log.length, fichas: 0, unidos: [], revisar: 0, deseos: 0 };
  const cfg = viejo.config || {};
  const RAMA = { GAMES: 'juegos', CINE: 'pantalla', LIBROS: 'lectura' };

  for (const [cat, rama] of Object.entries(RAMA)) {
    const c = cfg.criterios && cfg.criterios[cat];
    if (c && c.length) d.config.criterios[rama] = c.map((nombre, i) => ({ id: `${rama[0]}${i + 1}`, nombre }));
  }
  const nuevoDe = {}; // id antiguo -> ficha nueva
  const porClave = new Map();

  for (const r of viejo.log) {
    const rama = RAMA[r.categoria] || 'juegos';
    let tipo = rama === 'juegos' ? 'juego' : rama === 'lectura' ? ({ comic: 'comic', manga: 'manga' }[norm(r.plataforma)] || 'libro') : TIPO[norm(r.formato)] || 'pelicula';
    const revisar = [];
    // Ninguna película dura 4,5 horas: son series apuntadas como película. Se marca para confirmarlo.
    const larga = rama === 'pantalla' && tipo === 'pelicula' && r.horas >= 4.5;
    if (larga) tipo = 'serie';
    if (larga || (rama === 'pantalla' && !r.formato)) revisar.push('tipo');
    const [estado, dudoso] = estadoDe(r, hoy);
    if (dudoso) revisar.push(dudoso);

    // «Arcane (1,2)» → temporadas 1 y 2; «GOT (1,…,8)» → 1 a 8
    let titulo = r.titulo.trim().replace(/\s+/g, ' ');
    let nums = [];
    const m = titulo.match(/\s*\((\d{1,2}(?:\s*,\s*\d{1,2})*)\)\s*$/);
    if (m && (tipo === 'serie' || tipo === 'anime')) { nums = m[1].split(',').map(Number); titulo = titulo.slice(0, m.index).trim(); }
    else if (r.temporadas && rama === 'pantalla' && tipo !== 'pelicula') nums = Array.from({ length: Math.min(60, r.temporadas) }, (_, i) => i + 1);

    const criterios = {};
    (r.criterios || []).forEach((v, i) => { const c = d.config.criterios[rama][i]; if (c && num(v) != null) criterios[c.id] = v; });
    const pase = nuevoPase({ inicio: r.fechaInicio || null, fin: r.fechaFin || null, anio: num(r.anio), anioFin: num(r.anioFin) && r.anioFin !== r.anio ? r.anioFin : null, horas: num(r.horas) });
    const plat = r.plataforma ? PLATAFORMA[norm(r.plataforma)] || r.plataforma : null;
    const it = nuevoItem(tipo, {
      titulo, portada: r.portada || null, generos: generos(r.genero), saga: r.saga || null, plataforma: rama === 'juegos' ? plat : null, donde: r.donde || null,
      estado, nota: num(r.valoracion), usarMedia: !!r.notaAuto && Object.keys(criterios).length > 0, criterios,
      personajes: (r.personajesLista || []).filter((c) => c.nombre && c.nombre !== '…').map((c) => ({ id: c.id || nuevoId('c'), nombre: c.nombre, nota: num(c.nota), imagen: c.imagen || null })),
      precio: num(r.precio), precioOriginal: num(r.precioOriginal), logros: num(r.logros), repetiria: !!r.volveria, resena: r.notas || null,
      pases: [pase], partes: nums.map((n) => nuevaParte(n, { vista: true })), revisar, creado: r.creadoEn || hoy, mod: hoy,
      minutos: rama === 'pantalla' && ['pelicula', 'corto'].includes(tipo) && num(r.horas) && !revisar.includes('tipo') ? Math.round(r.horas * 60) : null,
    });
    it.antiguos = [r.id];

    // Tomos: «Akira: La autopista» y «Akira: La persecución» → una ficha Akira con dos tomos
    let clave = `${it.tipo}|${norm(titulo)}`;
    if (rama === 'lectura' && titulo.includes(':') && tipo !== 'libro') {
      const [serie, ...resto] = titulo.split(':');
      clave = `${it.tipo}|${norm(serie)}`;
      it.titulo = serie.trim(); it.saga = null;
      it.partes = [nuevaParte(1, { nombre: resto.join(':').trim(), vista: true, inicio: pase.inicio, fin: pase.fin, horas: pase.horas, portada: it.portada, nota: it.nota })];
      it.pases = []; it.nota = null;
    }

    const previo = porClave.get(clave);
    if (!previo) { porClave.set(clave, it); d.items.push(it); nuevoDe[r.id] = it; continue; }
    nuevoDe[r.id] = previo; previo.antiguos.push(r.id);
    if (rama === 'lectura') {
      previo.partes.push({ ...it.partes[0], n: previo.partes.length + 1 });
      informe.unidos.push(`${previo.titulo}: tomo ${previo.partes.length}`);
      continue;
    }
    // Repetición: se guarda la vez con su nota propia y no se pierde ningún dato.
    const conFecha = (x) => x.pases[0] && (x.pases[0].inicio || (x.pases[0].anio ? `${x.pases[0].anio}` : ''));
    if (previo.pases.length === 1 && previo.nota != null) previo.pases[0].nota = previo.nota;
    pase.nota = it.nota; previo.pases.push(pase);
    if (conFecha(it)) { previo.estado = it.estado; if (it.nota != null) { previo.nota = it.nota; previo.criterios = it.criterios; previo.usarMedia = it.usarMedia; } }
    if (previo.nota == null) previo.nota = it.nota;
    for (const k of ['saga', 'plataforma', 'donde', 'precio', 'precioOriginal', 'logros', 'resena', 'portada']) if (previo[k] == null) previo[k] = it[k];
    it.generos.forEach((g) => { if (!previo.generos.includes(g)) previo.generos.push(g); });
    previo.personajes.push(...it.personajes.filter((c) => !previo.personajes.some((p) => norm(p.nombre) === norm(c.nombre))));
    previo.revisar = [...new Set([...previo.revisar.filter((x) => x !== 'estado'), 'repeticion'])];
    informe.unidos.push(`${previo.titulo}: ${previo.pases.length} veces`);
  }

  for (const w of viejo.wishlist || []) {
    const rama = RAMA[w.categoria] || 'juegos';
    d.deseos.push({ id: nuevoId('w'), rama, tipo: rama === 'juegos' ? 'juego' : rama === 'lectura' ? 'libro' : 'pelicula', titulo: w.titulo, portada: w.portada || null, generos: [], anioObra: null, horas: num(w.horasEstimadas), precio: w.precio ? parseFloat(String(w.precio).replace(',', '.')) || null : null, comprado: !!w.comprado, orden: w.orden || 0, fuente: null, creado: hoy, mod: hoy });
  }
  const COL = { S: '#d9534f', A: '#e08e45', B: '#d9b945', C: '#7fae5a', D: '#4f8fbf' };
  for (const [cat, t] of Object.entries(cfg.tiers || {})) {
    const filas = Object.entries(t).map(([nombre, ids]) => ({ id: nuevoId('f'), nombre, color: COL[nombre] || '#7a8794', items: [...new Set(ids.map((i) => nuevoDe[i] && nuevoDe[i].id).filter(Boolean))] }));
    if (!filas.some((f) => f.items.length)) continue;
    const vistos = new Set(); // al unir repeticiones, cada ficha se queda en su primera fila
    filas.forEach((f) => { f.items = f.items.filter((i) => !vistos.has(i) && vistos.add(i)); });
    const nombre = { GAMES: 'Mis videojuegos', CINE: 'Mi cine', LIBROS: 'Mis lecturas' }[cat] || cat;
    d.tiers.push({ id: nuevoId('l'), nombre, rama: RAMA[cat] || 'todo', filas, creado: hoy, mod: hoy });
  }
  for (const [cat, n] of Object.entries(cfg.insigniasExtra || {})) if (n.articulos) d.config.niveles.titulos = [...new Set([...(d.config.niveles.titulos || []), ...n.articulos])];
  const suma = (lista, xs) => xs.forEach((x) => { if (x && !lista.includes(x)) lista.push(x); });
  suma(d.config.plataformas, d.items.map((i) => i.plataforma));
  suma(d.config.lugares, d.items.map((i) => i.donde));
  d.config.mod = hoy;
  informe.fichas = d.items.length; informe.deseos = d.deseos.length; informe.revisar = d.items.filter((i) => i.revisar.length).length;
  return { datos: d, informe };
}
