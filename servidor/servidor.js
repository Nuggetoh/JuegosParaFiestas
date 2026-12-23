// Servidor de la fiesta: entrega la página compilada y mantiene la partida en memoria.
// No tiene dependencias. Uso: node servidor/servidor.js [puerto]
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Partida } = require('./partida');

const WEB = path.join(__dirname, '..', 'dist', 'juegos-para-fiestas', 'browser');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const LATIDO = 5_000; // el servidor avisa que sigue vivo
const FOTO_MAX = 2_000_000;
const SILENCIO = 25_000; // sin latidos del celular, se considera desconectado

if (!fs.existsSync(path.join(WEB, 'index.html'))) {
  console.error('Falta compilar la página. Ejecuta: npm install && npm run build');
  process.exit(1);
}

// Solo se entregan los archivos que existen en la carpeta compilada
const archivos = new Map();
(function recorrer(dir, url) {
  for (const x of fs.readdirSync(dir, { withFileTypes: true })) {
    if (x.isDirectory()) recorrer(path.join(dir, x.name), `${url}${x.name}/`);
    else archivos.set(url + x.name, path.join(dir, x.name));
  }
})(WEB, '/');
archivos.set('/', path.join(WEB, 'index.html'));

const partida = new Partida();
const conexiones = new Set(); // {ficha, res, visto}
let puerto = Number(process.argv[2]) || 4321;

// Direcciones de este computador. Las de redes virtuales van al final.
function direcciones() {
  const lista = [];
  for (const [red, xs] of Object.entries(os.networkInterfaces()))
    for (const x of xs) {
      if (x.family !== 'IPv4' || x.internal || x.address.startsWith('169.254.')) continue;
      const virtual =
        /vethernet|virtual|vmware|vbox|wsl|docker|tailscale|zerotier|vpn|^br-|^veth/i.test(red);
      const wifi = /wi-?fi|wlan|inal|^en0|^wl/i.test(red);
      lista.push({
        red,
        url: `http://${x.address}:${puerto}`,
        orden: (virtual ? 10 : 0) + (wifi ? 0 : 1),
      });
    }
  return lista.sort((a, b) => a.orden - b.orden).map(({ red, url }) => ({ red, url }));
}

function enviar(c) {
  const vista = partida.vista(c.ficha);
  const datos = { ...vista, ahora: Date.now(), urls: vista.rol === 'host' ? direcciones() : [] };
  c.res.write(`data: ${JSON.stringify(datos)}\n\n`);
}
const avisar = () => conexiones.forEach(enviar);
const conectado = (ficha) => [...conexiones].some((c) => c.ficha === ficha);

function json(res, codigo, cuerpo) {
  res.writeHead(codigo, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(cuerpo));
}
function leer(req, maximo) {
  return new Promise((ok, mal) => {
    const partes = [];
    let largo = 0;
    req.on('data', (d) => {
      partes.push(d);
      if ((largo += d.length) > maximo) {
        mal(new Error('Demasiado largo'));
        req.destroy();
      }
    });
    req.on('end', () => ok(Buffer.concat(partes)));
    req.on('error', mal);
  });
}
const origenValido = (req) =>
  !req.headers.origin || req.headers.origin === `http://${req.headers.host}`;
const fichaValida = (f) => typeof f === 'string' && /^[a-f0-9]{40}$/.test(f);
// Solo se atiende por IP, localhost o el nombre del equipo, para que otra web no dé órdenes
function hostValido(h) {
  const n = String(h || '')
    .replace(/:\d+$/, '')
    .toLowerCase();
  const equipo = os.hostname().toLowerCase();
  return /^\d+\.\d+\.\d+\.\d+$/.test(n) || ['localhost', equipo, `${equipo}.local`].includes(n);
}

