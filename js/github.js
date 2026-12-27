// Guarda datos e imágenes en un repositorio privado de GitHub mediante su API (no hace falta instalar git).
// Estructura:  datos/trackteca.json  y  datos/img/<archivo>
import { fusionar, imagenesUsadas } from './modelo.js';

const API = 'https://api.github.com';
const RUTA = 'datos/trackteca.json', IMG = 'datos/img/';

export const aBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
export const deBase64 = (b) => Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0));

export function explicarError(e) {
  if (e.status === 401) return 'GitHub no acepta el token: no es válido o ha caducado.';
  if (e.status === 403) return 'GitHub ha rechazado la petición: revisa los permisos del token o espera unos minutos.';
  if (e.status === 404) return 'No encuentro el repositorio de datos. Revisa el nombre y que el token tenga permiso «Contents: Read and write» sobre él.';
  if (e instanceof TypeError || /fetch|network/i.test(e.message)) return 'Sin conexión con GitHub. Tus cambios están guardados en este dispositivo.';
  return e.message;
}

export function crearGitHub({ usuario, repo, token, pedir = (...a) => fetch(...a) }) {
  const base = `/repos/${encodeURIComponent(usuario)}/${encodeURIComponent(repo)}`;
  async function gh(metodo, ruta, cuerpo) {
    const res = await pedir(API + ruta, {
      method: metodo, cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const j = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) { const e = new Error(`GitHub respondió ${res.status}${j && j.message ? `: ${j.message}` : ''}`); e.status = res.status; throw e; }
    return j;
  }
  const blob = async (sha) => deBase64((await gh('GET', `${base}/git/blobs/${sha}`)).content);

  async function probar() { const r = await gh('GET', base); return { privado: r.private, escribir: !r.permissions || !!r.permissions.push }; }

  async function estadoRemoto() {
    const { default_branch: rama } = await gh('GET', base);
    const cabeza = async () => { try { return (await gh('GET', `${base}/git/ref/heads/${rama}`)).object.sha; } catch (e) { if (e.status === 404 || e.status === 409) return null; throw e; } };
    let sha = await cabeza();
    if (!sha) {
      await gh('PUT', `${base}/contents/datos/LEEME.md`, { message: 'Preparar los datos de Trackteca', content: aBase64(new TextEncoder().encode('Datos de Trackteca. Los gestiona la aplicación.\n')) });
      sha = await cabeza();
    }
    const arbol = (await gh('GET', `${base}/git/commits/${sha}`)).tree.sha;
    const t = await gh('GET', `${base}/git/trees/${arbol}?recursive=1`);
    return { rama, sha, arbol, archivos: new Map(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha])) };
  }

  // imagenes: { tiene(nombre) → bool, leer(nombre) → Uint8Array, guardar(nombre, bytes) }
  async function unaVez({ datos, imagenes, progreso = () => {} }) {
    const r = await estadoRemoto();
    const shaDatos = r.archivos.get(RUTA);
    const crudo = shaDatos ? new TextDecoder().decode(await blob(shaDatos)) : null;
    const { datos: unidos, cambios } = crudo ? fusionar(datos, JSON.parse(crudo)) : { datos, cambios: { bajados: 0, subidos: datos.items.length + datos.deseos.length } };
    const usadas = [...imagenesUsadas(unidos)];
    const subir = [], bajar = [];
    for (const n of usadas) {
      const remota = r.archivos.has(IMG + n), local = await imagenes.tiene(n);
      if (local && !remota) subir.push(n); else if (!local && remota) bajar.push([n, r.archivos.get(IMG + n)]);
    }
    const nuevo = JSON.stringify(unidos);
    if (nuevo !== crudo || subir.length) {
      const entradas = [];
      let hechas = 0;
      const cola = [...subir];
      const obrero = async () => {
        while (cola.length) {
          const n = cola.shift(), bytes = await imagenes.leer(n);
          const b = await gh('POST', `${base}/git/blobs`, { content: aBase64(bytes), encoding: 'base64' });
          entradas.push({ path: IMG + n, mode: '100644', type: 'blob', sha: b.sha });
          progreso(`Subiendo portadas ${++hechas} de ${subir.length}`);
        }
      };
      await Promise.all([obrero(), obrero(), obrero()]);
      const b = await gh('POST', `${base}/git/blobs`, { content: nuevo, encoding: 'utf-8' });
      entradas.push({ path: RUTA, mode: '100644', type: 'blob', sha: b.sha });
      const arbol = await gh('POST', `${base}/git/trees`, { base_tree: r.arbol, tree: entradas });
      const c = await gh('POST', `${base}/git/commits`, { message: `Trackteca: ${cambios.subidos} cambios${subir.length ? `, ${subir.length} imágenes` : ''}`, tree: arbol.sha, parents: [r.sha] });
      await gh('PATCH', `${base}/git/refs/heads/${r.rama}`, { sha: c.sha, force: false });
    }
    return { datos: unidos, cambios, bajar, subidas: subir.length };
  }
  // Si otro dispositivo guardó a la vez, GitHub rechaza el cambio y se repite con lo último.
  async function sincronizar(o) {
    for (let i = 0; ; i++) {
      try { return await unaVez(o); } catch (e) { if ((e.status !== 422 && e.status !== 409) || i >= 3) throw e; await new Promise((s) => setTimeout(s, (o.espera ?? 700) * (i + 1))); }
    }
  }
  async function bajarImagenes(lista, guardar, progreso = () => {}) {
    const cola = [...lista]; let n = 0, fallos = 0;
    const obrero = async () => { while (cola.length) { const [nombre, sha] = cola.shift(); try { await guardar(nombre, await blob(sha)); } catch { fallos++; } progreso(++n, lista.length); } };
    await Promise.all([obrero(), obrero(), obrero(), obrero()]);
    return { fallos };
  }
  return { probar, sincronizar, bajarImagenes };
}
