// Acceso por un túnel de Cloudflare limitado a quienes comparten el wifi de este computador.
// Todos los aparatos de un mismo wifi salen a internet con la misma dirección pública, y
// Cloudflare informa esa dirección en CF-Connecting-IP. Se acepta solo la de la casa.
const crypto = require('crypto');
const net = require('net');

class Tunel {
  constructor(control) {
    this.control = control; // dirección de cloudflared que informa el enlace, o nada sin túnel
    this.nombre = null; // algo.trycloudflare.com
    this.listo = false; // el enlace ya responde y se conoce la red de la casa
    this.codigo = crypto.randomBytes(16).toString('hex');
    this.redes = new Map(); // IPv4 e IPv6 de la casa
    this.permitidas = new net.BlockList();
  }
  get activo() {
    return !!this.control;
  }
  get url() {
    return this.listo ? `https://${this.nombre}` : null;
  }
  esTunel(req) {
    return !!req.headers['cf-connecting-ip'] || (!!this.nombre && req.headers.host === this.nombre);
  }

  // Quien conoce el código está en la casa: este servidor o la página abierta en localhost
  autorizar(codigo, ip) {
    const familia = net.isIP(ip || '');
    if (codigo !== this.codigo || !familia) return false;
    this.redes.set(familia, ip);
    this.permitidas = new net.BlockList();
    for (const [f, x] of this.redes) {
      if (f === 4) this.permitidas.addAddress(x, 'ipv4');
      else this.permitidas.addSubnet(x, 64, 'ipv6'); // cada aparato tiene su IPv6 en la misma red
    }
    return true;
  }
  permite(ip) {
    const familia = net.isIP(ip || '');
    return !!familia && this.permitidas.check(ip, familia === 4 ? 'ipv4' : 'ipv6');
  }

  // Pregunta el enlace a cloudflared y lo visita para conocer la dirección pública de la casa
  async revisar(visitar = fetch) {
    const antes = this.url;
    try {
      const r = await visitar(`${this.control}/quicktunnel`, {
        signal: AbortSignal.timeout(4000),
      });
      const { hostname } = await r.json();
      if (hostname !== this.nombre) {
        this.nombre = hostname || null;
        this.listo = false;
      }
      if (this.nombre) {
        const visita = await visitar(`https://${this.nombre}/api/red?codigo=${this.codigo}`, {
          method: 'POST',
          signal: AbortSignal.timeout(8000),
        });
        if (visita.ok) this.listo = true;
      }
    } catch {
      // Es normal mientras el túnel arranca. Se vuelve a intentar.
    }
    return this.url !== antes;
  }
}

const AVISO = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Conéctate al wifi</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;padding:24px;background:#f2553d;color:#36101a;font:18px/1.5 system-ui,sans-serif}h1{margin:0;font-size:40px;line-height:1.1;color:#fff}p,ul{margin:0;max-width:34em}a{justify-self:start;background:#fff;color:#36101a;font-weight:700;padding:14px 22px;border-radius:12px;text-decoration:none}</style>
<h1>Conéctate al wifi de la fiesta</h1><p>Esta página solo abre desde el wifi de la casa. Si ya estás conectado:</p>
<ul><li>Apaga los datos móviles.</li><li>Apaga la VPN.</li><li>En iPhone, desactiva Relay privado de iCloud para esta red.</li></ul><a href="/">Intentar otra vez</a></html>`;

module.exports = { Tunel, AVISO };
