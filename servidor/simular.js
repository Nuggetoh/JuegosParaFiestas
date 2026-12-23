// Tres celulares simulados, para probar una yincana con una sola persona.
// Votan, eligen y presionan solos. Si comparten equipo contigo, te dejan ser líder.
// Uso: node servidor/simular.js [dirección de la página]
const crypto = require('crypto');

const PAGINA = process.argv[2] || 'http://localhost:4321';
const COLORES = ['#1f6fd6', '#17834a', '#c85200'];
const SIMULADOS = [
  { apodo: 'Pancha (sim)', sexo: 'mujer' },
  { apodo: 'Tito (sim)', sexo: 'hombre' },
  { apodo: 'Lola (sim)', sexo: 'mujer' },
];
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const entre = (a, b) => a + Math.random() * (b - a);
const esSimulado = (p) => p.apodo.endsWith('(sim)');

class Celular {
  constructor(datos, numero) {
    Object.assign(this, datos, { numero });
    this.ficha = crypto.randomBytes(20).toString('hex');
    this.pendiente = null; // acción que espera su turno, como texto
  }

  // Qué haría una persona con lo que ve ahora: {op, ms} o nada
  decidir(v) {
    const yo = v.personas.find((p) => p.id === v.yo);
    const hacer = (tipo, datos = {}, ms = entre(1000, 2500)) => ({ op: { tipo, ...datos }, ms });
    if (v.rol === 'nadie') return hacer('entrar', { apodo: this.apodo, sexo: this.sexo });
    if (!yo) return;
    if (yo.revisar) return hacer('conservar');

    // El último se adapta para que siempre se pueda jugar hombres contra mujeres
    if (this.numero === 2 && ['sala', 'modo'].includes(v.fase)) {
      const real = v.personas.find((p) => !esSimulado(p));
      const sexo = real?.sexo === 'mujer' ? 'hombre' : 'mujer';
      if (yo.sexo !== sexo) return hacer('cambiar', { apodo: this.apodo, sexo }, 300);
    }
    if (v.fase === 'equipos' && v.modo === 'elegir') {
      const cuantos = (e) => v.personas.filter((p) => p.equipo === e && p.id !== yo.id).length;
      if (yo.equipo === null)
        return hacer(
          'elegirEquipo',
          { equipo: cuantos(0) <= cuantos(1) ? 0 : 1 },
          1500 * (this.numero + 1),
        );
      if (cuantos(yo.equipo) > cuantos(1 - yo.equipo) + 1 && this.numero === 2)
        return hacer('elegirEquipo', { equipo: 1 - yo.equipo });
      return;
    }

    const equipo = v.equipos[yo.equipo];
    if (!equipo) return;
    const gente = v.personas.filter((p) => p.equipo === yo.equipo && p.conectado);
    if (v.fase === 'lider' && !equipo.lider && !equipo.miVoto)
      return hacer('votar', { id: (gente.find((p) => !esSimulado(p)) ?? gente[0]).id });

    if (equipo.lider === yo.id) {
      const botonListo = gente.some((p) => p.id === equipo.boton);
      if (['preparar', 'juego'].includes(v.fase) && !botonListo)
        return hacer('elegirBoton', { id: (gente.find(esSimulado) ?? yo).id });
      if (v.fase === 'preparar') {
        if (!equipo.nombre) return hacer('nombreEquipo', { nombre: 'Los Simulados' });
        const rival = v.equipos[1 - yo.equipo];
        if (!equipo.color)
          return hacer('colorEquipo', { color: COLORES.find((c) => c !== rival.color) });
        if (!equipo.comenzar) return hacer('comenzar', {}, 4000);
      }
    }
    // Presiona sin apuro, para que alcances a ganar algunas veces
    if (v.fase === 'juego' && equipo.boton === yo.id && ['cuenta', 'activo'].includes(v.paso))
      return hacer(
        'presionar',
        { ronda: v.ronda, n: equipo.pulsos + 1 },
        Math.max(0, (v.desde ?? 0) - v.ahora) + entre(5000, 12000),
      );
  }

  revisar(v) {
    const accion = this.decidir(v);
    const texto = accion ? JSON.stringify(accion.op) : null;
    if (texto === this.pendiente) return;
    clearTimeout(this.reloj);
    this.pendiente = texto;
    if (accion) this.reloj = setTimeout(() => this.enviar(accion.op), accion.ms);
  }
  async enviar(op) {
    try {
      const r = await fetch(PAGINA + '/api/accion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op, ficha: this.ficha }),
      });
      const { error } = await r.json();
      if (error) console.log(`${this.apodo}: ${error}`);
    } catch {
      // La consulta de estado avisa si la página se cerró
    }
    this.pendiente = null;
  }

  async participar() {
    let version = '';
    let fallas = 0;
    while (fallas < 20) {
      try {
        const q = new URLSearchParams({ ficha: this.ficha, v: version });
        const r = await fetch(`${PAGINA}/api/estado?${q}`, { signal: AbortSignal.timeout(30_000) });
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        fallas = 0;
        version = v.version;
        this.revisar(v);
      } catch {
        fallas++;
        await espera(1500);
      }
    }
    clearTimeout(this.reloj);
  }
}

console.log('Tres celulares simulados en ' + PAGINA + '. Para sacarlos, cierra esta ventana.');
Promise.all(SIMULADOS.map((s, i) => new Celular(s, i).participar())).then(() =>
  console.log('La página se cerró.'),
);
