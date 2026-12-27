// Servidor local para probar Trackteca en este ordenador: node servidor.mjs → http://localhost:5600
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('.', import.meta.url)), puerto = +process.env.PORT || 5600;
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
http.createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), f = normalize(join(raiz, p === '/' ? 'index.html' : p));
  if (!f.startsWith(raiz) || f.split(sep).some((x) => x.startsWith('.git'))) { r.writeHead(403).end(); return; }
  try { const b = await readFile(f); r.writeHead(200, { 'Content-Type': TIPO[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(b); } catch { r.writeHead(404).end('No existe'); }
}).listen(puerto, '127.0.0.1', () => console.log(`Trackteca en http://localhost:${puerto}`));
