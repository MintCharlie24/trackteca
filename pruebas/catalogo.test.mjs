// TMDB y el intermediario se prueban con respuestas simuladas: no hace falta ninguna clave.
import test from 'node:test';
import assert from 'node:assert/strict';
import { configurar, buscar, detalle, parecido } from '../js/catalogo.js';
import { aplicarDatos, horasEstimadas } from '../js/aplicar.js';
import { nuevoItem, nuevoPase, horasDe } from '../js/modelo.js';
import worker from '../intermediario/worker.js';

const J = (d, status = 200, headers = {}) => new Response(JSON.stringify(d), { status, headers });

test('TMDB: serie con temporadas, título original y datos en español', async () => {
  const vistas = [];
  configurar({ tmdb: 'x'.repeat(32) }, async (u) => {
    vistas.push(u); const p = new URL(u).pathname;
    if (p === '/3/search/tv') return J({ results: [{ id: 1, original_name: '進撃の巨人', name: 'Ataque a los titanes', original_language: 'ja', genre_ids: [16], first_air_date: '2013-04-07', vote_count: 900, poster_path: '/a.jpg' }] });
    if (p === '/3/search/movie') return J({ results: [] });
    if (p === '/3/tv/1') return J({ original_name: '進撃の巨人', name: 'Ataque a los titanes', original_language: 'ja', first_air_date: '2013-04-07', overview: 'Titanes.', genres: [{ name: 'Animación' }, { name: 'Sci-Fi & Fantasy' }], episode_run_time: [24], poster_path: '/a.jpg', backdrop_path: '/b.jpg', created_by: [], translations: { translations: [{ iso_639_1: 'en', data: { name: 'Attack on Titan' } }] }, images: { posters: [] }, credits: { cast: [{ character: 'Eren', name: 'Y. Kaji' }], crew: [] }, seasons: [{ season_number: 0, episode_count: 9, name: 'Especiales' }, { season_number: 1, episode_count: 25, name: 'Temporada 1' }, { season_number: 2, episode_count: 12, name: 'Temporada 2' }] });
    return J({}, 404);
  });
  const { resultados: [c] } = await buscar('ataque a los titanes', { rama: 'pantalla' });
  assert.equal(c.tipo, 'anime'); assert.equal(c.acierto, 1);
  const d = await detalle(c);
  assert.equal(d.titulo, 'Attack on Titan'); assert.equal(d.tituloAlt, 'Ataque a los titanes');
  assert.deepEqual(d.generos, ['Animación', 'Ciencia ficción', 'Fantasía']);
  assert.deepEqual(d.partes.map((p) => [p.n, p.minutos]), [[1, 600], [2, 288]]);
  assert.ok(vistas.every((u) => u.includes('language=es-ES')));
});
test('El token largo de TMDB va en la cabecera y no en la dirección', async () => {
  let visto;
  configurar({ tmdb: 't'.repeat(120) }, async (u, o) => { visto = [u, o.headers.Authorization]; return J({ results: [] }); });
  await buscar('dune', { rama: 'pantalla', tipo: 'pelicula' });
  assert.ok(!visto[0].includes('ttt')); assert.match(visto[1], /^Bearer t+$/);
});
test('Aplicar datos no toca lo personal', () => {
  const it = nuevoItem('serie', { titulo: 'Ataque a los titanes', nota: 9, precio: 0, resena: 'mía', portada: 'mia.webp', pases: [nuevoPase({ inicio: '2024-01-01', horas: 40 })], revisar: ['tipo'] });
  aplicarDatos(it, { titulo: 'Attack on Titan', tipo: 'anime', generos: ['Drama'], anioObra: 2013, portada: 'https://x/y.jpg', partes: [{ n: 1, minutos: 600 }, { n: 2, minutos: 288 }], fuente: { cat: 'tmdb-tv', id: 1 } });
  assert.deepEqual([it.nota, it.resena, it.portada, horasDe(it), it.tituloAlt, it.tipo], [9, 'mía', 'mia.webp', 40, 'Ataque a los titanes', 'anime']);
  assert.equal(it.revisar.length, 0); assert.equal(it.partes.length, 2); assert.equal(horasEstimadas(it), 14.8);
});
test('Una segunda parte no se confunde con la primera', () => {
  assert.ok(parecido('cities skylines 2', 'Cities: Skylines II') > parecido('cities skylines 2', 'Cities: Skylines'));
});
test('Intermediario: exige clave, no abre servidores ajenos y no filtra secretos', async () => {
  const env = { CLAVE: 'secreta', STEAM_KEY: 'KKK', STEAM_ID: '7' };
  const pide = (r, clave = 'secreta') => worker.fetch(new Request(`https://w.dev${r}`, { headers: clave ? { 'X-Trackteca': clave } : {} }), env);
  const real = globalThis.fetch, idas = [];
  globalThis.fetch = async (u) => { idas.push(String(u)); return J({ response: { games: [] } }); };
  try {
    assert.equal((await pide('/estado', null)).status, 401);
    assert.equal((await pide('/estado', 'otra')).status, 401);
    assert.deepEqual(await (await pide('/estado')).json(), { ok: true, steam: true });
    assert.equal((await pide(`/img?u=${encodeURIComponent('https://malo.example/steamstatic.com')}`)).status, 403);
    assert.equal((await pide('/steam/detalle?id=1;2')).status, 400);
    assert.equal(idas.length, 0);
    const r = await pide('/steam/horas');
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*'); assert.match(idas[0], /key=KKK/); assert.ok(!(await r.text()).includes('KKK'));
  } finally { globalThis.fetch = real; }
});
