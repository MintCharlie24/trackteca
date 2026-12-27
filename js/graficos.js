// Gráficos en SVG y HTML, sin librerías. Cada uno tiene también su versión en tabla.
import { html, nf, opciones } from './ui.js';

export const COLOR = { juegos: 'var(--juegos)', pantalla: 'var(--pantalla)', lectura: 'var(--lectura)', uno: 'var(--t3)' };
let tablas = false;
export const modoTabla = (v) => { if (v !== undefined) tablas = v; return tablas; };

// Ancho útil de una tarjeta de n columnas (de 12), para que el texto no se escale en el móvil.
export function ancho(n) { const w = Math.min(1480, innerWidth) - (innerWidth > 900 ? 48 : 28); return Math.round(innerWidth <= 900 ? w - 30 : ((w + 18) * n) / 12 - 18 - 38); }
function escala(max) {
  if (max <= 0) return [0, 1];
  const p = 10 ** Math.floor(Math.log10(max / 4)), paso = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => max / x <= 4.5) || 10 * p, out = [];
  for (let v = 0; v < max + paso; v += paso) { out.push(Math.round(v * 1000) / 1000); if (v >= max) break; }
  return out;
}
const tabla = (cab, filas) => html`<table class="tabla"><thead><tr>${cab.map((c, i) => html`<th class="${i ? 'd' : ''}">${c}</th>`)}</tr></thead><tbody>${filas.map((f) => html`<tr>${f.map((c, i) => html`<td class="${i ? 'd' : ''}">${c}</td>`)}</tr>`)}</tbody></table>`;
export const tarjeta = (titulo, sub, cuerpo, n = 6) => html`<div class="g ${n === 12 ? 'a' : n === 4 ? 'c' : ''}"><h3>${titulo}</h3>${sub ? html`<p>${sub}</p>` : ''}${cuerpo}</div>`;
export const leyenda = (l) => html`<div class="ley">${l.map(([c, t]) => html`<span><i style="background:${c}"></i>${t}</span>`)}</div>`;

