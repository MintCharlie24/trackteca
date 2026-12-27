// Modelo de datos de Trackteca. Sin acceso al navegador: se puede probar con Node.

export const RAMAS = {
  juegos: { nombre: 'Videojuegos', corto: 'Juegos', tipos: ['juego'], parte: null, hacer: 'jugar' },
  pantalla: { nombre: 'Pantalla', corto: 'Pantalla', tipos: ['pelicula', 'serie', 'anime', 'corto', 'documental'], parte: 'Temporada', partes: 'Temporadas', hacer: 'ver' },
  lectura: { nombre: 'Lectura', corto: 'Lectura', tipos: ['libro', 'comic', 'manga'], parte: 'Tomo', partes: 'Tomos', hacer: 'leer' },
};
export const TIPOS = {
  juego: { nombre: 'Videojuego', rama: 'juegos' },
  pelicula: { nombre: 'Película', rama: 'pantalla' },
  serie: { nombre: 'Serie', rama: 'pantalla' },
  anime: { nombre: 'Anime', rama: 'pantalla' },
  corto: { nombre: 'Corto', rama: 'pantalla' },
  documental: { nombre: 'Documental', rama: 'pantalla' },
  libro: { nombre: 'Libro', rama: 'lectura' },
  comic: { nombre: 'Cómic', rama: 'lectura' },
  manga: { nombre: 'Manga', rama: 'lectura' },
};
export const ESTADOS = {
  encurso: 'En curso',
  completado: 'Completado',
  platinado: 'Platinado',
  pausa: 'En pausa',
  abandonado: 'Abandonado',
  sinfin: 'Sin fin',
};
export const estadosDe = (rama) => Object.keys(ESTADOS).filter((e) => rama === 'juegos' || (e !== 'platinado' && e !== 'sinfin'));
export const terminado = (it) => it.estado === 'completado' || it.estado === 'platinado';
export const tienePartes = (tipo) => ['serie', 'anime', 'documental', 'comic', 'manga', 'libro'].includes(tipo);

// Minutos medios por página; solo se usan como estimación editable.
export const MIN_PAGINA = { libro: 1.7, comic: 0.35, manga: 0.2 };

const CRITERIOS = {
  juegos: ['Historia y Narrativa', 'Jugabilidad (Gameplay)', 'Diseño y variedad', 'Música y sonido', 'Personajes', 'Mundo y ambientación', 'Apartado artístico y visual', 'Impacto emocional', 'Ritmo y progresión', 'Experiencia global'],
  pantalla: ['Historia y guión', 'Personajes', 'Dirección y puesta en escena', 'Apartado visual y artístico', 'Música y sonido', 'Actuación', 'Ritmo y estructura', 'Ambientación y universo', 'Impacto emocional', 'Experiencia global'],
  lectura: ['Historia', 'Personajes', 'Escritura y estilo', 'Ambientación y construcción de mundo', 'Ritmo y estructura', 'Impacto emocional', 'Temática y profundidad', 'Experiencia global'],
};

export const ahora = () => new Date().toISOString();
let _n = 0;
export const nuevoId = (p = 'x') => `${p}${Date.now().toString(36)}${(_n++ % 1296).toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 6)}`;
export const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function criteriosIniciales() {
  const out = {};
  for (const r of Object.keys(RAMAS)) out[r] = CRITERIOS[r].map((nombre, i) => ({ id: `${r[0]}${i + 1}`, nombre }));
  return out;
}
export function datosVacios() {
  return {
    version: 1, items: [], deseos: [], tiers: [], borrados: {},
    config: {
      criterios: criteriosIniciales(),
      lugares: ['Cine', 'Netflix', 'Movistar+', 'Prime Video', 'Disney+', 'HBO Max', 'Otro'],
      plataformas: ['Steam', 'PS5', 'PS4', 'PS3', 'Switch', 'Xbox', 'PC', 'Móvil'],
      niveles: {}, claves: {}, mod: '',
    },
  };
}
export function nuevoPase(d = {}) { return { id: nuevoId('p'), inicio: null, fin: null, anio: null, anioFin: null, horas: null, nota: null, ...d }; }
export function nuevaParte(n, d = {}) { return { id: nuevoId('t'), n, nombre: null, vista: false, inicio: null, fin: null, horas: null, nota: null, episodios: null, paginas: null, minutos: null, portada: null, ...d }; }
export function nuevoItem(tipo, d = {}) {
  return {
    id: nuevoId('i'), rama: TIPOS[tipo].rama, tipo, titulo: '', tituloAlt: null, portada: null, fondo: null, generos: [], anioObra: null, sinopsis: null,
    creadores: [], saga: null, plataforma: null, donde: null, minutos: null, paginas: null, estado: 'completado', nota: null, usarMedia: false, criterios: {},
    personajes: [], precio: null, precioOriginal: null, logros: null, repetiria: false, resena: null, fuente: null, revisar: [], pases: [], partes: [],
    creado: ahora(), mod: ahora(), ...d,
  };
}

