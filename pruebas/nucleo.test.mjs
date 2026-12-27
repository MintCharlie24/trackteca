// node --test pruebas/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { migrar } from '../js/migrar.js';
import { datosVacios, nuevoItem, nuevoPase, fusionar, horasDe, repartirHoras, mediaCriterios, aniosDe } from '../js/modelo.js';
import { crearGitHub } from '../js/github.js';

const viejo = {
  categorias: ['GAMES', 'CINE', 'LIBROS'],
  log: [
    { id: 'g1', categoria: 'GAMES', titulo: 'Portal', plataforma: 'Steam', estado: 'Sin Fin / En Progreso', estadoOriginal: 'Incompleto', anio: 2019, valoracion: 7.9, genero: 'Plataformer, Puzzle/Adventure' },
    { id: 'g2', categoria: 'GAMES', titulo: 'Portal', plataforma: 'Steam', estado: 'Completado', anio: 2026, fechaInicio: '2026-09-23', fechaFin: '2026-09-25', horas: 2.6, valoracion: 4.8, notaAuto: true, criterios: [4, 6] },
    { id: 'g3', categoria: 'GAMES', titulo: 'Islanders', plataforma: 'Appstore', estado: 'Sin Fin / En Progreso', estadoOriginal: 'Sin Fin', horas: 10 },
    { id: 'c1', categoria: 'CINE', titulo: 'Arcane (1,2)', formato: 'Serie', estado: 'Completado', horas: 15, temporadas: 2 },
    { id: 'c2', categoria: 'CINE', titulo: '1899', formato: 'Pelicula', estado: 'Completado', horas: 8 },
    { id: 'c3', categoria: 'CINE', titulo: 'The mist', formato: 'Pelicula', estado: 'Completado', horas: 2 },
    { id: 'c4', categoria: 'CINE', titulo: 'The Mist', formato: 'Serie', estado: 'Completado' },
    { id: 'l1', categoria: 'LIBROS', titulo: 'Akira: La autopista', plataforma: 'Cómic', estado: 'Completado', horas: 0.4, fechaFin: '2026-12-21', saga: 'Akira' },
    { id: 'l2', categoria: 'LIBROS', titulo: 'Akira: La persecución', plataforma: 'Cómic', estado: 'Completado', horas: 0.3, fechaFin: '2026-12-23' },
  ],
  wishlist: [{ id: 'w1', categoria: 'GAMES', titulo: 'Sekiro', precio: '19,99 €', orden: 1 }],
  config: { tiers: { GAMES: { S: ['g1'], A: ['g2', 'g3'] } } },
};

test('migrar conserva las horas y une repeticiones y tomos', () => {
  const copia = JSON.stringify(viejo);
  const { datos: d, informe } = migrar(viejo, '2026-12-26T12:00:00.000Z');
  assert.equal(JSON.stringify(viejo), copia, 'no modifica el original');
  const total = viejo.log.reduce((s, r) => s + (r.horas || 0), 0);
  assert.ok(Math.abs(d.items.reduce((s, i) => s + horasDe(i), 0) - total) < 1e-9);
  const portal = d.items.find((i) => i.titulo === 'Portal');
  assert.equal(portal.pases.length, 2); assert.equal(portal.estado, 'completado'); assert.equal(portal.nota, 4.8);
  assert.deepEqual(portal.pases.map((p) => p.nota), [7.9, 4.8]);
  assert.deepEqual(portal.generos, ['Plataformas', 'Puzle', 'Aventura']);
  assert.equal(mediaCriterios(portal, d.config.criterios), 5);
  assert.equal(d.items.filter((i) => /mist/i.test(i.titulo)).length, 2, 'peli y serie no se mezclan');
  assert.equal(d.items.find((i) => i.titulo === 'Arcane').partes.length, 2);
  assert.deepEqual(d.items.find((i) => i.titulo === '1899').revisar, ['tipo']);
  assert.equal(d.items.find((i) => i.titulo === 'Islanders').estado, 'sinfin');
  const akira = d.items.find((i) => i.titulo === 'Akira');
  assert.deepEqual(akira.partes.map((p) => p.nombre), ['La autopista', 'La persecución']);
  assert.equal(d.deseos[0].precio, 19.99);
  assert.deepEqual(d.tiers[0].filas.map((f) => f.items.length), [1, 1]);
  assert.equal(informe.fichas, 7);
});

test('repartirHoras conserva el total y cruza años', () => {
  const r = repartirHoras(nuevoPase({ inicio: '2025-11-10', fin: '2026-02-01', horas: 40 }));
  assert.deepEqual(r.map((x) => [x.a, x.m]), [[2025, 11], [2025, 12], [2026, 1], [2026, 2]]);
  assert.equal(r.reduce((s, x) => s + x.h, 0), 40);
  assert.deepEqual(repartirHoras(nuevoPase({ anio: 2020, horas: 3 })), [{ a: 2020, m: null, h: 3 }]);
  assert.deepEqual(aniosDe(nuevoItem('juego', { pases: [nuevoPase({ inicio: '2025-12-30', fin: '2026-01-02' })] })), [2025, 2026]);
});

