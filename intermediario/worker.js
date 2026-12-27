// Intermediario de Trackteca para Cloudflare Workers (plan gratuito).
// IGDB y Steam no dejan que una web los consulte directamente; este programa hace la consulta y devuelve la respuesta.
//
// Variables que hay que crear en Cloudflare → Settings → Variables and Secrets (tipo Secret):
//   CLAVE      una contraseña inventada; la misma que pondrás en Trackteca → Ajustes
//   TWITCH_ID      «Client ID» de tu aplicación en https://dev.twitch.tv/console/apps      (solo para IGDB)
//   TWITCH_SECRET  «Client Secret» de esa misma aplicación                                 (solo para IGDB)
//   STEAM_KEY  tu clave de https://steamcommunity.com/dev/apikey     (solo para horas y logros)
//   STEAM_ID   tu SteamID64, 17 cifras                               (solo para horas y logros)

const TIENDA = 'https://store.steampowered.com/api';
const API = 'https://api.steampowered.com';
const IMAGENES = /(^|\.)(steamstatic\.com|openlibrary\.org|archive\.org|wikimedia\.org|tvmaze\.com|anilist\.co|tmdb\.org|igdb\.com)$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'X-Trackteca', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function igual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------- IGDB ----------
let ficha = null; // token de Twitch; dura unas semanas y se pide otro cuando caduca
async function tokenTwitch(env) {
  if (ficha && ficha.id === env.TWITCH_ID && ficha.hasta > Date.now()) return ficha.token;
  const r = await fetch('https://id.twitch.tv/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.TWITCH_ID, client_secret: env.TWITCH_SECRET, grant_type: 'client_credentials' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Twitch no acepta TWITCH_ID o TWITCH_SECRET');
  ficha = { id: env.TWITCH_ID, token: j.access_token, hasta: Date.now() + (j.expires_in - 3600) * 1000 };
  return ficha.token;
}
async function igdb(env, consulta, intento = 0) {
  const r = await fetch('https://api.igdb.com/v4/games', { method: 'POST', headers: { 'Client-ID': env.TWITCH_ID, Authorization: `Bearer ${await tokenTwitch(env)}`, Accept: 'application/json' }, body: consulta });
  if (intento < 3 && (r.status === 401 || r.status === 429)) { // 401: token caducado; 429: más de 4 consultas por segundo
    if (r.status === 401) ficha = null; else await new Promise((s) => setTimeout(s, 400 * (intento + 1)));
    return igdb(env, consulta, intento + 1);
  }
  if (!r.ok) throw new Error(`IGDB respondió ${r.status}`);
  return r.json();
}
const LISTA = 'fields name,first_release_date,cover.image_id,alternative_names.name,game_type,total_rating_count,platforms.abbreviation;';
const FICHA = 'fields name,slug,summary,first_release_date,cover.image_id,artworks.image_id,screenshots.image_id,genres.name,themes.name,involved_companies.developer,involved_companies.company.name,collections.name,franchises.name,platforms.name,external_games.uid,external_games.external_game_source,websites.url;';
async function rutaIGDB(ruta, p, id, env) {
  if (!env.TWITCH_ID || !env.TWITCH_SECRET) return json({ error: 'Faltan TWITCH_ID y TWITCH_SECRET' }, 501);
  try {
    if (ruta === '/igdb/detalle') return id ? json(await igdb(env, `${FICHA} where id = ${id};`)) : json({ error: 'Falta id' }, 400);
    const q = (p.get('q') || '').replace(/[^\p{L}\p{N}\p{M} '&:.,!?+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!q) return json([]);
    const l = await igdb(env, `search "${q}"; ${LISTA} where version_parent = null; limit 20;`);
    return json(l.length ? l : await igdb(env, `${LISTA} where name ~ *"${q}"* & version_parent = null; sort total_rating_count desc; limit 20;`));
  } catch (x) { return json({ error: x.message }, 502); }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'GET') return json({ error: 'Método no permitido' }, 405);
    if (!igual(req.headers.get('X-Trackteca'), env.CLAVE)) return json({ error: 'Clave incorrecta' }, 401);
    const url = new URL(req.url), p = url.searchParams, e = encodeURIComponent;
    const id = /^\d{1,10}$/.test(p.get('id') || '') ? p.get('id') : null;
    let destino;
    switch (url.pathname) {
      case '/estado': {
        const pone = !!(env.TWITCH_ID && env.TWITCH_SECRET);
        let error = null;
        if (pone) try { await igdb(env, 'fields id; limit 1;'); } catch (x) { error = x.message; }
        return json({ ok: true, steam: !!(env.STEAM_KEY && env.STEAM_ID), igdb: pone && !error, error });
      }
      case '/igdb/buscar': case '/igdb/detalle': return rutaIGDB(url.pathname, p, id, env);
      case '/steam/buscar': destino = `${TIENDA}/storesearch/?term=${e(p.get('q') || '')}&l=spanish&cc=ES`; break;
      case '/steam/detalle': if (!id) return json({ error: 'Falta id' }, 400); destino = `${TIENDA}/appdetails?appids=${id}&l=spanish&cc=ES`; break;
      case '/steam/horas': destino = `${API}/IPlayerService/GetOwnedGames/v0001/?key=${e(env.STEAM_KEY || '')}&steamid=${e(env.STEAM_ID || '')}&include_appinfo=1&include_played_free_games=1&format=json`; break;
      case '/steam/logros': if (!id) return json({ error: 'Falta id' }, 400); destino = `${API}/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${id}&key=${e(env.STEAM_KEY || '')}&steamid=${e(env.STEAM_ID || '')}`; break;
      case '/img': {
        let u;
        try { u = new URL(p.get('u')); } catch { return json({ error: 'Dirección no válida' }, 400); }
        if (u.protocol !== 'https:' || !IMAGENES.test(u.hostname)) return json({ error: 'Servidor no permitido' }, 403);
        const r = await fetch(u);
        if (!r.ok || !(r.headers.get('Content-Type') || '').startsWith('image/')) return json({ error: 'Imagen no disponible' }, 502);
        return new Response(r.body, { headers: { ...CORS, 'Content-Type': r.headers.get('Content-Type') } });
      }
      default: return json({ error: 'No existe' }, 404);
    }
    try {
      const r = await fetch(destino, { headers: { Accept: 'application/json' } });
      return new Response(r.body, { status: r.status, headers: { ...CORS, 'Content-Type': 'application/json' } });
    } catch { return json({ error: 'Steam no responde' }, 502); }
  },
};
