import { D, local, sync, guardarConfig, guardarVarios, guardarItem, conectar, desconectar, sincronizar } from '../estado.js';
import { RAMAS, nuevoId, nuevoItem, nuevoPase } from '../modelo.js';
import { probarTMDB, puente, hayTMDB, hayPuente, hayIGDB, configurar } from '../catalogo.js';
import { compararSteam, mejoraLogros } from '../calculos.js';
import { importarMediaLog, crearCopia, restaurarCopia } from '../copia.js';
import { repasables } from './completar.js';
import { html, poner, $, $$, ico, plural, nf, dur, aviso, confirmar, descargar, acciones, hoy, dialogo } from '../ui.js';

let ramaCrit = 'juegos';
const enl = (u, t) => html`<a href="${u}" target="_blank" rel="noopener noreferrer">${t}</a>`;

// ---------- Steam: propone cambios y tú decides ----------
async function traerSteam() {
  const j = await puente('/steam/horas'), g = (j.response && j.response.games) || [];
  if (!g.length) throw new Error('Steam no devuelve juegos. Revisa que en tu perfil los «detalles de los juegos» sean públicos.');
  const r = compararSteam(D.items, g);
  if (r.bases.length) { r.bases.forEach((x) => { x.it.steamHoras = x.steam; }); guardarVarios(r.bases.map((x) => x.it)); }
  return r;
}
async function dialogoSteam() {
  const { d, fin } = dialogo({ titulo: 'Horas y logros de Steam', cuerpo: html`<div class="carga"></div><p class="sec">Leyendo tu biblioteca de Steam…</p>`, pie: html`<button class="b-ac" data-ok hidden>Aplicar lo marcado</button>` }), c = $('.d-cuerpo', d);
  try {
    const r = await traerSteam(), logros = [];
    for (let i = 0; i < r.conocidos.length && d.isConnected; i += 6) {
      poner(c, html`<div class="progreso"><i style="width:${(100 * i) / r.conocidos.length}%"></i></div><p class="sec">Logros: ${i} de ${r.conocidos.length}</p>`);
      await Promise.all(r.conocidos.slice(i, i + 6).map(async ([it, id]) => { try { const a = (await puente('/steam/logros', { id })).playerstats.achievements; if (a && a.length) { const p = Math.round((100 * a.filter((x) => x.achieved).length) / a.length); if (mejoraLogros(it, p)) logros.push({ it, p }); } } catch { /* juego sin logros */ } }));
    }
    if (!d.isConnected) return;
    if (!r.cambios.length && !r.nuevos.length && !logros.length) { poner(c, html`<p>Todo está al día con Steam.</p>`); return; }
    const bloque = (t, p, l) => (l.length ? html`<section class="crl"><h3>${t}</h3><p class="sec peq">${p}</p>${l}</section>` : ''), ck = (k, i, si, a, b) => html`<label class="check"><input type="checkbox" data-k="${k}" data-i="${i}" ${si ? html`checked` : ''}><span>${a} <span class="sec">${b}</span></span></label>`;
    poner(c, html`${bloque('Horas nuevas', 'Lo jugado en Steam que aún no tenías se suma a tu última partida.', r.cambios.map((x, i) => ck('h', i, true, x.it.titulo, `${dur(x.antes)} → ${dur(x.h)}`)))}${bloque('Logros', 'Porcentaje conseguido en Steam.', logros.map((x, i) => ck('l', i, true, x.it.titulo, `${x.it.logros == null ? 'sin dato' : `${nf(x.it.logros, 0)} %`} → ${x.p} %`)))}${bloque('En Steam y no aquí', 'Se añaden como «En pausa» y sin fechas.', r.nuevos.map((x, i) => ck('n', i, false, x.s.name, dur(x.h))))}`);
    const ok = $('[data-ok]', d); ok.hidden = false;
    ok.onclick = () => {
      const m = (k) => $$(`[data-k=${k}]:checked`, d).map((x) => +x.dataset.i), t = new Set();
      m('h').forEach((i) => { const { it, h, antes, steam } = r.cambios[i]; it.steamHoras = steam; if (!it.pases.length) it.pases.push(nuevoPase()); const p = it.pases[it.pases.length - 1]; p.horas = Math.round(((p.horas || 0) + h - antes) * 10) / 10; t.add(it); });
      m('l').forEach((i) => { logros[i].it.logros = logros[i].p; t.add(logros[i].it); }); if (t.size) guardarVarios([...t]);
      const n = m('n'); n.forEach((i) => { const { s, h } = r.nuevos[i], cdn = `https://cdn.cloudflare.steamstatic.com/steam/apps/${s.appid}`; guardarItem(nuevoItem('juego', { titulo: s.name, estado: 'pausa', plataforma: 'Steam', steamHoras: h, portada: `${cdn}/library_600x900.jpg`, fondo: `${cdn}/library_hero.jpg`, pases: [nuevoPase({ horas: h, anio: s.rtime_last_played ? new Date(s.rtime_last_played * 1000).getFullYear() : null })] })); });
      fin(); aviso(`${plural(t.size + n.length, 'juego actualizado', 'juegos actualizados')}`);
    };
  } catch (e) { if (d.isConnected) poner(c, html`<p>${e.message}</p>`); }
}

