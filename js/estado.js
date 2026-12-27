// Estado de la aplicación: guarda en el dispositivo (IndexedDB) y sincroniza con GitHub.
import { datosVacios, ahora, esLocal, nuevoId, imagenesUsadas, fusionar } from './modelo.js';
import { crearGitHub, explicarError } from './github.js';
import { configurar, urlImagenPuente } from './catalogo.js';

// ---------- IndexedDB ----------
let _bd;
const bd = () => (_bd ||= new Promise((ok, mal) => {
  const r = indexedDB.open('trackteca', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('img'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
}));
async function op(almacen, modo, f) {
  const b = await bd();
  return new Promise((ok, mal) => { const t = b.transaction(almacen, modo), r = f(t.objectStore(almacen)); t.oncomplete = () => ok(r && r.result); t.onerror = () => mal(t.error); t.onabort = () => mal(t.error); });
}
const leer = (a, k) => op(a, 'readonly', (s) => s.get(k));
const poner = (a, k, v) => op(a, 'readwrite', (s) => s.put(v, k));

// ---------- Estado ----------
export let D = datosVacios();
export const local = { usuario: '', repo: 'trackteca-datos', token: '', ultima: null }; // solo en este dispositivo, nunca se sube
export const sync = { fase: 'sin', texto: 'Sin conectar', error: null }; // sin | ok | pendiente | trabajando | error
const oyentes = new Set();
export const alCambiar = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
const avisar = (motivo) => oyentes.forEach((f) => f(motivo));

export async function cargar() {
  const [d, l] = await Promise.all([leer('kv', 'datos'), leer('kv', 'local')]);
  if (d) { D = d; const base = datosVacios().config; D.config = { ...base, ...D.config }; }
  if (l) Object.assign(local, l);
  configurar(D.config.claves);
  if (local.token) fase('pendiente', 'Pendiente de sincronizar');
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
let guardando = Promise.resolve();
const persistir = () => (guardando = guardando.catch(() => {}).then(() => poner('kv', 'datos', D)));
export async function guardarLocal(c) { Object.assign(local, c); await poner('kv', 'local', { ...local }); }

function cambio(motivo) {
  persistir().catch(() => avisar('sin-espacio'));
  avisar(motivo);
  if (local.token) { fase('pendiente', 'Cambios por subir'); programar(); }
}
export const buscarItem = (id) => D.items.find((i) => i.id === id);
export function guardarItem(it, motivo = 'items') {
  it.mod = ahora();
  const i = D.items.findIndex((x) => x.id === it.id);
  if (i < 0) D.items.push(it); else D.items[i] = it;
  delete D.borrados[it.id];
  cambio(motivo);
}
export function guardarVarios(lista) { const t = ahora(); lista.forEach((i) => { i.mod = t; }); cambio('items'); }
export function guardarEn(lista, x) {
  x.mod = ahora();
  const i = D[lista].findIndex((y) => y.id === x.id);
  if (i < 0) D[lista].push(x); else D[lista][i] = x;
  delete D.borrados[x.id]; cambio(lista);
}
export function borrar(lista, id) {
  const i = D[lista].findIndex((x) => x.id === id);
  if (i < 0) return () => {};
  const [x] = D[lista].splice(i, 1);
  D.borrados[id] = ahora(); cambio(lista);
  return () => guardarEn(lista, x);
}
export function guardarConfig() { D.config.mod = ahora(); configurar(D.config.claves); cambio('config'); }
export async function reemplazarTodo(d) { D = d; configurar(D.config.claves); await persistir(); avisar('todo'); if (local.token) { fase('pendiente', 'Cambios por subir'); programar(); } }
export async function unirCon(d) { await reemplazarTodo(fusionar(D, d).datos); }

// ---------- Imágenes ----------
const urls = new Map(), pedidas = new Map();
export const tieneImagen = async (n) => (await op('img', 'readonly', (s) => s.getKey(n))) !== undefined;
export async function urlDe(p) {
  if (!esLocal(p)) return p || null;
  if (urls.has(p)) return urls.get(p);
  if (!pedidas.has(p)) pedidas.set(p, leer('img', p).then((b) => { pedidas.delete(p); if (!b) return null; const u = URL.createObjectURL(b); urls.set(p, u); return u; }));
  return pedidas.get(p);
}
export const urlYa = (p) => (esLocal(p) ? urls.get(p) || null : p || null);
export async function guardarBlob(nombre, blob) { await poner('img', nombre, blob); const u = urls.get(nombre); if (u) { URL.revokeObjectURL(u); urls.delete(nombre); } }
export async function leerBlob(n) { return leer('img', n); }

// Reduce y convierte a WebP para que 400 portadas pesen poco en el móvil y en GitHub.
export async function guardarImagen(blob, ancho = 480, nombre = `${nuevoId('m')}.webp`) {
  const bmp = await createImageBitmap(blob);
  const w = Math.min(ancho, bmp.width), h = Math.round((bmp.height * w) / bmp.width);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, w, h); bmp.close();
  const out = await new Promise((s) => c.toBlob(s, 'image/webp', 0.84));
  await guardarBlob(nombre, out);
  return nombre;
}
// Copia una imagen de internet al almacén propio. Si el servidor no lo permite, se conserva el enlace.
export async function traerImagen(url, ancho) {
  if (!url || esLocal(url)) return url || null;
  const p = urlImagenPuente(url);
  for (const [u, o] of [[url, {}], ...(p ? [[p.url, { headers: p.headers }]] : [])]) {
    try {
      const r = await fetch(u, { ...o, mode: 'cors', signal: AbortSignal.timeout(20000) });
      if (r.ok) return await guardarImagen(await r.blob(), ancho);
      if (r.status === 404) return null;
    } catch { /* se prueba el siguiente camino */ }
  }
  return new Promise((s) => { const i = new Image(); i.onload = () => s(url); i.onerror = () => s(null); i.src = url; });
}
export async function limpiarImagenes() {
  const usadas = imagenesUsadas(D), claves = await op('img', 'readonly', (s) => s.getAllKeys());
  const sobran = claves.filter((k) => !usadas.has(k));
  if (sobran.length) await op('img', 'readwrite', (s) => { sobran.forEach((k) => s.delete(k)); });
}

// ---------- Sincronización ----------
let reloj = null, enMarcha = false, otraVez = false;
function fase(f, texto, error = null) { Object.assign(sync, { fase: f, texto, error }); avisar('sync'); }
function programar(ms = 4000) { clearTimeout(reloj); reloj = setTimeout(sincronizar, ms); }
const accesoImg = {
  tiene: tieneImagen,
  leer: async (n) => new Uint8Array(await (await leer('img', n)).arrayBuffer()),
  guardar: (n, bytes) => guardarBlob(n, new Blob([bytes], { type: 'image/webp' })),
};
export async function sincronizar() {
  if (!local.token || !local.usuario) return;
  if (enMarcha) { otraVez = true; return; }
  if (!navigator.onLine) { fase('pendiente', 'Sin conexión: se subirá al volver'); return; }
  enMarcha = true; clearTimeout(reloj); fase('trabajando', 'Sincronizando');
  try {
    const gh = crearGitHub(local);
    const r = await gh.sincronizar({ datos: JSON.parse(JSON.stringify(D)), imagenes: accesoImg, progreso: (t) => fase('trabajando', t) });
    // Si has seguido editando mientras tanto, se fusiona en vez de sobrescribir.
    const { datos, cambios } = fusionar(D, r.datos);
    const pendiente = cambios.subidos > 0;
    D = datos; configurar(D.config.claves); await persistir();
    await guardarLocal({ ultima: ahora() });
    if (cambios.bajados) avisar('remoto');
    if (r.bajar.length) {
      const { fallos } = await gh.bajarImagenes(r.bajar, accesoImg.guardar, (n, t) => { if (n % 5 === 0 || n === t) fase('trabajando', `Bajando portadas ${n} de ${t}`); });
      avisar('imagenes');
      if (fallos) { fase('error', 'Faltan portadas por bajar', `${fallos} portadas no se han podido bajar; se reintentará.`); return; }
    }
    if (pendiente) otraVez = true;
    fase('ok', 'Sincronizado');
  } catch (e) {
    fase('error', 'No se ha podido sincronizar', explicarError(e));
  } finally { enMarcha = false; if (otraVez) { otraVez = false; programar(1500); } }
}
export async function conectar({ usuario, repo, token }) {
  const r = await crearGitHub({ usuario, repo, token }).probar().catch((e) => { throw new Error(explicarError(e)); });
  if (!r.privado) throw new Error('Ese repositorio es público y cualquiera vería tus datos. Cámbialo a privado en GitHub y vuelve a probar.');
  if (!r.escribir) throw new Error('El token puede leer, pero no escribir. Edítalo en GitHub y pon Contents en «Read and write».');
  await guardarLocal({ usuario, repo, token });
  await sincronizar();
}
export async function desconectar() { clearTimeout(reloj); await guardarLocal({ token: '' }); fase('sin', 'Sin conectar'); }
export function vigilar() {
  addEventListener('online', () => programar(500));
  document.addEventListener('visibilitychange', () => {
    if (!local.token) return;
    if (document.visibilityState === 'visible') { if (!local.ultima || Date.now() - new Date(local.ultima) > 60000) programar(300); } else if (sync.fase === 'pendiente') sincronizar();
  });
  if (local.token) programar(400);
}
