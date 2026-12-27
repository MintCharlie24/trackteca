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
    assert.deepEqual(await (await pide('/estado')).json(), { ok: true, steam: true, igdb: false, error: null });
    assert.equal((await pide(`/img?u=${encodeURIComponent('https://malo.example/steamstatic.com')}`)).status, 403);
    assert.equal((await pide('/steam/detalle?id=1;2')).status, 400);
    assert.equal(idas.length, 0);
    const r = await pide('/steam/horas');
    assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*'); assert.match(idas[0], /key=KKK/); assert.ok(!(await r.text()).includes('KKK'));
  } finally { globalThis.fetch = real; }
});

test('IGDB: búsqueda, remakes con el mismo nombre, sinopsis en español y reserva de Wikipedia', async () => {
  let caido = false, wikis = 0;
  const web = async (u) => {
    const x = new URL(u), q = x.searchParams;
    if (x.host === 'w.dev') {
      if (caido) return J({ error: 'x' }, 502);
      if (x.pathname === '/igdb/buscar') return J(/god of war/i.test(q.get('q')) ? [{ id: 1, name: 'God of War', first_release_date: 1524182400, total_rating_count: 2000, cover: { image_id: 'aa' } }, { id: 2, name: 'God of War', first_release_date: 1111449600, total_rating_count: 700, cover: { image_id: 'bb' } }, { id: 3, name: 'God of War: Mod', game_type: 5 }] : []);
      if (x.pathname === '/igdb/detalle') return J([{ id: 1, name: 'God of War', slug: 'god-of-war--1', summary: 'English.', first_release_date: 1524182400, cover: { image_id: 'aa' }, artworks: [{ image_id: 'art' }], genres: [{ name: 'Role-playing (RPG)' }, { name: "Hack and slash/Beat 'em up" }], themes: [{ name: 'Action' }, { name: 'Drama' }], involved_companies: [{ developer: false, company: { name: 'Sony' } }, { developer: true, company: { name: 'Santa Monica Studio' } }], collections: [{ name: 'God of War' }], external_games: [{ external_game_source: 1, uid: '1593500' }] }]);
      if (x.pathname === '/steam/buscar') return J({ items: [{ id: 1593500, name: 'God of War' }] });
      return J({ [q.get('id')]: { success: false } });
    }
    wikis++;
    if (q.get('srsearch')) { assert.equal(q.get('srsearch'), 'haswbstatement:P5794=god-of-war--1'); return J({ query: { search: [{ title: 'Q1' }] } }); }
    if (q.get('action') === 'wbgetentities') return J({ entities: { Q1: { labels: { es: { value: 'God of War' } }, sitelinks: { eswiki: { title: 'God of War (2018)' } } } } });
    if (q.get('prop') === 'extracts') return J({ query: { pages: [{ extract: 'En español.' }] } });
    return J(q.get('action') === 'wbsearchentities' ? { search: [{ id: 'Q9', label: q.get('search'), description: '2018 video game' }] } : { query: { pages: [] } });
  };
  configurar({ puente: 'https://w.dev/', puenteClave: 'x', igdb: true }, web);
  const { resultados: r } = await buscar('god of war', { rama: 'juegos' });
  assert.deepEqual(r.map((x) => [x.fuente, x.anio]).slice(0, 2), [['igdb', 2018], ['igdb', 2005]]); assert.equal(r.filter((x) => x.titulo === 'God of War').length, 2, 'Steam no lo repite'); assert.equal(wikis, 0);
  const d = await detalle(r[0]);
  assert.deepEqual([d.sinopsis, d.anioObra, d.creadores, d.saga, d.steam, d.fuente], ['En español.', 2018, ['Santa Monica Studio'], 'God of War', 1593500, { cat: 'igdb', id: 1, steam: 1593500 }]);
  assert.deepEqual(d.generos, ['RPG', 'Hack and slash', 'Acción']); assert.match(d.portada, /t_cover_big_2x\/aa\.jpg$/); assert.match(d.fondo, /t_1080p\/art\.jpg$/);
  assert.equal((await buscar('rarisimo', { rama: 'juegos' })).resultados.find((x) => x.fuente === 'wikidata').id, 'Q9');
  caido = true; const f = await buscar('otro raro', { rama: 'juegos' });
  assert.equal(f.resultados[0].fuente, 'wikidata'); assert.ok(f.avisos.length);
});
test('Intermediario con IGDB: un solo token, reintento y consulta limpia', async () => {
  const env = { CLAVE: 'secreta', TWITCH_ID: 'cid', TWITCH_SECRET: 'sss' }, pide = (r) => worker.fetch(new Request(`https://w.dev${r}`, { headers: { 'X-Trackteca': 'secreta' } }), env);
  const real = globalThis.fetch, cuerpos = []; let tokens = 0, falla = 401;
  globalThis.fetch = async (u, o) => {
    if (String(u).includes('id.twitch.tv')) { assert.ok(!String(u).includes('sss')); tokens++; return J({ access_token: `t${tokens}`, expires_in: 5000000 }); }
    assert.equal(String(u), 'https://api.igdb.com/v4/games'); assert.equal(o.headers['Client-ID'], 'cid'); cuerpos.push(o.body);
    if (falla) { const s = falla; falla = falla === 401 ? 429 : 0; return J({}, s); }
    return J([{ id: 1 }]);
  };
  try {
    const e = await pide('/estado'), t = await e.text(); assert.deepEqual(JSON.parse(t), { ok: true, steam: false, igdb: true, error: null }); assert.equal(tokens, 2);
    await pide(`/igdb/buscar?q=${encodeURIComponent('Baldur\'s "; where id = 1; Pokémon')}`);
    const c = cuerpos.at(-1); assert.match(c, /^search "Baldur's where id 1 Pokémon";/); assert.equal(c.split('"').length, 3); assert.equal(tokens, 2);
    assert.equal((await pide('/igdb/detalle?id=1;2')).status, 400);
    globalThis.fetch = async () => J({ message: 'invalid client secret' }, 403); env.TWITCH_ID = 'mal';
    const m = await (await pide('/estado')).json(); assert.equal(m.igdb, false); assert.match(m.error, /TWITCH_ID/);
  } finally { globalThis.fetch = real; }
});