export function montar(el) {
  const estado = () => { const s = $('[data-estado]', el); if (s) s.textContent = sync.error || `${sync.texto}.${local.ultima ? ` Última vez: ${new Date(local.ultima).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}.` : ''}`; };
  const pintar = () => {
    const C = D.config, faltan = D.items.filter((i) => !i.fuente && !i.sinCatalogo).length, rep = repasables().length, cl = C.claves, imp = D.items.some((i) => i.antiguos);
    poner(el, html`<div class="pag aj"><div class="cab"><h1>Ajustes</h1></div>
    <section data-s="github"><h2>Guardar en GitHub</h2>${local.token ? html`<p>Conectado a <b>${local.usuario}/${local.repo}</b>. <span data-estado></span></p><div class="fila"><button class="b" data-do="sync">Sincronizar ahora</button><button class="b" data-do="desconectar">Desconectar este dispositivo</button></div>` : html`<p>Tus datos se guardan en un repositorio privado tuyo y se juntan solos entre el ordenador y el móvil. Hasta que lo conectes, viven solo en este navegador.</p>
      <details><summary>Cómo preparar el repositorio y el token</summary><ol><li>Crea en ${enl('https://github.com/new', 'GitHub')} un repositorio <b>Private</b> llamado trackteca-datos y marca «Add a README file».</li><li>Abre ${enl('https://github.com/settings/personal-access-tokens/new', 'Fine-grained tokens')}. Pon la caducidad que quieras; cuando venza tendrás que crear otro.</li><li>En Repository access elige «Only select repositories» y solo trackteca-datos.</li><li>En Permissions añade <b>Contents</b> con «Read and write». Nada más.</li><li>Genera el token y pégalo aquí. En el móvil, repite solo este último paso con el mismo token o con otro.</li></ol></details>
      <form data-f="github" class="crl"><div class="rej2"><label class="campo"><span>Usuario de GitHub</span><input name="usuario" value="${local.usuario}" autocapitalize="none" autocomplete="off" required></label><label class="campo"><span>Repositorio</span><input name="repo" value="${local.repo}" autocapitalize="none" required></label></div><label class="campo"><span>Token</span><input name="token" type="password" autocomplete="off" required></label><div class="fila"><button class="b-ac">Conectar</button><span class="sec peq">El token se queda en este dispositivo.</span></div></form>`}</section>
    <section><h2>Catálogos</h2><p>Videojuegos, libros, cómics y manga funcionan sin cuenta. ${hayIGDB() ? 'Los juegos se buscan en IGDB, con Wikipedia de reserva.' : 'Con IGDB, los juegos salen más completos.'} Para películas y series, TMDB trae los datos en español, las temporadas y mejores imágenes.</p>
      <form data-f="tmdb" class="crl"><label class="campo"><span>Clave de TMDB ${hayTMDB() ? '(puesta)' : ''}</span><input name="tmdb" type="password" autocomplete="off" placeholder="${hayTMDB() ? 'Escribe otra para cambiarla' : ''}"></label><div class="fila"><button class="b">Comprobar y guardar</button>${hayTMDB() ? html`<button type="button" class="b-liso" data-do="quitartmdb">Quitar</button>` : html`<span class="sec peq">Gratis en ${enl('https://www.themoviedb.org/settings/api', 'themoviedb.org')}, apartado API.</span>`}</div></form>
      <details ${hayPuente() ? html`open` : ''}><summary>Videojuegos con IGDB y Steam (opcional)</summary><p class="sec" style="margin-bottom:12px">IGDB trae portadas y datos de casi cualquier juego, también de PlayStation. Steam añade precios, horas y logros. No permiten consultas desde una web, así que hace falta un pequeño intermediario gratuito en Cloudflare. Los pasos están en la guía del proyecto. Si cambias algo en Cloudflare, vuelve a pulsar «Comprobar y guardar».</p>${hayPuente() ? html`<p class="sec" style="margin-bottom:12px">IGDB: <b>${hayIGDB() ? 'conectado' : 'sin conectar'}</b></p>` : ''}<form data-f="puente" class="crl"><label class="campo"><span>Dirección del intermediario</span><input name="puente" type="url" value="${cl.puente}" placeholder="https://trackteca.usuario.workers.dev"></label><label class="campo"><span>Clave que inventaste</span><input name="puenteClave" type="password" autocomplete="off" placeholder="${cl.puenteClave ? 'Puesta. Escribe otra para cambiarla' : ''}"></label><div class="fila"><button class="b">Comprobar y guardar</button>${hayPuente() ? html`<button type="button" class="b-ac" data-do="steam">Actualizar horas y logros</button>` : ''}</div></form></details>
      <p class="peq">Estas claves se sincronizan con tu repositorio privado para no ponerlas en cada dispositivo. ${enl('https://www.themoviedb.org', 'TMDB')} es la fuente de imágenes y datos de cine, sin aval ni certificación suya.</p></section>
    <section><h2>Traer lo de MediaLog</h2><p>${imp ? 'Ya has importado MediaLog. Si repites, solo entra lo nuevo.' : 'Elige la carpeta MediaLogData, la que contiene data.json y covers. MediaLog no se modifica.'}</p><div class="fila"><button class="${imp ? 'b' : 'b-ac'}" data-do="medialog">Elegir carpeta</button><input type="file" data-ml webkitdirectory multiple hidden></div><div data-informe></div></section>
    ${D.items.length ? html`<section><h2>Completar datos</h2><p>${faltan ? `${plural(faltan, 'título no está enlazado', 'títulos no están enlazados')} con ningún catálogo. Te propongo la obra que corresponde a cada uno y tú confirmas.` : rep ? '' : 'Todos los títulos están enlazados con un catálogo.'} ${rep ? `${plural(rep, 'juego se puede', 'juegos se pueden')} repasar con IGDB.` : ''}</p>${faltan || rep ? html`<div><a class="b" href="#/completar">Revisar propuestas</a></div>` : ''}</section>` : ''}
    <section><h2>Criterios de valoración</h2><div class="seg" role="group" aria-label="Rama">${Object.entries(RAMAS).map(([k, r]) => html`<button data-do="ramacrit" data-v="${k}" aria-pressed="${k === ramaCrit}">${r.nombre}</button>`)}</div><div class="crl">${C.criterios[ramaCrit].map((c, i, l) => html`<div><input data-crit="${c.id}" value="${c.nombre}" aria-label="Criterio ${i + 1}"><button class="b-ico" data-do="critsube" data-i="${i}" ${i ? '' : html`disabled`} aria-label="Subir ${c.nombre}">${ico('arriba')}</button><button class="b-ico" data-do="critbaja" data-i="${i}" ${i < l.length - 1 ? '' : html`disabled`} aria-label="Bajar ${c.nombre}">${ico('abajo')}</button><button class="b-ico" data-do="critquita" data-i="${i}" aria-label="Quitar ${c.nombre}">${ico('papelera')}</button></div>`)}</div><div><button class="b" data-do="critmas">${ico('mas')}Añadir criterio</button></div></section>
    <section><h2>Listas</h2>${[['lugares', 'Dónde ves las cosas'], ['plataformas', 'Plataformas de juego']].map(([k, t]) => html`<div class="campo"><span>${t}</span><div class="chips">${C[k].map((x, i) => html`<button class="chip" data-do="quitalista" data-k="${k}" data-i="${i}" aria-label="Quitar ${x}">${x}${ico('cerrar')}</button>`)}<input data-lista="${k}" placeholder="Añadir y pulsar Intro" aria-label="Añadir a ${t}"></div></div>`)}</section>
    <section><h2>Copia de seguridad</h2><p>Un solo archivo con todo, portadas incluidas y sin claves.</p><div class="fila"><button class="b" data-do="copia">${ico('bajar')}Descargar copia</button><button class="b" data-do="restaurar">Restaurar una copia</button><input type="file" data-copia accept=".json,application/json" hidden></div></section></div>`);
    estado();
  };
  const ocupado = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { aviso(e.message, { mal: true }); } finally { b.disabled = false; } };
  const crits = () => D.config.criterios[ramaCrit], guarda = () => { guardarConfig(); pintar(); };
  acciones(el, 'click', {
    sync: () => sincronizar(), desconectar: async () => { if (await confirmar('¿Desconectar este dispositivo?', 'Se borra el token de este navegador. Tus datos siguen aquí y en GitHub.', 'Desconectar')) { await desconectar(); pintar(); } },
    quitartmdb: () => { D.config.claves.tmdb = ''; guarda(); }, steam: dialogoSteam, medialog: () => $('[data-ml]', el).click(), restaurar: () => $('[data-copia]', el).click(),
    copia: (b) => ocupado(b, async () => descargar(`trackteca-${hoy()}.json`, await crearCopia())),
    ramacrit: (b) => { ramaCrit = b.dataset.v; pintar(); }, critmas: () => { crits().push({ id: nuevoId('k'), nombre: 'Nuevo criterio' }); guarda(); const l = $$('[data-crit]', el); l[l.length - 1].select(); },
    critsube: (b) => { const i = +b.dataset.i, l = crits(); [l[i - 1], l[i]] = [l[i], l[i - 1]]; guarda(); }, critbaja: (b) => { const i = +b.dataset.i, l = crits(); [l[i + 1], l[i]] = [l[i], l[i + 1]]; guarda(); },
    critquita: async (b) => { const c = crits()[+b.dataset.i], n = D.items.filter((i) => i.criterios[c.id] != null).length; if (!n || await confirmar(`¿Quitar «${c.nombre}»?`, `Lo has puntuado en ${plural(n, 'ficha', 'fichas')}. Dejará de contar en la media de esas fichas.`, 'Quitar')) { D.config.criterios[ramaCrit] = crits().filter((x) => x !== c); guarda(); } },
    quitalista: (b) => { D.config[b.dataset.k].splice(+b.dataset.i, 1); guarda(); },
  });
  el.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), b = $('button:not([type=button])', f);
    Object.keys(v).forEach((k) => { v[k] = v[k].trim(); });
    if (f.dataset.f === 'github') ocupado(b, async () => { await conectar(v); pintar(); if (sync.fase === 'error') throw new Error(sync.error); aviso('Conectado. A partir de ahora se guarda solo.'); });
    // Se prueba antes de guardar; si falla, se vuelve a lo que había.
    const probar = (nuevas, prueba, bien) => ocupado(b, async () => { const c = { ...D.config.claves, ...nuevas }; configurar(c); try { Object.assign(c, (await prueba()) || {}); } catch (x) { configurar(D.config.claves); throw new Error(x.status === 401 ? 'La clave no es correcta.' : `No responde: ${x.message}`); } D.config.claves = c; guarda(); aviso(typeof bien === 'function' ? bien() : bien); });
    if (f.dataset.f === 'tmdb') { if (!v.tmdb) { $('input', f).focus(); return; } probar({ tmdb: v.tmdb }, async () => { await probarTMDB(); }, 'TMDB funciona.'); }
    if (f.dataset.f === 'puente') { const c = v.puenteClave || D.config.claves.puenteClave; if (!/^https:\/\//.test(v.puente) || !c) { aviso('Hacen falta la dirección, empezando por https://, y la clave.', { mal: true }); return; } let e = {}; probar({ puente: v.puente, puenteClave: c }, async () => { e = await puente('/estado'); return { igdb: !!e.igdb }; }, () => (e.igdb ? `IGDB funciona${e.steam ? ' y Steam está puesto' : ''}.` : e.error ? `El intermediario responde, pero IGDB no: ${e.error}.` : 'El intermediario funciona, pero sin IGDB: faltan TWITCH_ID y TWITCH_SECRET o el código nuevo.')); }
  });
  el.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.crit) { const c = crits().find((x) => x.id === t.dataset.crit); c.nombre = t.value.trim() || c.nombre; t.value = c.nombre; guardarConfig(); }
    if (t.dataset.lista) { const x = t.value.trim(), l = D.config[t.dataset.lista]; if (x && !l.includes(x)) l.push(x); const k = t.dataset.lista; guarda(); $(`[data-lista=${k}]`, el).focus(); }
    if (t.dataset.ml !== undefined && t.files.length) {
      const zona = $('[data-informe]', el), fs = [...t.files];
      try {
        const r = await importarMediaLog(fs, (n, m) => { if (n % 6 === 0 || n === m) poner(zona, html`<div class="progreso"><i style="width:${(100 * n) / m}%"></i></div><p class="sec peq">Portadas: ${n} de ${m}</p>`); });
        pintar(); poner($('[data-informe]', el), html`<div class="crl"><p><b>${plural(r.nuevos, 'registro importado', 'registros importados')}</b> en ${plural(r.fichas, 'ficha', 'fichas')}, con ${plural(r.imagenes, 'imagen', 'imágenes')} y ${plural(r.deseos, 'deseo', 'deseos')}.</p>${r.faltan ? html`<p class="sec">${plural(r.faltan, 'imagen no estaba', 'imágenes no estaban')} en la carpeta.</p>` : ''}${r.unidos.length ? html`<details><summary>${plural(r.unidos.length, 'registro unido a otra ficha', 'registros unidos a otra ficha')}</summary><ol>${r.unidos.map((x) => html`<li>${x}</li>`)}</ol></details>` : ''}${r.revisar ? html`<p class="sec">${plural(r.revisar, 'ficha tiene', 'fichas tienen')} algo dudoso. Las encuentras en la biblioteca con el filtro «Por revisar».</p>` : ''}<div class="fila"><a class="b-ac" href="#/biblioteca">Ver la biblioteca</a><a class="b" href="#/completar">Completar datos</a></div></div>`);
      } catch (x) { poner(zona, ''); aviso(x.message, { mal: true }); }
    }
    if (t.dataset.copia !== undefined && t.files[0]) {
      const f = t.files[0]; t.value = '';
      dialogo({ titulo: 'Restaurar una copia', clase: 'd-min', cuerpo: html`<p>Puedes juntarla con lo que tienes, ganando lo más reciente de cada ficha, o sustituirlo todo por la copia.</p>`, pie: html`<button class="b b-mal" data-r="1">Sustituir todo</button><button class="b-ac" data-r="">Juntar</button>`, montar: (d, fin) => { d.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-r]'); if (!b) return; try { const n = await restaurarCopia(f, !!b.dataset.r); fin(); pintar(); aviso(`Copia restaurada: ${plural(n, 'ficha', 'fichas')}`); } catch (x) { fin(); aviso(x.message, { mal: true }); } }); } });
    }
  });
  pintar();
  return { refrescar: (m) => { if (m === 'sync') estado(); else if (m === 'remoto') pintar(); } };
}
