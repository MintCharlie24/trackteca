// Intermediario de Trackteca para Cloudflare Workers (plan gratuito).
// Steam no deja que una web lo consulte directamente; este programa hace la consulta y devuelve la respuesta.
//
// Variables que hay que crear en Cloudflare → Settings → Variables and Secrets (tipo Secret):
//   CLAVE      una contraseña inventada; la misma que pondrás en Trackteca → Ajustes
//   STEAM_KEY  tu clave de https://steamcommunity.com/dev/apikey     (solo para horas y logros)
//   STEAM_ID   tu SteamID64, 17 cifras                               (solo para horas y logros)

const TIENDA = 'https://store.steampowered.com/api';
const API = 'https://api.steampowered.com';
const IMAGENES = /(^|\.)(steamstatic\.com|openlibrary\.org|archive\.org|wikimedia\.org|tvmaze\.com|anilist\.co|tmdb\.org)$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'X-Trackteca', 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' };
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function igual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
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
      case '/estado': return json({ ok: true, steam: !!(env.STEAM_KEY && env.STEAM_ID) });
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