const con = (items, extra = {}) => ({ ...datosVacios(), items, ...extra });
test('fusionar: gana lo más reciente y los borrados se propagan', () => {
  const a = nuevoItem('juego', { id: 'a', titulo: 'viejo', mod: '2026-01-01' }), a2 = { ...a, titulo: 'nuevo', mod: '2026-02-01' };
  const b = nuevoItem('juego', { id: 'b', mod: '2026-01-01' }), c = nuevoItem('juego', { id: 'c', mod: '2026-03-01' });
  const { datos } = fusionar(con([a, b, c]), con([a2, b], { borrados: { b: '2026-02-02', c: '2026-02-02' } }), '2026-04-01');
  assert.deepEqual(datos.items.map((i) => i.titulo + i.id).sort(), ['c', 'nuevoa'], 'c se editó después de borrarse, así que se conserva');
  assert.deepEqual(Object.keys(datos.borrados), ['b']);
});

// GitHub simulado: blobs, árboles, commits y rama con comprobación de avance directo
function githubFalso() {
  const blobs = new Map(), arboles = new Map(), commits = new Map(); let cabeza = null, sabotaje = null;
  const sha = (x) => createHash('sha1').update(x).digest('hex');
  const ok = (j, s = 200) => ({ ok: s < 400, status: s, json: async () => j });
  const commit = (arbol, padre) => { const id = sha(JSON.stringify([...arbol]) + padre + commits.size); arboles.set('t' + id, arbol); commits.set(id, { tree: 't' + id, padre }); return id; };
  const pedir = async (url, o) => {
    const p = url.replace('https://api.github.com/repos/yo/datos', ''), b = o.body && JSON.parse(o.body);
    if (p === '') return ok({ default_branch: 'main', private: true, permissions: { push: true } });
    if (p.startsWith('/git/ref/')) return cabeza ? ok({ object: { sha: cabeza } }) : ok({ message: 'vacío' }, 409);
    if (p.startsWith('/contents/')) { const s = sha(b.content); blobs.set(s, b.content); cabeza = commit(new Map([[p.slice(10), s]]), null); return ok({}, 201); }
    if (p.startsWith('/git/commits/')) return ok({ tree: { sha: commits.get(p.slice(13)).tree } });
    if (p.startsWith('/git/trees/')) return ok({ tree: [...arboles.get(p.slice(11).split('?')[0])].map(([path, s]) => ({ path, sha: s, type: 'blob' })) });
    if (p.startsWith('/git/blobs/')) return ok({ content: blobs.get(p.slice(11)) });
    if (p === '/git/blobs') { const c = b.encoding === 'utf-8' ? Buffer.from(b.content).toString('base64') : b.content; const s = sha(c); blobs.set(s, c); return ok({ sha: s }, 201); }
    if (p === '/git/trees') { const t = new Map(arboles.get(b.base_tree)); b.tree.forEach((e) => t.set(e.path, e.sha)); const id = 't' + sha(JSON.stringify([...t]) + arboles.size); arboles.set(id, t); return ok({ sha: id }, 201); }
    if (p === '/git/commits') { const id = sha(b.tree + b.parents[0] + commits.size); commits.set(id, { tree: b.tree, padre: b.parents[0] }); return ok({ sha: id }, 201); }
    if (o.method === 'PATCH') {
      if (sabotaje) { const s = sabotaje; sabotaje = null; await s(); }
      if (commits.get(b.sha).padre !== cabeza) return ok({ message: 'not a fast forward' }, 422);
      cabeza = b.sha; return ok({});
    }
    throw new Error('ruta no simulada ' + p);
  };
  return { pedir, sabotear: (f) => { sabotaje = f; } };
}
const dispositivo = () => { const m = new Map(); return { m, tiene: async (n) => m.has(n), leer: async (n) => m.get(n), guardar: async (n, b) => { m.set(n, b); } }; };

test('sincronizar dos dispositivos, con imágenes, acentos y choque simultáneo', async () => {
  const f = githubFalso();
  const gh = crearGitHub({ usuario: 'yo', repo: 'datos', token: 'x', pedir: f.pedir });
  const pc = dispositivo(), movil = dispositivo();
  pc.m.set('a.webp', new Uint8Array([1, 2, 250]));
  const a = nuevoItem('pelicula', { id: 'a', titulo: 'El niño ñu 漢', portada: 'a.webp', mod: '2026-01-01' });
  await gh.sincronizar({ datos: con([a]), imagenes: pc });
  const r = await gh.sincronizar({ datos: con([]), imagenes: movil });
  assert.equal(r.datos.items[0].titulo, 'El niño ñu 漢');
  await gh.bajarImagenes(r.bajar, movil.guardar);
  assert.deepEqual([...movil.m.get('a.webp')], [1, 2, 250]);
  // el PC guarda justo mientras el móvil está subiendo
  const b = nuevoItem('juego', { id: 'b', mod: '2026-01-02' }), c = nuevoItem('juego', { id: 'c', mod: '2026-01-02' });
  f.sabotear(() => gh.sincronizar({ datos: con([a, b]), imagenes: pc, espera: 0 }));
  await gh.sincronizar({ datos: con([a, c]), imagenes: movil, espera: 0 });
  const fin = await gh.sincronizar({ datos: con([]), imagenes: movil });
  assert.deepEqual(fin.datos.items.map((i) => i.id).sort(), ['a', 'b', 'c']);
});
