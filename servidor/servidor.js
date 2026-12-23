// Servidor de la fiesta: entrega la página compilada y mantiene la partida en memoria.
// No tiene dependencias. Uso: node servidor/servidor.js [puerto]
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Partida } = require('./partida');
const { Tunel, AVISO } = require('./tunel');

const WEB = path.join(__dirname, '..', 'dist', 'juegos-para-fiestas', 'browser');
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const ESPERA = 20_000; // cuánto queda abierta una consulta sin novedades
const SILENCIO = 6_000; // sin consultas de un aparato, se considera desconectado
const MAX_ESPERAS = 150; // el túnel gratuito admite 200 solicitudes a la vez
const FOTO_MAX = 2_000_000;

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
const tunel = new Tunel(process.env.TUNEL);
// Cada aparato mantiene una consulta abierta que se responde cuando algo cambia. Se usa esto
// y no eventos del servidor porque los túneles gratuitos de Cloudflare no los admiten.
const esperas = new Set(); // {ficha, res, reloj}
const presentes = new Map(); // ficha: última vez que se supo del aparato
const arranque = Date.now().toString(36);
let cambios = 0;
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

const version = () => `${arranque}-${cambios}`;
function responder(c) {
  esperas.delete(c);
  clearTimeout(c.reloj);
  presentes.set(c.ficha, Date.now());
  const vista = partida.vista(c.ficha);
  json(c.res, 200, {
    ...vista,
    version: version(),
    ahora: Date.now(),
    tunel: tunel.activo,
    urls: vista.rol === 'host' ? enlaces() : [],
  });
}
const enlaces = () =>
  tunel.activo ? (tunel.url ? [{ red: 'Cloudflare', url: tunel.url }] : []) : direcciones();
function avisar() {
  cambios++;
  [...esperas].forEach(responder);
}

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
  !req.headers.origin ||
  [`http://${req.headers.host}`, `https://${req.headers.host}`].includes(req.headers.origin);
const fichaValida = (f) => typeof f === 'string' && /^[a-f0-9]{40}$/.test(f);
// Solo se atiende por IP, localhost o el nombre del equipo, para que otra web no dé órdenes
function hostValido(h) {
  if (tunel.nombre && h === tunel.nombre) return true;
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

  const porTunel = tunel.esTunel(req);
  if (porTunel) {
    const ip = req.headers['cf-connecting-ip'];
    if (req.method === 'POST' && url.pathname === '/api/red') {
      const ok = tunel.autorizar(url.searchParams.get('codigo'), ip);
      res.writeHead(ok ? 204 : 403);
      return res.end();
    }
    if (!tunel.permite(ip)) {
      if (url.pathname.startsWith('/api/'))
        return json(res, 403, { error: 'Conéctate al wifi de la fiesta.', wifi: true });
      res.writeHead(403, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      return res.end(AVISO);
    }
  } else if (req.method === 'GET' && url.pathname === '/api/enlace') {
    // Solo responde en este computador: la página usa el código para autorizar su red
    return json(res, 200, { tunel: tunel.activo, url: tunel.url, codigo: tunel.codigo });
  }

  if (req.method === 'GET' && url.pathname === '/api/estado') {
    const ficha = url.searchParams.get('ficha');
    if (!fichaValida(ficha)) return json(res, 400, { error: 'Recarga la página.' });
    if (esperas.size >= MAX_ESPERAS) return json(res, 503, { error: 'La sala está llena.' });
    const nuevo = !presentes.has(ficha);
    presentes.set(ficha, Date.now());
    if (nuevo) {
      partida.conexion(ficha, true);
      avisar();
    }
    const c = { ficha, res };
    if (url.searchParams.get('v') !== version()) return responder(c);
    c.reloj = setTimeout(() => responder(c), ESPERA);
    esperas.add(c);
    res.on('close', () => {
      clearTimeout(c.reloj);
      // Si se cortó sin respuesta, el aparato tiene un segundo para volver a consultar
      if (esperas.delete(c)) presentes.set(ficha, Date.now() - SILENCIO + 1000);
    });
    return;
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

  if (req.method === 'POST' && url.pathname === '/api/accion') {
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
  let cambio = false;
  const abiertas = new Set([...esperas].map((c) => c.ficha));
  for (const [ficha, visto] of presentes) {
    if (abiertas.has(ficha) || Date.now() - visto < SILENCIO) continue;
    presentes.delete(ficha);
    partida.conexion(ficha, false);
    cambio = true;
  }
  if (partida.revisarSesiones() || cambio) avisar();
}, 1000);

// Vigila el túnel: seguido hasta que responde, y después por si la casa cambia de dirección
async function vigilarTunel() {
  if (await tunel.revisar()) {
    if (tunel.url) console.log(`\n  Enlace para el wifi de la casa: ${tunel.url}\n`);
    avisar();
  }
  setTimeout(vigilarTunel, tunel.listo ? 60_000 : 3000);
}
if (tunel.activo) vigilarTunel();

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
  if (tunel.activo) console.log('  Preparando el enlace de Cloudflare…');
  else {
    console.log('  En los aparatos conectados al mismo wifi:');
    for (const d of direcciones()) console.log(`    ${d.url}   (${d.red})`);
  }
  console.log('\n  Deja esta ventana abierta. Para terminar, ciérrala.\n');
  if (process.platform === 'win32' && process.env.ABRIR)
    require('child_process').exec(`start "" "${casa}"`);
});
process.on('SIGTERM', () => process.exit(0));
servidor.listen(puerto, '0.0.0.0');
