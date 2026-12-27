// Catálogos externos. buscar() devuelve candidatos y detalle() los datos objetivos para la ficha.
//  Pantalla: TMDB (con clave) o Wikipedia + TVMaze (sin cuenta)   Juegos: Wikipedia/Wikidata + Steam (con intermediario)
//  Lectura: Open Library + AniList
import { norm } from './modelo.js';

let claves = {};
let pedir = (...a) => fetch(...a);
export function configurar(c, f) { claves = c || {}; if (f) pedir = f; }
export const hayTMDB = () => !!claves.tmdb;
export const hayPuente = () => !!(claves.puente && claves.puenteClave);

// Una petición tras otra por servidor, con pausa: Wikipedia y AniList cortan a quien va demasiado rápido.
const PAUSA = { 'en.wikipedia.org': 250, 'es.wikipedia.org': 250, 'www.wikidata.org': 200, 'graphql.anilist.co': 700 };
const turnos = {}, dormir = (ms) => new Promise((s) => setTimeout(s, ms));
function porTurno(host, f) {
  if (!PAUSA[host]) return f();
  const p = (turnos[host] || Promise.resolve()).then(f);
  turnos[host] = p.catch(() => {}).then(() => dormir(PAUSA[host]));
  return p;
}
// Wikimedia solo da 10 consultas por minuto a quien no se identifica y 200 a quien sí. El nombre es genérico a propósito.
const WIKIMEDIA = /\.(wikipedia|wikidata)\.org$/, QUIEN = { 'Api-User-Agent': 'Trackteca/1.0 (web app)' }, hasta = {};
let paciente = false;
export const modoPaciente = (v) => { paciente = v; }; // completar en serie espera lo que haga falta; el alta no te hace esperar
async function json(url, o = {}, intento = 0) {
  const host = new URL(url).host, grupo = WIKIMEDIA.test(host) ? 'wikimedia' : host, espera = (hasta[grupo] || 0) - Date.now();
  if (espera > 0) { if (!paciente && espera > 6000) throw new Error(`${host} pide esperar ${Math.ceil(espera / 1000)} segundos`); await dormir(espera); }
  const r = await porTurno(host, () => pedir(url, { ...o, headers: { ...(grupo === 'wikimedia' ? QUIEN : {}), ...o.headers }, signal: AbortSignal.timeout(15000) }));
  if ((r.status === 429 || r.status === 503) && intento < 3) {
    hasta[grupo] = Date.now() + Math.min(90, +r.headers.get('retry-after') || 1.5 * 2 ** intento) * 1000;
    return json(url, o, intento + 1);
  }
  if (!r.ok) { const e = new Error(`${host} respondió ${r.status}`); e.status = r.status; throw e; }
  return r.json();
}
const qs = (o) => new URLSearchParams(o).toString();
export function puente(ruta, params = {}) {
  return json(`${claves.puente.replace(/\/+$/, '')}${ruta}?${qs(params)}`, { headers: { 'X-Trackteca': claves.puenteClave } });
}
export const urlImagenPuente = (u) => (hayPuente() ? { url: `${claves.puente.replace(/\/+$/, '')}/img?${qs({ u })}`, headers: { 'X-Trackteca': claves.puenteClave } } : null);

