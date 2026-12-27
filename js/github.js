// Guarda datos e imágenes en un repositorio privado de GitHub mediante su API (no hace falta instalar git).
// Estructura:  datos/trackteca.json  y  datos/img/<archivo>
import { fusionar, imagenesUsadas } from './modelo.js';

const API = 'https://api.github.com';
const RUTA = 'datos/trackteca.json', IMG = 'datos/img/', LOTE = 3e6;

export const aBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
export const deBase64 = (b) => Uint8Array.from(atob(b.replace(/\s/g, '')), (c) => c.charCodeAt(0));

export function explicarError(e) {
  if (e.status === 401) return 'GitHub no acepta el token: no es válido o ha caducado.';
  if (e.limite) return 'GitHub ha puesto un límite temporal por muchas peticiones seguidas. No se ha perdido nada: vuelve a sincronizar dentro de una hora.';
  if (e.status === 403) return `GitHub no deja escribir con este token. En sus permisos, «Contents» tiene que estar en «Read and write» para ese repositorio.${e.detalle ? ` (GitHub dice: ${e.detalle})` : ''}`;
  if (e.status === 404) return 'No encuentro el repositorio de datos. Revisa el nombre y que el token tenga permiso «Contents: Read and write» sobre él.';
  if (e instanceof TypeError || /fetch|network/i.test(e.message)) return 'Sin conexión con GitHub. Tus cambios están guardados en este dispositivo.';
  return e.message;
}

export function crearGitHub({ usuario, repo, token, pedir = (...a) => fetch(...a), pausa = 60000 }) {
  let avisar = () => {};
  const base = `/repos/${encodeURIComponent(usuario)}/${encodeURIComponent(repo)}`;
  // GitHub limita las escrituras seguidas. Si lo hace, se espera lo que pide y se continúa.
  async function gh(metodo, ruta, cuerpo, intento = 0) {
    const res = await pedir(API + ruta, {
      method: metodo, cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    const j = res.status === 204 ? null : await res.json().catch(() => null), fallo = j && j.errors && ruta === '/graphql' ? j.errors[0] : null;
    if (res.ok && !fallo) return j;
    const detalle = (fallo ? fallo.message : j && j.message) || '', tipo = (fallo && fallo.type) || '';
    const limite = res.status === 429 || tipo === 'RATE_LIMITED' || /rate limit|abuse|submitted too quickly/i.test(detalle);
    if (limite && intento < 3) {
      avisar(`GitHub pide una pausa: sigo en ${Math.round((pausa * (intento + 1)) / 1000)} segundos`);
      await new Promise((s) => setTimeout(s, pausa * (intento + 1)));
      return gh(metodo, ruta, cuerpo, intento + 1);
    }
    const e = new Error(`GitHub respondió ${res.status}${detalle ? `: ${detalle}` : ''}`);
    e.status = !fallo ? res.status : tipo === 'STALE_DATA' || /expected branch to point/i.test(detalle) ? 409 : tipo === 'FORBIDDEN' || /not accessible/i.test(detalle) ? 403 : tipo === 'NOT_FOUND' ? 404 : 400;
    e.detalle = detalle; e.limite = limite; throw e;
  }
  // Un solo guardado con muchos archivos. Solo entra si nadie ha guardado desde «cabeza».
  async function guardar({ rama, completo }, cabeza, titulo, archivos) {
    const j = await gh('POST', '/graphql', {
      query: 'mutation($i:CreateCommitOnBranchInput!){createCommitOnBranch(input:$i){commit{oid}}}',
      variables: { i: { branch: { repositoryNameWithOwner: completo, branchName: rama }, message: { headline: titulo }, expectedHeadOid: cabeza, fileChanges: { additions: archivos } } },
    });
    return j.data.createCommitOnBranch.commit.oid;
  }
  const blob = async (sha) => deBase64((await gh('GET', `${base}/git/blobs/${sha}`)).content);

  async function probar() { const r = await gh('GET', base); return { privado: r.private, escribir: !r.permissions || !!r.permissions.push }; }

  async function estadoRemoto() {
    const { default_branch: rama, full_name: completo = `${usuario}/${repo}` } = await gh('GET', base);
    const cabeza = async () => { try { return (await gh('GET', `${base}/git/ref/heads/${rama}`)).object.sha; } catch (e) { if (e.status === 404 || e.status === 409) return null; throw e; } };
    let sha = await cabeza();
    if (!sha) {
      await gh('PUT', `${base}/contents/datos/LEEME.md`, { message: 'Preparar los datos de Trackteca', content: aBase64(new TextEncoder().encode('Datos de Trackteca. Los gestiona la aplicación.\n')) });
      sha = await cabeza();
    }
    const arbol = (await gh('GET', `${base}/git/commits/${sha}`)).tree.sha;
    const t = await gh('GET', `${base}/git/trees/${arbol}?recursive=1`);
    return { rama, completo, sha, archivos: new Map(t.tree.filter((x) => x.type === 'blob').map((x) => [x.path, x.sha])) };
  }

  // imagenes: { tiene(nombre) → bool, leer(nombre) → Uint8Array, guardar(nombre, bytes) }
  async function unaVez({ datos, imagenes, progreso = () => {} }) {
    avisar = progreso;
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
      // Las portadas van en lotes de unos 3 MB. Cada lote queda guardado, así que si se corta se sigue por donde iba.
      let cabeza = r.sha, lote = [], peso = 0, hechas = 0;
      const soltar = async () => { if (!lote.length) return; cabeza = await guardar(r, cabeza, `Trackteca: ${lote.length} imágenes`, lote); hechas += lote.length; lote = []; peso = 0; progreso(`Subiendo portadas ${hechas} de ${subir.length}`); };
      if (subir.length) progreso(`Subiendo portadas 0 de ${subir.length}`);
      for (const n of subir) {
        const bytes = await imagenes.leer(n);
        if (peso && peso + bytes.length > LOTE) await soltar();
        lote.push({ path: IMG + n, contents: aBase64(bytes) }); peso += bytes.length;
      }
      await soltar();
      if (nuevo !== crudo) await guardar(r, cabeza, `Trackteca: ${cambios.subidos} cambios`, [{ path: RUTA, contents: aBase64(new TextEncoder().encode(nuevo)) }]);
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