// ---------- Cálculos ----------
export const redondeo = (v, d = 1) => { const f = 10 ** d; return Math.round((v + Number.EPSILON) * f) / f; };
export function mediaCriterios(it, criterios) {
  const v = (criterios[it.rama] || []).map((c) => it.criterios[c.id]).filter((x) => typeof x === 'number');
  return v.length ? redondeo(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
export function notaDe(it, criterios) {
  if (it.usarMedia && criterios) { const m = mediaCriterios(it, criterios); if (m != null) return m; }
  return it.nota;
}
export function horasPartes(p) { return p.horas != null ? p.horas : 0; }
export function horasDe(it) {
  let h = 0;
  for (const p of it.pases) h += p.horas || 0;
  for (const p of it.partes) if (p.vista) h += horasPartes(p);
  return h;
}
// Cada vez que viste, jugaste o leíste algo (pases y temporadas/tomos con fecha u horas).
export function eventosDe(it) {
  const ev = it.pases.map((p, i) => ({ ...p, clase: 'pase', vez: i + 1 }));
  for (const p of it.partes) if (p.vista && (p.inicio || p.fin || p.horas)) ev.push({ ...p, anio: null, anioFin: null, clase: 'parte' });
  return ev;
}
const anioIso = (f) => (f ? +f.slice(0, 4) : null);
export const anioEvento = (e) => e.anio || anioIso(e.inicio) || anioIso(e.fin);
export function aniosDe(it) {
  const s = new Set();
  for (const e of eventosDe(it)) { const a = anioEvento(e); if (a) s.add(a); const b = anioIso(e.fin); if (b) s.add(b); }
  return [...s].sort();
}
// Fecha más reciente para ordenar (AAAA-MM-DD; un año suelto cuenta como su inicio).
export function ultimaFecha(it) {
  let m = '';
  for (const e of eventosDe(it)) { const f = e.fin || e.inicio || (e.anio ? `${e.anio}-00-00` : ''); if (f > m) m = f; }
  return m;
}
// Cuándo empezaste algo por primera vez. Sin día de inicio, manda el año apuntado antes que la fecha de fin.
export function primeraFecha(it) {
  let m = '9999';
  for (const e of eventosDe(it)) { const f = e.inicio || (e.anio && anioIso(e.fin) !== e.anio ? `${e.anio}-00-00` : e.fin) || ''; if (f && f < m) m = f; }
  return m === '9999' ? '' : m;
}
// Reparte las horas de un evento entre los meses que abarca. Devuelve [{ a, m (1-12 o null), h }].
export function repartirHoras(e, enCurso, hoy) {
  const h = e.horas || 0;
  if (!h) return [];
  const ini = e.inicio || (e.anioFin && e.anio ? `${e.anio}-01-01` : null);
  let fin = e.fin;
  if (!fin && enCurso && ini) fin = hoy;
  if (!fin && e.anioFin && ini && e.anioFin > +ini.slice(0, 4)) fin = `${e.anioFin}-12-31`;
  if (ini && fin && fin > ini) {
    const a = +ini.slice(0, 4), m = +ini.slice(5, 7), n = (+fin.slice(0, 4) - a) * 12 + (+fin.slice(5, 7) - m) + 1;
    return Array.from({ length: n }, (_, i) => { const k = m - 1 + i; return { a: a + Math.floor(k / 12), m: (k % 12) + 1, h: h / n }; });
  }
  const f = e.inicio || e.fin;
  if (f) return [{ a: +f.slice(0, 4), m: +f.slice(5, 7), h }];
  return e.anio ? [{ a: e.anio, m: null, h }] : [];
}

// ---------- Fusión entre dispositivos: gana lo más reciente, registro a registro ----------
export function fusionar(L, R, hoy = ahora()) {
  const borrados = { ...(R.borrados || {}) };
  for (const [k, v] of Object.entries(L.borrados || {})) if (!borrados[k] || borrados[k] < v) borrados[k] = v;
  const cambios = { bajados: 0, subidos: 0 };
  const out = { version: 1 };
  const vivos = new Set();
  for (const lista of ['items', 'deseos', 'tiers']) {
    const l = new Map((L[lista] || []).map((x) => [x.id, x])), r = new Map((R[lista] || []).map((x) => [x.id, x]));
    out[lista] = [];
    for (const id of new Set([...l.keys(), ...r.keys()])) {
      const a = l.get(id), b = r.get(id);
      const gana = a && b ? ((b.mod || '') > (a.mod || '') ? b : a) : a || b;
      const t = borrados[id];
      if (t && t >= (gana.mod || '')) { if (a) cambios.bajados++; if (b) cambios.subidos++; continue; }
      if (gana === b && (!a || a.mod !== b.mod)) cambios.bajados++;
      if (gana === a && (!b || a.mod !== b.mod)) cambios.subidos++;
      vivos.add(id); out[lista].push(gana);
    }
  }
  const lc = L.config || {}, rc = R.config || {};
  const remota = (rc.mod || '') > (lc.mod || '');
  if (remota) cambios.bajados++; else if ((lc.mod || '') > (rc.mod || '')) cambios.subidos++;
  out.config = remota ? rc : lc;
  const limite = new Date(new Date(hoy).getTime() - 365 * 864e5).toISOString();
  out.borrados = Object.fromEntries(Object.entries(borrados).filter(([k, v]) => !vivos.has(k) && v > limite));
  return { datos: out, cambios };
}
// Imágenes propias (guardadas en el repositorio) que usa un conjunto de datos.
export const esLocal = (p) => typeof p === 'string' && p.length > 0 && !/^(https?:|data:|blob:)/.test(p);
export function imagenesUsadas(d) {
  const s = new Set();
  const add = (p) => { if (esLocal(p)) s.add(p); };
  for (const it of d.items) { add(it.portada); add(it.fondo); it.personajes.forEach((c) => add(c.imagen)); it.partes.forEach((p) => add(p.portada)); }
  for (const w of d.deseos) { add(w.portada); add(w.fondo); }
  return s;
}