// ---------- Utilidades ----------
const GENEROS = {
  action: 'Acción', adventure: 'Aventura', comedy: 'Comedia', drama: 'Drama', fantasy: 'Fantasía', horror: 'Terror', mystery: 'Misterio', romance: 'Romance', psychological: 'Psicológico', 'sci fi': 'Ciencia ficción', 'science fiction': 'Ciencia ficción', 'science-fiction': 'Ciencia ficción',
  'slice of life': 'Recuentos de la vida', sports: 'Deportes', supernatural: 'Sobrenatural', thriller: 'Suspense', suspenso: 'Suspense', crime: 'Crimen', music: 'Música', mecha: 'Mecha', 'mahou shoujo': 'Magical girl', family: 'Familiar', children: 'Infantil', history: 'Histórico', 'historical fiction': 'Histórico', war: 'Bélico', western: 'Wéstern', anime: 'Animación', animation: 'Animación', espionage: 'Espionaje', medical: 'Médico', legal: 'Judicial', nature: 'Naturaleza',
  'action adventure': ['Acción', 'Aventura'], 'accion y aventura': ['Acción', 'Aventura'], 'action & adventure': ['Acción', 'Aventura'], 'sci fi fantasy': ['Ciencia ficción', 'Fantasía'], 'war politics': ['Bélico', 'Política'], 'pelicula de tv': [], kids: 'Infantil', soap: 'Telenovela', talk: 'Entrevistas', news: 'Actualidad', historia: 'Histórico', belica: 'Bélico', crimen: 'Crimen', familia: 'Familiar',
  indie: 'Indie', casual: 'Casual', strategy: 'Estrategia', simulation: 'Simulación', racing: 'Carreras', rpg: 'Rol', 'free to play': [], 'early access': [], 'free to play ': [], 'massively multiplayer': 'Multijugador masivo', simuladores: 'Simulación', simulacion: 'Simulación', rol: 'Rol', 'acceso anticipado': [], 'graphic novels': 'Novela gráfica', 'comics graphic novels': 'Novela gráfica', poetry: 'Poesía', biography: 'Biografía', philosophy: 'Filosofía', dystopias: 'Distopía', fiction: [],
};
export function traducir(lista) {
  const out = [];
  for (const g of lista) { const t = GENEROS[norm(g)]; for (const x of t === undefined ? [g] : [].concat(t)) if (x && !out.includes(x)) out.push(x); }
  return out;
}
const latino = (s) => !!s && !/[^\u0000-\u024f\u1e00-\u1eff\u2000-\u206f\u2100-\u214f]/.test(s);
const anio = (s) => { const m = String(s || '').match(/\d{4}/); return m ? +m[0] : null; };
const ROMANOS = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9' };
const conCifras = (s) => norm(s).split(' ').map((p, i) => (i && ROMANOS[p]) || p).join(' ');
const cifras = (s) => (s.match(/\b\d{1,2}\b/g) || []).filter((n) => n !== '1').join();
export function parecido(a, b) {
  const x = conCifras(a), y = conCifras(b);
  if (!x || !y) return 0;
  if (x === y || x.replace(/ /g, '') === y.replace(/ /g, '')) return 1;
  const pares = (s) => { const m = new Map(); const t = ` ${s} `; for (let i = 0; i < t.length - 1; i++) { const k = t.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const p = pares(x), q = pares(y); let c = 0, n = 0;
  p.forEach((v, k) => { c += Math.min(v, q.get(k) || 0); n += v; }); q.forEach((v) => { n += v; });
  return ((2 * c) / n) * (cifras(x) === cifras(y) ? 1 : 0.75); // «Dune 2» no es «Dune»
}
// Título para mostrar: el original si se lee en alfabeto latino; si no, el inglés o el romanizado.
const tituloPreferido = (original, ingles, local) => (latino(original) ? original : ingles || local || original);
const alternativo = (titulo, ...otros) => otros.find((t) => t && norm(t) !== norm(titulo)) || null;

// ---------- TMDB ----------
const T = 'https://api.themoviedb.org/3';
const img = (p, t = 'w500') => (p ? `https://image.tmdb.org/t/p/${t}${p}` : null);
const tmdb = (ruta, p = {}) => {
  const largo = claves.tmdb.length > 60; // el token v4 va en cabecera; la clave v3, en la dirección
  return json(`${T}${ruta}?${qs({ language: 'es-ES', ...(largo ? {} : { api_key: claves.tmdb }), ...p })}`, largo ? { headers: { Authorization: `Bearer ${claves.tmdb}` } } : {});
};
export async function probarTMDB() { await tmdb('/configuration'); return true; }
async function tmdbBuscar(q, tipo) {
  const donde = tipo === 'serie' ? ['tv'] : ['pelicula', 'corto'].includes(tipo) ? ['movie'] : ['movie', 'tv'];
  const r = await Promise.all(donde.map((d) => tmdb(`/search/${d}`, { query: q, include_adult: 'false' })));
  return r.flatMap((x, i) => x.results.slice(0, 10).map((m, k) => {
    const tv = donde[i] === 'tv', original = tv ? m.original_name : m.original_title, local = tv ? m.name : m.title;
    const animado = (m.genre_ids || []).includes(16) && m.original_language === 'ja';
    return {
      fuente: tv ? 'tmdb-tv' : 'tmdb-peli', id: m.id, titulo: tituloPreferido(original, null, local), tituloAlt: alternativo(tituloPreferido(original, null, local), local, original),
      anio: anio(tv ? m.first_air_date : m.release_date), tipo: (m.genre_ids || []).includes(99) ? 'documental' : tv ? (animado ? 'anime' : 'serie') : 'pelicula', portada: img(m.poster_path, 'w185'), peso: Math.log10(1 + (m.vote_count || 0)) - k * 0.05,
    };
  }));
}
async function tmdbDetalle(c) {
  const tv = c.fuente === 'tmdb-tv';
  const d = await tmdb(`/${tv ? 'tv' : 'movie'}/${c.id}`, { append_to_response: 'credits,translations,images', include_image_language: 'en,es,null,ja,fr,it,de,ko,pt' });
  const original = tv ? d.original_name : d.original_title, local = tv ? d.name : d.title;
  const en = ((d.translations && d.translations.translations) || []).find((t) => t.iso_639_1 === 'en' && t.data && (t.data.name || t.data.title));
  const ingles = en ? en.data.name || en.data.title : d.original_language === 'en' ? original : null;
  const titulo = tituloPreferido(original, ingles, local);
  const posters = (d.images && d.images.posters) || [];
  const poster = posters.find((p) => p.iso_639_1 === d.original_language) || posters.find((p) => p.iso_639_1 === 'en');
  const equipo = (d.credits && d.credits.crew) || [];
  const minCap = tv ? (d.episode_run_time && d.episode_run_time[0]) || (d.last_episode_to_air && d.last_episode_to_air.runtime) || null : null;
  const minutos = tv ? minCap : d.runtime || null;
  const generos = traducir((d.genres || []).map((g) => g.name));
  return {
    titulo, tituloAlt: alternativo(titulo, local, ingles), anioObra: anio(tv ? d.first_air_date : d.release_date), sinopsis: d.overview || null, generos,
    tipo: !tv && minutos && minutos <= 40 ? 'corto' : c.tipo, minutos, saga: d.belongs_to_collection ? d.belongs_to_collection.name.replace(/\s*[-–]?\s*(\(?colecci[oó]n\)?|collection|saga)\s*$/i, '').replace(/^(colecci[oó]n|saga)\s+/i, '') : null,
    creadores: tv ? (d.created_by || []).map((x) => x.name) : equipo.filter((x) => x.job === 'Director').map((x) => x.name),
    portada: img(poster ? poster.file_path : d.poster_path), fondo: img(d.backdrop_path, 'w1280'), portadas: posters.slice(0, 18).map((p) => img(p.file_path)),
    reparto: ((d.credits && d.credits.cast) || []).slice(0, 24).map((p) => ({ nombre: p.character || p.name, actor: p.name, imagen: img(p.profile_path, 'w185') })),
    partes: tv ? (d.seasons || []).filter((s) => s.season_number > 0 && s.episode_count).map((s) => ({ n: s.season_number, nombre: /^(temporada|season)\s*\d+$/i.test(s.name) ? null : s.name, episodios: s.episode_count, minutos: minCap ? minCap * s.episode_count : null })) : [],
  };
}

// ---------- Wikipedia y Wikidata (sin cuenta) ----------
const CLASE = {
  juego: { re: /\b(video ?game|videojuego|puzzle game|platform game|computer game|mobile game)\b/i, pista: 'video game' },
  pantalla: { re: /\b(film|movie|television|tv|web) ?(series|serial|miniseries|special|program)?\b|\bminiseries\b|\banime\b|película|serie de/i, pista: 'film OR series' },
};
const NO = /\b(list of|soundtrack|video game series|film series|franchise|character|season|episode|director|actor|actress|company|developer|disambiguation|studio|festival|award|season \d|media)\b/i;
const wiki = (lang, p) => json(`https://${lang}.wikipedia.org/w/api.php?${qs({ format: 'json', formatversion: '2', origin: '*', ...p })}`);
const wdata = (p) => json(`https://www.wikidata.org/w/api.php?${qs({ format: 'json', origin: '*', ...p })}`);
const tipoTexto = (d) => (/short film|cortometraje/i.test(d) ? 'corto' : /documentary|documental/i.test(d) ? 'documental' : /anime|manga series/i.test(d) ? 'anime' : /series|serial|miniseries|serie|television|web/i.test(d) && !/television film/i.test(d) ? 'serie' : 'pelicula');
async function wikiBuscar(q, rama) {
  const cl = CLASE[rama === 'juegos' ? 'juego' : 'pantalla'];
  const paginas = (busca) => wiki('en', { action: 'query', generator: 'search', gsrsearch: busca, gsrlimit: '10', prop: 'pageimages|description|pageprops', piprop: 'thumbnail', pithumbsize: '400', pilicense: 'any', pilimit: '10', ppprop: 'wikibase_item' })
    .then((j) => ((j.query && j.query.pages) || []).sort((a, b) => a.index - b.index).map((p, i) => ({ qid: p.pageprops && p.pageprops.wikibase_item, titulo: p.title.replace(/\s*\([^)]*\)$/, ''), desc: p.description || '', thumb: p.thumbnail && p.thumbnail.source, i })));
  const etiquetas = wdata({ action: 'wbsearchentities', search: q, language: 'es', uselang: 'en', type: 'item', limit: '12' }).then((j) => (j.search || []).map((x, i) => ({ qid: x.id, titulo: (x.match && x.match.text) || x.label, oficial: x.label, desc: x.description || '', thumb: null, i })));
  const listas = await Promise.allSettled([paginas(`${q} ${cl.pista}`), etiquetas]);
  if (listas.every((l) => l.status === 'rejected')) throw listas[0].reason;
  const m = new Map();
  for (const x of listas.flatMap((l) => l.value || [])) {
    if (!x.qid || !cl.re.test(x.desc) || NO.test(x.desc.replace(/film series.*/, (s) => s)) || (rama !== 'juegos' && /video ?game/i.test(x.desc))) continue;
    const y = m.get(x.qid);
    if (y) { y.portada = y.portada || x.thumb; if (x.oficial) { y.tituloAlt = alternativo(y.titulo, x.titulo); } continue; }
    const t = x.oficial || x.titulo;
    m.set(x.qid, { fuente: 'wikidata', id: x.qid, titulo: t, tituloAlt: alternativo(t, x.titulo), anio: anio(x.desc), tipo: rama === 'juegos' ? 'juego' : tipoTexto(x.desc), portada: x.thumb || null, peso: 0.6 - x.i * 0.05 });
  }
  return [...m.values()];
}
const valores = (e, p) => ((e.claims && e.claims[p]) || []).filter((c) => c.rank !== 'deprecated').map((c) => c.mainsnak.datavalue && c.mainsnak.datavalue.value).filter(Boolean);
const etiqueta = (e, l = 'es') => (e && e.labels && ((e.labels[l] || e.labels.en || Object.values(e.labels)[0] || {}).value)) || null;
const limpiaGenero = (g) => { const x = g.replace(/^(videojuegos?|cine|pel[ií]culas?|series?|juegos?|programas?|televisi[oó]n)\s+(de\s+)?/i, '').replace(/\s+(video game|game|film|television series|televisiv[oa]|cinematogr[aá]fic[oa])$/i, '').trim(); return x ? x[0].toUpperCase() + x.slice(1) : null; };
async function wikiDetalle(c) {
  const e = (await wdata({ action: 'wbgetentities', ids: c.id, props: 'claims|labels|sitelinks', languages: 'es|en|mul', sitefilter: 'eswiki|enwiki' })).entities[c.id];
  const ids = (p, n) => valores(e, p).map((v) => v.id).slice(0, n);
  const crea = c.tipo === 'juego' ? ids('P178', 2) : ids('P57', 2).length ? ids('P57', 2) : ids('P170', 2);
  const gen = ids('P136', 5), saga = ids('P179', 1);
  const refs = [...new Set([...crea, ...gen, ...saga])];
  const n = refs.length ? (await wdata({ action: 'wbgetentities', ids: refs.join('|'), props: 'labels', languages: 'es|en|mul' })).entities : {};
  const lang = e.sitelinks && e.sitelinks.eswiki ? 'es' : 'en';
  let sinopsis = null, portada = null;
  const enl = e.sitelinks || {};
  await Promise.allSettled([
    enl[`${lang}wiki`] && wiki(lang, { action: 'query', titles: enl[`${lang}wiki`].title, prop: 'extracts', exintro: '1', explaintext: '1', exsentences: '3' }).then((j) => { sinopsis = j.query.pages[0].extract || null; }),
    enl.enwiki && wiki('en', { action: 'query', titles: enl.enwiki.title, prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '600', pilicense: 'any' }).then((j) => { const t = j.query.pages[0].thumbnail; portada = t && t.source; }),
  ]);
  const fechas = valores(e, 'P577').concat(valores(e, 'P580')).map((v) => anio(v.time)).filter(Boolean);
  const dur = valores(e, 'P2047')[0], min = dur ? { Q7727: 1, Q11574: 1 / 60, Q25235: 60 }[dur.unit.split('/').pop()] : null;
  const steam = valores(e, 'P1733')[0], temporadas = valores(e, 'P2437')[0], caps = valores(e, 'P1113')[0];
  const minutos = min ? Math.round(+dur.amount * min) : null, nt = temporadas ? +temporadas.amount : 0;
  const titulo = etiqueta(e, 'en') || c.titulo;
  const cara = steam ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steam}/library_600x900.jpg` : null;
  return {
    titulo, tituloAlt: alternativo(titulo, etiqueta(e, 'es')), anioObra: c.anio || (fechas.length ? Math.min(...fechas) : null), sinopsis, tipo: c.tipo,
    generos: traducir(gen.map((i) => limpiaGenero(etiqueta(n[i]) || '')).filter((g) => g && !/LGBT/i.test(g))), creadores: crea.map((i) => etiqueta(n[i])).filter(Boolean),
    saga: saga.length ? (etiqueta(n[saga[0]]) || '').replace(/\s*\([^)]*\)$/, '') : null, minutos, portada: cara || portada || c.portada, portadas: [cara, portada].filter(Boolean),
    fondo: steam ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${steam}/library_hero.jpg` : null, steam: steam ? +steam : null,
    partes: c.tipo !== 'juego' && nt > 0 && nt < 60 ? Array.from({ length: nt }, (_, i) => { const ep = nt === 1 && caps ? +caps.amount : null; return { n: i + 1, episodios: ep, minutos: ep && minutos ? ep * minutos : null }; }) : [],
  };
}

