// Pantalla de entrada: muro de portadas en diagonal, lo que tienes a medias y un botón para entrar.
import { D } from '../estado.js';
import { TIPOS, aniosDe, ultimaFecha } from '../modelo.js';
import { tramos, suma } from '../calculos.js';
import { html, poner, $, cara, nf, cuando, hoy } from '../ui.js';

const mezclar = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function mostrarEntrada() {
  const E = $('#entrada'); if (!E.hidden) return;
  const con = mezclar([...D.items, ...D.deseos].filter((i) => i.portada)), lado = Math.max(innerWidth, innerHeight) * 1.5, w = Math.min(178, Math.max(112, innerWidth * 0.12)) + 14;
  const n = Math.ceil(lado / w) + 1, filas = Math.ceil((Math.hypot(innerWidth, innerHeight) * 1.08) / ((w - 14) * 1.5 + 14)), banco = con.length ? con : [];
  let k = 0; const fila = () => Array.from({ length: n }, () => banco[k++ % banco.length]);
  const a = +hoy().slice(0, 4), curso = D.items.filter((i) => i.estado === 'encurso').sort((x, y) => ultimaFecha(y).localeCompare(ultimaFecha(x))).slice(0, innerHeight < 700 ? 2 : 4), este = D.items.filter((i) => aniosDe(i).includes(a)).length, horas = suma(tramos(D.items, hoy()).filter((t) => t.a === a).map((t) => t.h));
  const sub = (i) => { const p = i.partes.find((x) => !x.vista), e = i.pases[i.pases.length - 1]; return [TIPOS[i.tipo].nombre, p && i.partes.some((x) => x.vista) ? `siguiente: ${i.rama === 'lectura' ? 'tomo' : 'temporada'} ${p.n}` : e && (e.inicio || e.anio) ? cuando(e).toLowerCase() : null].filter(Boolean).join(' · '); };
  poner(E, html`${banco.length ? html`<div class="muro" aria-hidden="true">${Array.from({ length: filas }, (_, i) => { const f = fila(); return html`<div style="--v:${Math.round(n * (7 + (i % 3)))}s">${[...f, ...f].map((x) => cara(x))}</div>`; })}</div>` : ''}<div class="velo"></div>
    <div class="ent"><h1>Trackteca</h1><div class="cifras"><div><b>${nf(D.items.length, 0)}</b><span>títulos</span></div><div><b>${nf(este, 0)}</b><span>en ${a}</span></div><div><b>${nf(horas, 0)} h</b><span>este año</span></div></div>
    ${curso.length ? html`<div class="curso"><h3>En curso</h3>${curso.map((i) => html`<a class="lin" href="#/ficha/${i.id}">${cara(i, 'mini')}<span><b>${i.titulo}</b><small class="sec">${sub(i)}</small></span></a>`)}</div>` : ''}<button class="b-ac" data-entrar>Entrar</button></div>`);
  E.hidden = false; E.classList.remove('sale'); document.documentElement.style.overflow = 'hidden';
  const resto = () => ['#barra', '#vista', '#pestanas', '#ramas'].map((s) => $(s)).filter(Boolean); resto().forEach((x) => { x.inert = true; });
  const salir = () => { if (E.classList.contains('sale')) return; E.classList.add('sale'); document.documentElement.style.overflow = ''; resto().forEach((x) => { x.inert = false; }); removeEventListener('keydown', tecla); setTimeout(() => { E.hidden = true; E.replaceChildren(); }, 460); };
  const tecla = (e) => { if (e.key === 'Escape') salir(); };
  addEventListener('keydown', tecla);
  E.onclick = (e) => { if (e.target.closest('[data-entrar], a')) salir(); };
  $('[data-entrar]', E).focus({ preventScroll: true });
}
