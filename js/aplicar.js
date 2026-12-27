// Vuelca los datos objetivos de un catálogo en una ficha sin tocar lo personal (nota, fechas, reseña, precio pagado…).
import { nuevaParte, norm, TIPOS, MIN_PAGINA, horasDe, terminado } from './modelo.js';

export function aplicarDatos(it, d) {
  const antes = it.titulo;
  if (d.titulo) {
    it.titulo = d.titulo;
    it.tituloAlt = d.tituloAlt || (norm(antes) !== norm(d.titulo) ? it.tituloAlt || antes : it.tituloAlt) || null;
  }
  if (d.tipo && TIPOS[d.tipo].rama === it.rama) it.tipo = d.tipo;
  for (const k of ['generos', 'creadores']) if (d[k] && d[k].length) it[k] = d[k];
  for (const k of ['anioObra', 'sinopsis', 'minutos', 'paginas', 'fondo']) if (d[k] != null) it[k] = d[k];
  for (const k of ['saga', 'portada', 'precioOriginal']) if (it[k] == null && d[k] != null) it[k] = d[k];
  if (d.fuente) it.fuente = d.fuente;
  const sinPartes = !it.partes.length;
  for (const p of d.partes || []) {
    let q = it.partes.find((x) => x.n === p.n);
    if (!q) { q = nuevaParte(p.n, { vista: sinPartes && terminado(it) && it.rama !== 'lectura' }); it.partes.push(q); }
    for (const k of ['nombre', 'episodios', 'minutos', 'paginas']) if (p[k] != null && q[k] == null) q[k] = p[k];
  }
  it.partes.sort((a, b) => a.n - b.n);
  it.revisar = it.revisar.filter((r) => r !== 'tipo');
  if (!horasDe(it) && terminado(it) && it.pases.length) { const h = horasEstimadas(it); if (h) it.pases[0].horas = h; }
  return it;
}
export function horasParte(it, p) {
  const m = p.minutos || (p.paginas ? p.paginas * (MIN_PAGINA[it.tipo] || 1.5) : null);
  return m ? Math.round((m / 60) * 100) / 100 : null;
}
// Duración de una vuelta completa: suma de temporadas o tomos vistos, o la duración de la obra.
export function horasEstimadas(it) {
  if (it.rama === 'juegos') return null;
  const vistas = it.partes.filter((p) => p.vista);
  const h = vistas.reduce((s, p) => s + (horasParte(it, p) || 0), 0);
  if (h) return Math.round(h * 100) / 100;
  if (it.partes.length) return null;
  const m = it.minutos || (it.paginas ? it.paginas * (MIN_PAGINA[it.tipo] || 1.5) : null);
  return m ? Math.round((m / 60) * 100) / 100 : null;
}
