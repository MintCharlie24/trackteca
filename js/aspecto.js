// Aspecto de la app: temas, color de acento, letra, esquinas y portadas.
// Se guarda en la configuración (viaja entre dispositivos) y se deja una copia lista en localStorage para previo.js.

const tema = (nombre, f, t, ac, claro) => ({ nombre, claro: !!claro, f0: f[0], f1: f[1], f2: f[2], f3: f[3], f4: f[4], t1: t[0], t2: t[1], t3: t[2], ac });
export const TEMAS = {
  noche: tema('Noche', ['#0e141b', '#17202a', '#202c39', '#2d3c4c', '#3c4e61'], ['#e6ebf0', '#a3b3c2', '#8294a5'], '#c3d94e'),
  negro: tema('Negro', ['#000000', '#111111', '#1c1c1c', '#2c2c2c', '#424242'], ['#ededed', '#b2b2b2', '#8e8e8e'], '#f0b429'),
  bosque: tema('Bosque', ['#0c1512', '#14221d', '#1e3029', '#2c443a', '#3e5b4f'], ['#e4eee9', '#a3baaf', '#849d91'], '#e8c15a'),
  oceano: tema('Océano', ['#071520', '#0d2231', '#143143', '#1f465d', '#2f5f7a'], ['#e2eef5', '#9dbacb', '#7f9fb2'], '#4fcfc0'),
  ciruela: tema('Ciruela', ['#13101e', '#1e192e', '#2a2440', '#3b3357', '#514774'], ['#ebe7f4', '#b5abcb', '#978cb0'], '#f29ac0'),
  vino: tema('Vino', ['#180e12', '#26171d', '#35212a', '#4b303c', '#654453'], ['#f3e8ec', '#c7adb7', '#a88b96'], '#f0957f'),
  cafe: tema('Café', ['#17120e', '#231c16', '#31281f', '#46392d', '#5f4f3e'], ['#f1eae1', '#c3b3a0', '#a19080'], '#e8a45c'),
  claro: tema('Claro', ['#eceff3', '#ffffff', '#e2e7ed', '#cdd6de', '#a5b2be'], ['#17202a', '#465563', '#566573'], '#3d6312', true),
  papel: tema('Papel', ['#f1e9d9', '#fbf6ea', '#e8ddc6', '#d6c8aa', '#b3a27f'], ['#2b2419', '#5a4e3b', '#675a44'], '#97391a', true),
};
export const ACENTOS = [['#c3d94e', 'Lima'], ['#f0b429', 'Ámbar'], ['#f08a5c', 'Naranja'], ['#ee6f6f', 'Coral'], ['#f29ac0', 'Rosa'], ['#ab98f2', 'Violeta'], ['#6cb2f0', 'Azul'], ['#4fcfc0', 'Turquesa']];
export const LETRAS = { condensada: 'Condensada', sencilla: 'Sencilla', clasica: 'Clásica' };
export const ESQUINAS = { rectas: 'Rectas', suaves: 'Suaves', redondas: 'Redondas' };
export const TAMANOS = { s: 'Pequeñas', m: 'Medianas', l: 'Grandes' };
export const PIES = { todo: 'Título, año y nota', titulo: 'Solo el título', nada: 'Solo la portada' };

export const PREDETERMINADO = { tema: 'noche', acento: '', letra: 'condensada', esquinas: 'suaves', portadas: 'm', pie: 'todo', muro: true, inicio: 'biblioteca' };
export const aspectoDe = (config) => ({ ...PREDETERMINADO, ...(config && config.aspecto) });

// ---------- Contraste (WCAG) ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const luz = (h) => { const [r, g, b] = rgb(h).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export const mezclar = (a, b, q) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * q)); };
// Oscurece o aclara el acento lo justo para que se lea sobre todos los fondos del tema.
export function acentoLegible(color, t) {
  let c = color;
  for (let q = 0; q <= 1; q += 0.05) { c = mezclar(color, t.claro ? '#000000' : '#ffffff', q); if ([t.f0, t.f1, t.f2].every((f) => contraste(c, f) >= 4.5)) break; }
  return c;
}

export function variables(a, sistemaClaro = false) {
  const t = TEMAS[a.tema === 'auto' ? (sistemaClaro ? 'claro' : 'noche') : a.tema] || TEMAS.noche;
  const ac = acentoLegible(/^#[0-9a-f]{6}$/i.test(a.acento) ? a.acento : t.ac, t), tinta = contraste(ac, '#14170d') >= contraste(ac, '#ffffff') ? '#14170d' : '#ffffff';
  const v = { 'color-scheme': t.claro ? 'light' : 'dark', '--ac': ac, '--ac2': mezclar(ac, t.t1, 0.18), '--tinta': tinta, '--mal': t.claro ? '#b3261e' : '#ee7a70' };
  for (const k of ['f0', 'f1', 'f2', 'f3', 'f4', 't1', 't2', 't3']) v[`--${k}`] = t[k];
  const [r, r2, r3] = { rectas: [0, 0, 0], redondas: [10, 7, 16] }[a.esquinas] || [3, 2, 5]; Object.assign(v, { '--r': `${r}px`, '--r2': `${r2}px`, '--r3': `${r3}px` });
  const [col, colm] = { s: [112, 76], l: [204, 148] }[a.portadas] || [148, 100]; Object.assign(v, { '--col': `${col}px`, '--colm': `${colm}px` });
  const sis = "system-ui, 'Segoe UI', Roboto, sans-serif";
  if (a.letra === 'sencilla') Object.assign(v, { '--cond': sis, '--texto': sis });
  if (a.letra === 'clasica') Object.assign(v, { '--cond': "Georgia, 'Noto Serif', serif", '--texto': sis });
  return v;
}

let ultimo = null;
export function aplicarAspecto(a) {
  ultimo = a;
  const v = variables(a, matchMedia('(prefers-color-scheme: light)').matches), css = Object.entries(v).map(([k, x]) => `${k}:${x}`).join(';'), raiz = document.documentElement;
  const muestraScroll = raiz.style.overflow; raiz.style.cssText = css; raiz.style.overflow = muestraScroll; // la entrada bloquea el desplazamiento
  raiz.dataset.pie = a.pie; raiz.dataset.letra = a.letra;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', v['--f0']);
  try { localStorage.setItem('aspecto', JSON.stringify({ css, pie: a.pie, letra: a.letra })); } catch { /* solo evita el destello al abrir */ }
}
if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (ultimo && ultimo.tema === 'auto') aplicarAspecto(ultimo); });

// Color del tema actual, para lo que se dibuja en un lienzo (resumen del año y tier lists).
export const color = (n) => getComputedStyle(document.documentElement).getPropertyValue(`--${n}`).trim();
