// Cálculos de estadísticas. Funciones puras.
import { eventosDe, repartirHoras, horasDe, notaDe, terminado, anioEvento, aniosDe, norm } from './modelo.js';
import { parecido } from './catalogo.js';

export const suma = (l) => l.reduce((a, b) => a + b, 0);
export const media = (l) => (l.length ? suma(l) / l.length : null);
export const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function agrupar(lista, claves, valor = () => 1) {
  const m = new Map();
  for (const x of lista) for (const k of [].concat(claves(x)).filter((v) => v != null && v !== '')) m.set(k, (m.get(k) || 0) + valor(x));
  return [...m].sort((a, b) => b[1] - a[1]);
}
export function mediaPor(lista, claves, nota, min = 2) {
  const m = new Map();
  for (const x of lista) { const n = nota(x); if (n != null) for (const k of [].concat(claves(x)).filter(Boolean)) { m.has(k) || m.set(k, []); m.get(k).push(n); } }
  const de = (q) => [...m].filter(([, v]) => v.length >= q).map(([k, v]) => [k, media(v), v.length]).sort((a, b) => b[1] - a[1]);
  const r = de(min); return r.length >= 3 ? r : de(1);
}
// Reparto mensual de horas de una lista de fichas: [{ a, m, h, it }]
export const tramos = (items, hoy) => items.flatMap((it) => eventosDe(it).flatMap((e) => repartirHoras(e, it.estado === 'encurso', hoy).map((t) => ({ ...t, it }))));
export function diasActivos(items) {
  const m = new Map(), s = (f) => f && m.set(f, (m.get(f) || 0) + 1);
  items.forEach((it) => eventosDe(it).forEach((e) => { s(e.inicio); if (e.fin !== e.inicio) s(e.fin); }));
  return m;
}
export function rachas(cuenta, hoy) {
  const d = [...cuenta.keys()].sort(); let mejor = 0, r = 0, previo = null;
  for (const f of d) { r = previo && dias(previo, f) === 1 ? r + 1 : 1; mejor = Math.max(mejor, r); previo = f; }
  return { mejor, actual: previo && dias(previo, hoy) <= 1 && dias(previo, hoy) >= 0 ? r : 0 };
}
const NIVELES = {
  horas: ['Tiempo total', ' h', [10, 50, 100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000]], titulos: ['Títulos registrados', '', [5, 10, 25, 50, 100, 200, 300, 500, 750, 1000]], completados: ['Completados', '', [1, 10, 25, 50, 100, 200, 300, 500, 750]],
  platinos: ['Platinos', '', [1, 3, 5, 10, 15, 25, 50]], racha: ['Racha más larga', ' días', [3, 7, 14, 30, 60, 100, 200, 365]], anios: ['Años activo', '', [1, 2, 3, 5, 7, 10, 15, 20]], perfectas: ['Dieces', '', [1, 3, 5, 10, 20, 35, 50]], valorados: ['Con nota', '', [10, 25, 50, 100, 200, 300, 500]],
  sagas: ['Sagas', '', [1, 5, 10, 25, 40, 60, 100]], generos: ['Géneros distintos', '', [5, 10, 20, 30, 50]], repeticiones: ['Repeticiones', '', [1, 3, 5, 10, 20, 35, 50]], temporadas: ['Temporadas vistas', '', [1, 10, 25, 50, 100, 200, 400]], tomos: ['Tomos leídos', '', [1, 5, 10, 25, 50, 100, 200]], resenas: ['Reseñas escritas', '', [1, 5, 10, 25, 50, 100]], personajes: ['Personajes guardados', '', [1, 10, 25, 50, 100, 200]],
};
export function insignias(items, config, hoy) {
  const n = (f) => items.filter(f).length, vistas = (r) => suma(items.filter((i) => i.rama === r).map((i) => i.partes.filter((p) => p.vista).length));
  const v = {
    horas: suma(items.map(horasDe)), titulos: items.length, completados: n(terminado), platinos: n((i) => i.estado === 'platinado'), racha: rachas(diasActivos(items), hoy).mejor, anios: new Set(items.flatMap(aniosDe)).size, perfectas: n((i) => notaDe(i, config.criterios) === 10), valorados: n((i) => notaDe(i, config.criterios) != null),
    sagas: new Set(items.map((i) => i.saga).filter(Boolean)).size, generos: new Set(items.flatMap((i) => i.generos)).size, repeticiones: suma(items.map((i) => Math.max(0, i.pases.length - 1))), temporadas: vistas('pantalla'), tomos: vistas('lectura'), resenas: n((i) => i.resena), personajes: suma(items.map((i) => i.personajes.length)),
  };
  return Object.entries(NIVELES).map(([id, [nombre, u, base]]) => {
    const propios = config.niveles[id] || [], niveles = [...new Set([...base, ...propios])].sort((a, b) => a - b), sig = niveles.find((x) => v[id] < x), hechos = niveles.filter((x) => v[id] >= x);
    const prev = hechos[hechos.length - 1] || 0;
    return { id, nombre, u, valor: v[id], niveles, propios, hechos: hechos.length, sig, progreso: sig ? (v[id] - prev) / (sig - prev) : 1 };
  });
}
export function resumenAnual(items, a, config, hoy) {
  const t = tramos(items, hoy).filter((x) => x.a === a), horas = new Map();
  t.forEach((x) => horas.set(x.it, (horas.get(x.it) || 0) + x.h));
  const activos = items.filter((i) => aniosDe(i).includes(a) || horas.has(i)), nt = (i) => notaDe(i, config.criterios);
  const hechos = activos.filter((i) => terminado(i) && eventosDe(i).some((e) => (e.fin ? +e.fin.slice(0, 4) : anioEvento(e)) === a));
  const mes = Array(12).fill(0); t.forEach((x) => { if (x.m) mes[x.m - 1] += x.h; });
  const cuenta = new Map([...diasActivos(items)].filter(([f]) => +f.slice(0, 4) === a));
  return {
    activos, hechos, horas: suma([...horas.values()]), porRama: ['juegos', 'pantalla', 'lectura'].map((r) => [r, activos.filter((i) => i.rama === r).length, suma([...horas].filter(([i]) => i.rama === r).map(([, h]) => h))]),
    mejores: activos.filter((i) => nt(i) != null).sort((x, y) => nt(y) - nt(x)).slice(0, 5), dedicados: [...horas].sort((x, y) => y[1] - x[1]).slice(0, 5), media: media(activos.map(nt).filter((n) => n != null)), genero: (agrupar(activos, (i) => i.generos)[0] || [])[0], mes, racha: rachas(cuenta, hoy).mejor,
  };
}