// ---------- Steam (a través del intermediario) ----------
async function steamBuscar(q) {
  const j = await puente('/steam/buscar', { q });
  return (j.items || []).slice(0, 8).map((x, i) => ({ fuente: 'steam', id: x.id, titulo: x.name, tituloAlt: null, anio: null, tipo: 'juego', portada: `https://cdn.cloudflare.steamstatic.com/steam/apps/${x.id}/library_600x900.jpg`, peso: 1 - i * 0.05 }));
}
async function steamDetalle(c) {
  const j = await puente('/steam/detalle', { id: c.id });
  const d = j[c.id] && j[c.id].data;
  if (!d) throw new Error('Steam no tiene ficha de este juego en tu región.');
  const cara = `https://cdn.cloudflare.steamstatic.com/steam/apps/${c.id}/library_600x900.jpg`;
  return {
    titulo: d.name, tituloAlt: null, tipo: 'juego', anioObra: anio(d.release_date && d.release_date.date), sinopsis: d.short_description ? d.short_description.replace(/&quot;/g, '"').replace(/&amp;/g, '&') : null, generos: traducir((d.genres || []).map((g) => g.description)),
    creadores: (d.developers || []).slice(0, 2), precioOriginal: d.is_free ? 0 : d.price_overview ? d.price_overview.initial / 100 : null, steam: c.id, portada: cara, portadas: [cara, d.header_image], fondo: `https://cdn.cloudflare.steamstatic.com/steam/apps/${c.id}/library_hero.jpg`, partes: [],
  };
}