// Columnas, simples o apiladas. datos: [{ t, v } | { t, s: [v…] }]
export function columnas(datos, { n = 6, fmt = (v) => nf(v), series, color = COLOR.uno, alto = 190, eje = '' } = {}) {
  const total = (d) => (d.s ? d.s.reduce((a, b) => a + b, 0) : d.v);
  if (tablas) return tabla(['', ...(series ? series.map((s) => s[1]) : ['Valor'])], datos.map((d) => [d.t, ...(d.s || [d.v]).map(fmt)]));
  const W = ancho(n), ticks = escala(Math.max(...datos.map(total), 0)), max = ticks[ticks.length - 1], izq = 12 + Math.max(...ticks.map((t) => nf(t, 1).length)) * 7, H = alto, abajo = 24, arriba = 16;
  const y = (v) => H - abajo - ((H - abajo - arriba) * v) / max, paso = (W - izq) / datos.length, w = Math.min(24, paso * 0.68), cada = Math.ceil(46 / paso), iMax = datos.reduce((m, d, i) => (total(d) > total(datos[m]) ? i : m), 0);
  return html`${series ? leyenda(series) : ''}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${datos.map((d) => `${d.t}: ${fmt(total(d))}`).join(', ')}">
    ${ticks.map((t) => html`<line class="eje" x1="${izq}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${izq - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t, 1)}</text>`)}
    ${datos.map((d, i) => {
      const x = izq + paso * i + (paso - w) / 2, vals = d.s || [d.v]; let ac = 0; const ult = vals.reduce((u, v, k) => (v > 0 ? k : u), -1);
      return html`${vals.map((v, k) => {
        if (!(v > 0)) return '';
        const y0 = y(ac), y1 = y(ac + v); ac += v; const h = Math.max(1, y0 - y1 - (k < ult ? 2 : 0)), r = k === ult ? Math.min(4, h, w / 2) : 0, top = y0 - h;
        return html`<path fill="${series ? series[k][0] : color}" d="M${x} ${y0}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + w - r}Q${x + w} ${top} ${x + w} ${top + r}V${y0}Z"/>`;
      })}${i === iMax && total(d) > 0 ? html`<text class="v" x="${x + w / 2}" y="${y(total(d)) - 5}" text-anchor="middle">${fmt(total(d))}</text>` : ''}${i % cada === 0 ? html`<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${d.t}</text>` : ''}
      <rect class="toca" x="${izq + paso * i}" y="0" width="${paso}" height="${H - abajo}" data-pista="${d.t}${eje}: ${fmt(total(d))}${series ? vals.map((v, k) => (v > 0 ? `\n${series[k][1]}: ${fmt(v)}` : '')).join('') : ''}${d.extra ? `\n${d.extra}` : ''}"/>`;
    })}</svg>`;
}
// Barras horizontales. datos: [[nombre, valor, extra?]]
export function barras(datos, { fmt = (v) => nf(v), color = COLOR.uno, max } = {}) {
  if (!datos.length) return html`<p class="sec">Sin datos todavía.</p>`;
  if (tablas) return tabla(['', 'Valor'], datos.map(([t, v]) => [t, fmt(v)]));
  const m = max || Math.max(...datos.map((d) => d[1]), 0) || 1;
  return html`<div class="hb" style="--c:${color}">${datos.map(([t, v, extra]) => { const p = `${t}: ${fmt(v)}${extra ? `\n${extra}` : ''}`; return html`<span title="${t}" data-pista="${p}">${t}</span><span data-pista="${p}"><i style="width:${(100 * v) / m}%"></i></span><b>${fmt(v)}</b>`; })}</div>`;
}
// Líneas. series: [{ nombre, color, v: [n|null…] }]
export function lineas(etiquetas, series, { n = 6, fmt = (v) => nf(v), min = 0, max: tope, alto = 200 } = {}) {
  if (tablas) return tabla(['', ...series.map((s) => s.nombre)], etiquetas.map((e, i) => [e, ...series.map((s) => (s.v[i] == null ? '—' : fmt(s.v[i])))]));
  const W = ancho(n), ticks = tope ? [0, 2.5, 5, 7.5, 10].filter((t) => t >= min && t <= tope) : escala(Math.max(...series.flatMap((s) => s.v.filter((v) => v != null)), 0)), max = tope || ticks[ticks.length - 1], izq = 12 + Math.max(...ticks.map((t) => nf(t, 1).length)) * 7, der = 14, H = alto, ab = 24, ar = 14;
  const x = (i) => izq + 6 + (etiquetas.length > 1 ? ((W - izq - der - 6) * i) / (etiquetas.length - 1) : (W - izq) / 2), y = (v) => H - ab - ((H - ab - ar) * (v - min)) / (max - min), paso = (W - izq - der) / etiquetas.length, cada = Math.ceil(48 / paso);
  return html`${series.length > 1 ? leyenda(series.map((s) => [s.color, s.nombre])) : ''}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${series.map((s) => `${s.nombre}: ${s.v.map((v, i) => (v == null ? '' : `${etiquetas[i]} ${fmt(v)}`)).filter(Boolean).slice(-12).join(', ')}`).join('. ')}">
    ${ticks.map((t) => html`<line class="eje" x1="${izq}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${izq - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t, 1)}</text>`)}
    ${etiquetas.map((e, i) => (i % cada === 0 && (i + cada < etiquetas.length + cada / 2 || i === etiquetas.length - 1) ? html`<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${e}</text>` : ''))}
    ${series.map((s) => { let d = '', pl = false; s.v.forEach((v, i) => { if (v == null) { pl = false; return; } d += `${pl ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`; pl = true; }); const u = s.v.reduce((k, v, i) => (v == null ? k : i), 0); return html`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${(s.v.filter((v) => v != null).length <= 14 ? s.v.map((v, i) => [v, i]) : [[s.v[u], u]]).map(([v, i]) => (v == null ? '' : html`<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="var(--f1)" stroke-width="2"/>`))}`; })}
    ${etiquetas.map((e, i) => html`<rect class="toca" x="${x(i) - paso / 2}" y="0" width="${paso}" height="${H - ab}" data-pista="${e}${series.map((s) => (s.v[i] == null ? '' : `\n${series.length > 1 ? `${s.nombre}: ` : ''}${fmt(s.v[i])}`)).join('')}"/>`)}</svg>`;
}
// Dispersión con eje X logarítmico. puntos: [{ x, y, t, c, id }]
export function dispersion(puntos, { n = 12, alto = 300, ejeX, ejeY } = {}) {
  if (tablas) return tabla(['', ejeX, ejeY], puntos.map((p) => [p.t, nf(p.x), nf(p.y)]));
  const W = ancho(n), H = alto, izq = 34, ab = 40, ar = 10, xs = puntos.map((p) => p.x), a = Math.log10(Math.min(...xs) * 0.8), b = Math.log10(Math.max(...xs) * 1.25);
  const x = (v) => izq + ((W - izq - 10) * (Math.log10(v) - a)) / (b - a), y = (v) => H - ab - ((H - ab - ar) * v) / 10;
  return html`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${ejeX} frente a ${ejeY} de ${puntos.length} títulos">${[0, 2.5, 5, 7.5, 10].map((t) => html`<line class="eje" x1="${izq}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text x="${izq - 8}" y="${y(t) + 4}" text-anchor="end">${nf(t)}</text>`)}
    ${[0.1, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500, 1000].filter((t) => Math.log10(t) >= a && Math.log10(t) <= b).map((t) => html`<text x="${x(t)}" y="${H - 22}" text-anchor="middle">${nf(t)}</text>`)}<text x="${W}" y="${H - 4}" text-anchor="end">${ejeX}</text>
    ${puntos.map((p) => html`<a href="#/ficha/${p.id}"><circle cx="${x(p.x)}" cy="${y(p.y)}" r="5" fill="${p.c}" stroke="var(--f1)" stroke-width="1.5"/><circle cx="${x(p.x)}" cy="${y(p.y)}" r="10" class="toca" data-pista="${p.t}\n${nf(p.x)} h · nota ${nf(p.y)}"/></a>`)}</svg>`;
}
// Mapa de actividad diaria. cuenta: Map(iso → n)
export function calor(cuenta, desde, hasta, isoDe) {
  const T = ['var(--f2)', ...[30, 52, 75].map((p) => `color-mix(in srgb, var(--ac) ${p}%, var(--f2))`), 'var(--ac)'], ini = new Date(desde); ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7));
  const c = [], meses = []; let col = 0, mes = -1;
  for (const d = new Date(ini); d <= hasta; d.setDate(d.getDate() + 1)) {
    const f = (d.getDay() + 6) % 7, k = isoDe(d), n = cuenta.get(k) || 0; if (f === 0 && c.length) col++;
    if (d.getMonth() !== mes && d >= desde && d.getDate() <= 7) { mes = d.getMonth(); meses.push([col, d.toLocaleDateString('es-ES', { month: 'short' })]); }
    if (d >= desde) c.push([col, f, n, k]);
  }
  return html`<div class="calor"><svg viewBox="0 0 ${(col + 1) * 15} 122" role="img" aria-label="${[...cuenta.values()].filter(Boolean).length} días con actividad">${meses.map(([x, t]) => html`<text x="${x * 15}" y="10">${t}</text>`)}${c.map(([x, y, n, k]) => html`<rect x="${x * 15}" y="${17 + y * 15}" width="13" height="13" rx="2" fill="${T[Math.min(4, n)]}" data-pista="${new Date(`${k}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}: ${n ? `${n} ${n === 1 ? 'registro' : 'registros'}` : 'nada'}"/>`)}</svg></div>`;
}
export const elegir = (nombre, lista, sel, vacio) => html`<select data-sel="${nombre}" style="width:auto;margin-bottom:12px" aria-label="${vacio}">${opciones(lista, sel, vacio)}</select>`;