const servidor = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!hostValido(req.headers.host)) return json(res, 403, { error: 'Dirección no válida.' });
  let url;
  try {
    url = new URL(req.url, 'http://x');
  } catch {
    return json(res, 400, { error: 'Dirección no válida.' });
  }

  if (req.method === 'GET' && url.pathname === '/api/eventos') {
    const ficha = url.searchParams.get('ficha');
    if (!fichaValida(ficha) || conexiones.size >= 200)
      return json(res, 400, { error: 'No se pudo conectar.' });
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    const c = { ficha, res, visto: Date.now() };
    conexiones.add(c);
    partida.conexion(ficha, true);
    res.on('close', () => {
      conexiones.delete(c);
      if (!conectado(ficha)) partida.conexion(ficha, false);
      avisar();
    });
    return avisar();
  }

  if (req.method === 'POST' && url.pathname === '/api/foto') {
    if (!origenValido(req)) return json(res, 403, { error: 'Origen no permitido.' });
    if (req.headers['content-type'] !== 'image/jpeg')
      return json(res, 415, { error: 'La foto debe ser JPEG.' });
    let imagen;
    try {
      imagen = await leer(req, FOTO_MAX);
    } catch {
      if (!res.destroyed) json(res, 400, { error: 'La foto es muy pesada.' });
      return;
    }
    const error = partida.ponerFoto(req.headers['x-ficha'], imagen);
    if (error) return json(res, 400, { error });
    avisar();
    return json(res, 200, {});
  }
  if (req.method === 'GET' && url.pathname.startsWith('/api/foto/')) {
    const foto = partida.fotos.get(url.pathname.slice(10));
    if (!foto) return json(res, 404, { error: 'No encontrado.' });
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
    return res.end(foto);
  }

  if (req.method === 'POST' && ['/api/accion', '/api/latido'].includes(url.pathname)) {
    if (!origenValido(req)) return json(res, 403, { error: 'Origen no permitido.' });
    if (!/^application\/json/.test(req.headers['content-type'] || ''))
      return json(res, 415, { error: 'Formato no válido.' });
    let cuerpo;
    try {
      cuerpo = JSON.parse(await leer(req, 4000));
    } catch {
      if (!res.destroyed) json(res, 400, { error: 'Datos no válidos.' });
      return;
    }
    if (!fichaValida(cuerpo?.ficha)) return json(res, 400, { error: 'Recarga la página.' });
    for (const c of conexiones) if (c.ficha === cuerpo.ficha) c.visto = Date.now();
    if (url.pathname === '/api/latido') return json(res, 200, {});
    const error = partida.aplicar(cuerpo.ficha, cuerpo.op);
    if (error) return json(res, 400, { error });
    avisar();
    return json(res, 200, {});
  }

  const archivo = req.method === 'GET' && archivos.get(url.pathname);
  if (!archivo) return json(res, 404, { error: 'No encontrado.' });
  const inicio = archivo.endsWith('index.html');
  res.writeHead(200, {
    'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream',
    'Cache-Control': inicio ? 'no-cache' : 'max-age=3600',
  });
  fs.createReadStream(archivo)
    .on('error', () => res.destroy())
    .pipe(res);
});

setInterval(() => {
  for (const c of conexiones) {
    if (Date.now() - c.visto > SILENCIO) c.res.destroy();
    else c.res.write('event: latido\ndata: 1\n\n');
  }
  if (partida.revisarSesiones()) avisar();
}, LATIDO);

let intentos = 0;
servidor.on('error', (e) => {
  if (e.code === 'EADDRINUSE' && intentos++ < 10) return servidor.listen(++puerto, '0.0.0.0');
  console.error('No se pudo iniciar:', e.message);
  process.exit(1);
});
servidor.on('listening', () => {
  const casa = `http://localhost:${puerto}`;
  console.log('\n  La fiesta está lista\n');
  console.log(`  En este computador: ${casa}\n`);
  console.log('  En los aparatos conectados al mismo wifi:');
  for (const d of direcciones()) console.log(`    ${d.url}   (${d.red})`);
  console.log('\n  Deja esta ventana abierta. Para terminar, ciérrala.\n');
  if (process.platform === 'win32' && process.env.ABRIR)
    require('child_process').exec(`start "" "${casa}"`);
});
servidor.listen(puerto, '0.0.0.0');