// ---------- TVMaze (series, sin cuenta) ----------
async function mazeBuscar(q) {
  return (await json(`https://api.tvmaze.com/search/shows?${qs({ q })}`)).slice(0, 6).map(({ show: s }, i) => ({ fuente: 'tvmaze', id: s.id, titulo: s.name, tituloAlt: null, anio: anio(s.premiered), tipo: s.type === 'Documentary' ? 'documental' : s.type === 'Animation' && s.language === 'Japanese' ? 'anime' : 'serie', portada: s.image && s.image.medium, peso: 0.8 + (s.weight || 0) / 100 - i * 0.05 }));
}
async function mazeDetalle(c) {
  const d = await json(`https://api.tvmaze.com/shows/${c.id}?embed[]=episodes&embed[]=seasons`);
  const caps = d._embedded.episodes, creador = d.network || d.webChannel;
  return {
    titulo: d.name, tituloAlt: null, tipo: c.tipo, anioObra: anio(d.premiered), sinopsis: null, generos: traducir(d.genres || []), creadores: creador ? [creador.name] : [], minutos: d.averageRuntime || null, portada: d.image && d.image.original, fondo: null, portadas: d.image ? [d.image.original] : [],
    partes: d._embedded.seasons.map((s) => { const e = caps.filter((x) => x.season === s.number); return { n: s.number, nombre: s.name || null, episodios: e.length || s.episodeOrder, minutos: e.reduce((a, x) => a + (x.runtime || d.averageRuntime || 0), 0) || null }; }).filter((s) => s.episodios),
  };
}