// Steam frente a tus fichas. Solo mira juegos de Steam o PC, nunca baja nada y recuerda la última lectura
// (it.steamHoras) para sumar únicamente lo jugado desde entonces: así conviven las horas de otra cuenta.
export function compararSteam(items, juegos) {
  const mios = items.filter((i) => i.rama === 'juegos'), usados = new Set(), r = { cambios: [], nuevos: [], conocidos: [], bases: [] };
  for (const s of juegos) {
    const h = Math.round((s.playtime_forever / 60) * 10) / 10, libres = mios.filter((i) => !usados.has(i.id));
    const it = libres.find((i) => i.fuente && (i.fuente.steam === s.appid || (i.fuente.cat === 'steam' && i.fuente.id === s.appid))) || libres.find((i) => norm(i.titulo) === norm(s.name) || parecido(i.titulo, s.name) > 0.94);
    if (!it) { if (h >= 1) r.nuevos.push({ s, h }); continue; }
    usados.add(it.id);
    if (it.plataforma && !/steam|^pc$/i.test(it.plataforma)) continue;
    r.conocidos.push([it, s.appid]);
    const antes = horasDe(it), suma = it.steamHoras == null ? h - antes : h - it.steamHoras;
    if (suma > 0.05) r.cambios.push({ it, steam: h, antes, h: Math.round((antes + suma) * 10) / 10 }); else if (it.steamHoras == null) r.bases.push({ it, steam: h });
  }
  r.nuevos.sort((a, b) => b.h - a.h);
  return r;
}
export const mejoraLogros = (it, p) => p > (it.logros ?? 0);
