// Importar desde MediaLog y copias de seguridad.
import { D, reemplazarTodo, unirCon, guardarImagen, guardarBlob, leerBlob, tieneImagen } from './estado.js';
import { migrar } from './migrar.js';
import { ahora, imagenesUsadas, fusionar } from './modelo.js';

const base = (n) => n.split(/[\\/]/).pop();

// archivos: los de la carpeta de MediaLog (data.json y covers). Repetirlo no duplica nada.
export async function importarMediaLog(archivos, progreso = () => {}) {
  const j = archivos.find((f) => f.name === 'data.json'); if (!j) throw new Error('En esa carpeta no está data.json. Elige la carpeta MediaLogData.');
  const viejo = JSON.parse(await j.text()), hechos = new Set(D.items.flatMap((i) => i.antiguos || [])), primera = !hechos.size;
  if (!Array.isArray(viejo.log)) throw new Error('Ese data.json no es de MediaLog.');
  const total = viejo.log.length;
  if (!primera) { viejo.log = viejo.log.filter((r) => !hechos.has(r.id)); viejo.wishlist = (viejo.wishlist || []).filter((w) => !D.deseos.some((x) => x.titulo === w.titulo) && !D.items.some((x) => x.titulo === w.titulo)); if (viejo.config) viejo.config.tiers = {}; }
  const { datos, informe } = migrar(viejo, ahora());
  if (primera && !D.config.mod) datos.config.claves = { ...D.config.claves }; else datos.config = { ...D.config, plataformas: [...new Set([...D.config.plataformas, ...datos.config.plataformas])], lugares: [...new Set([...D.config.lugares, ...datos.config.lugares])], mod: ahora(), ...(primera ? { criterios: datos.config.criterios, niveles: { ...datos.config.niveles, ...D.config.niveles } } : {}) };
  const imgs = new Map(archivos.filter((f) => /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name)).map((f) => [base(f.name), f])), usa = [...imagenesUsadas(datos)]; let n = 0, faltan = 0;
  for (let i = 0; i < usa.length; i += 6) await Promise.all(usa.slice(i, i + 6).map(async (p) => {
    try { if (!(await tieneImagen(p))) { const f = imgs.get(base(p)); if (!f) throw new Error(); await guardarImagen(f, 480, p); } } catch { faltan++; }
    progreso(++n, usa.length);
  }));
  await unirCon(datos);
  return { ...informe, registros: total, nuevos: viejo.log.length, imagenes: usa.length - faltan, faltan };
}
const aBase64 = (blob) => new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(blob); });
export async function crearCopia() {
  const datos = JSON.parse(JSON.stringify(D)), imagenes = {}; datos.config.claves = {}; // las claves no salen nunca en una copia
  for (const n of imagenesUsadas(D)) { const b = await leerBlob(n); if (b) imagenes[n] = await aBase64(b); }
  return new Blob([JSON.stringify({ trackteca: 1, fecha: ahora(), datos, imagenes })], { type: 'application/json' });
}
export async function restaurarCopia(archivo, reemplazar) {
  const c = JSON.parse(await archivo.text()); if (!c.trackteca || !c.datos || !Array.isArray(c.datos.items)) throw new Error('Ese archivo no es una copia de Trackteca.');
  for (const [n, u] of Object.entries(c.imagenes || {})) { const [cab, b] = u.split(','), s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); await guardarBlob(n, new Blob([a], { type: cab.slice(5).split(';')[0] })); }
  c.datos.config.claves = { ...D.config.claves };
  if (!reemplazar) { await unirCon(c.datos); return c.datos.items.length; }
  // Se marca todo como recién cambiado para que la copia gane también en los demás dispositivos.
  const t = ahora(), d = c.datos, ids = new Set(); for (const l of ['items', 'deseos', 'tiers']) d[l].forEach((x) => { x.mod = t; ids.add(x.id); });
  d.borrados = { ...D.borrados }; for (const l of ['items', 'deseos', 'tiers']) D[l].forEach((x) => { if (!ids.has(x.id)) d.borrados[x.id] = t; }); ids.forEach((i) => delete d.borrados[i]); d.config.mod = t;
  await reemplazarTodo(fusionar(d, { items: [], deseos: [], tiers: [], borrados: {}, config: {} }).datos); return d.items.length;
}