// ---------- AniList (manga y anime, sin cuenta) ----------
const ani = (query, variables) => json('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query, variables }) });
async function aniBuscar(q, clase) {
  const j = await ani('query($q:String,$t:MediaType){Page(perPage:8){media(search:$q,type:$t,sort:SEARCH_MATCH){id format popularity startDate{year} title{romaji english} coverImage{large}}}}', { q, t: clase });
  return j.data.Page.media.filter((m) => m.format !== 'NOVEL' && m.format !== 'MUSIC').map((m, i) => ({ fuente: 'anilist', id: m.id, titulo: m.title.romaji, tituloAlt: alternativo(m.title.romaji, m.title.english), anio: m.startDate.year, tipo: clase === 'MANGA' ? 'manga' : 'anime', portada: m.coverImage.large, peso: Math.log10(1 + m.popularity) / 4 - i * 0.05 }));
}
async function aniDetalle(c) {
  const m = (await ani('query($id:Int){Media(id:$id){title{romaji english} volumes chapters episodes duration genres bannerImage startDate{year} coverImage{extraLarge} staff(perPage:4,sort:RELEVANCE){edges{role node{name{full}}}} characters(perPage:16,sort:[ROLE,RELEVANCE]){nodes{name{full} image{medium}}}}}', { id: c.id })).data.Media;
  const manga = c.tipo === 'manga';
  return {
    titulo: m.title.romaji, tituloAlt: alternativo(m.title.romaji, m.title.english), tipo: c.tipo, anioObra: m.startDate.year, sinopsis: null, generos: traducir(m.genres), minutos: m.duration, portada: m.coverImage.extraLarge, fondo: m.bannerImage, portadas: [m.coverImage.extraLarge],
    creadores: [...new Set(m.staff.edges.filter((e) => /story|art|creator|^director/i.test(e.role)).map((e) => e.node.name.full))].slice(0, 2), reparto: m.characters.nodes.map((p) => ({ nombre: p.name.full, imagen: p.image.medium })),
    partes: manga ? Array.from({ length: Math.min(m.volumes || 0, 200) }, (_, i) => ({ n: i + 1, paginas: 190 })) : m.episodes ? [{ n: 1, episodios: m.episodes, minutos: m.duration ? m.duration * m.episodes : null }] : [],
  };
}

// ---------- Open Library (libros y cómics, sin cuenta) ----------
async function libroBuscar(q, tipo) {
  const j = await json(`https://openlibrary.org/search.json?${qs({ q, limit: '10', lang: 'es', fields: 'key,title,author_name,first_publish_year,number_of_pages_median,cover_i,edition_count,subject,editions,editions.title,editions.language' })}`);
  return j.docs.map((d, i) => ({
    fuente: 'openlibrary', id: d.key, titulo: d.title.replace(/\s+/g, ' ').trim(), local: d.editions && d.editions.docs && d.editions.docs[0] ? d.editions.docs[0].title : null, tituloAlt: d.author_name ? d.author_name.slice(0, 2).join(', ') : null, anio: d.first_publish_year || null, tipo: tipo && tipo !== 'manga' ? tipo : (d.subject || []).some((s) => /comic|graphic novel/i.test(s)) ? 'comic' : 'libro',
    portada: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null, peso: Math.log10(1 + (d.edition_count || 0)) / 2 - i * 0.05, datos: { autores: d.author_name || [], paginas: d.number_of_pages_median || null, temas: d.subject || [], cover: d.cover_i },
  }));
}
async function libroDetalle(c) {
  const conocidos = traducir(c.datos.temas.filter((t) => GENEROS[norm(t)] !== undefined));
  const cara = c.datos.cover ? `https://covers.openlibrary.org/b/id/${c.datos.cover}-L.jpg` : null;
  return { titulo: c.titulo, tituloAlt: alternativo(c.titulo, c.local), tipo: c.tipo, anioObra: c.anio, sinopsis: null, generos: conocidos.slice(0, 5), creadores: c.datos.autores.slice(0, 2), paginas: c.datos.paginas, portada: cara, portadas: cara ? [cara] : [], fondo: null, partes: [] };
}

// ---------- Entrada común ----------
const cola = new Map();
export async function buscar(titulo, { rama, tipo } = {}) {
  const q = titulo.trim();
  if (q.length < 2) return { resultados: [], avisos: [] };
  const clave = `${rama}|${tipo}|${norm(q)}|${hayTMDB()}|${hayPuente()}`;
  if (cola.has(clave)) return cola.get(clave);
  const t = [];
  if (!rama || rama === 'juegos') { t.push(wikiBuscar(q, 'juegos')); if (hayPuente()) t.push(steamBuscar(q)); }
  if (!rama || rama === 'pantalla') {
    if (hayTMDB()) t.push(tmdbBuscar(q, tipo));
    else { t.push(wikiBuscar(q, 'pantalla')); if (!tipo || tipo !== 'pelicula') t.push(mazeBuscar(q)); if (tipo === 'anime') t.push(aniBuscar(q, 'ANIME')); }
  }
  if (!rama || rama === 'lectura') { if (tipo !== 'manga') t.push(libroBuscar(q, tipo)); if (!tipo || tipo === 'manga' || tipo === 'comic') t.push(aniBuscar(q, 'MANGA')); }
  const r = await Promise.allSettled(t);
  const avisos = r.filter((x) => x.status === 'rejected').map((x) => x.reason.message);
  const todos = r.flatMap((x) => x.value || []);
  todos.forEach((c) => { c.acierto = Math.max(parecido(q, c.titulo), parecido(q, c.fuente === 'openlibrary' ? c.local : c.tituloAlt)); c.valor = c.acierto * 4 + Math.min(1.5, c.peso) + (c.portada ? 0.3 : 0); });
  todos.sort((a, b) => b.valor - a.valor);
  const vistos = new Set(), resultados = [];
  for (const c of todos) {
    const k = `${norm(c.titulo)}|${c.tipo === 'juego' ? 'juego' : c.fuente === 'tvmaze' || c.fuente === 'wikidata' ? c.tipo + c.anio : c.tipo + c.id}`;
    if (vistos.has(k)) continue;
    vistos.add(k); resultados.push(c);
  }
  const salida = { resultados: resultados.slice(0, 14), avisos };
  if (!avisos.length) { cola.set(clave, salida); if (cola.size > 80) cola.delete(cola.keys().next().value); }
  return salida;
}
export async function detalle(c) {
  const f = { 'tmdb-tv': tmdbDetalle, 'tmdb-peli': tmdbDetalle, wikidata: wikiDetalle, steam: steamDetalle, tvmaze: mazeDetalle, anilist: aniDetalle, openlibrary: libroDetalle }[c.fuente];
  const d = await f(c);
  return { ...d, fuente: { cat: c.fuente, id: c.id, ...(d.steam ? { steam: d.steam } : {}) } };
}
