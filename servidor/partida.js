// Reglas de la yincana. Todo ocurre en memoria: al cerrar el servidor no queda nada guardado.
const crypto = require('crypto');
const JUEGOS = require('../compartido/yincana.json');

const MAX_EQUIPO = 5;
const MIN_EQUIPO = 2;
const JUEGOS_POR_YINCANA = 6;
const GRACIA = 120_000; // tiempo sin conexión tras el que termina la sesión de un celular
const CUENTA = 4_000; // cuenta regresiva antes de activar los botones

const azar = (n) => crypto.randomInt(n);
const nuevoId = () => crypto.randomBytes(5).toString('hex');
const limpiar = (v, n) =>
  String(v ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);
const clave = (v) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
function mezclar(lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const k = azar(i + 1);
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

class Partida {
  constructor(reloj = Date.now) {
    this.ahora = reloj;
    this.fase = 'sala'; // sala, modo, equipos, lider, preparar, juego, final
    this.modo = null; // azar, elegir, mixto (hombres contra mujeres)
    this.host = null; // {ficha, conectado}
    this.personas = []; // {id, ficha, apodo, sexo, equipo, conectado, visto, revisar}
    this.equipos = [];
    this.juegos = [];
    this.ronda = 0;
    this.paso = 'tutorial'; // tutorial, cuenta, activo, ganado
    this.desde = null;
    this.ganadores = []; // equipo ganador de cada ronda
  }

  /* ---------- consultas ---------- */
  porFicha(f) {
    return this.personas.find((p) => p.ficha === f);
  }
  porId(id) {
    return this.personas.find((p) => p.id === id);
  }
  miembros(e) {
    return this.personas.filter((p) => p.equipo === e);
  }
  get enPartida() {
    return ['equipos', 'lider', 'preparar', 'juego', 'final'].includes(this.fase);
  }
  puntos(e) {
    return this.ganadores.filter((g) => g === e).length;
  }
  listos() {
    return this.equipos.length === 2 && this.equipos.every((e) => e.nombre && e.boton);
  }

  // Lo que ve un aparato. Las fichas son secretas y nunca salen de aquí.
  vista(ficha) {
    const yo = this.porFicha(ficha);
    return {
      fase: this.fase,
      modo: this.modo,
      rol: this.host?.ficha === ficha ? 'host' : yo ? 'persona' : 'nadie',
      yo: yo?.id ?? null,
      hostConectado: !!this.host?.conectado,
      personas: this.personas.map(({ id, apodo, sexo, equipo, conectado, revisar }) => ({
        id,
        apodo,
        sexo,
        equipo,
        conectado,
        revisar,
      })),
      equipos: this.equipos.map((e, i) => ({
        nombre: e.nombre,
        lider: e.lider,
        boton: e.boton,
        votos: Object.keys(e.votos).length,
        miVoto: yo?.equipo === i ? (e.votos[yo.id] ?? null) : null,
        puntos: this.puntos(i),
      })),
      juegos: this.juegos,
      ronda: this.ronda,
      paso: this.paso,
      desde: this.desde,
      ganadores: this.ganadores,
      listos: this.listos(),
    };
  }

  /* ---------- conexión ---------- */
  conexion(ficha, conectado) {
    if (this.host?.ficha === ficha) this.host.conectado = conectado;
    const p = this.porFicha(ficha);
    if (p) {
      p.conectado = conectado;
      p.visto = this.ahora();
    }
  }
  // Termina las sesiones que llevan demasiado tiempo sin conexión. Devuelve si algo cambió.
  revisarSesiones() {
    let cambio = false;
    for (const p of [...this.personas]) {
      if (p.conectado || !p.ficha || this.ahora() - p.visto < GRACIA) continue;
      cambio = true;
      if (this.enPartida && p.equipo != null)
        p.ficha = null; // su lugar la espera
      else this.personas = this.personas.filter((x) => x !== p);
    }
    return cambio;
  }

  /* ---------- acciones ---------- */
  // Devuelve un texto cuando la acción no se puede hacer
  aplicar(ficha, op) {
    const tipo = op?.tipo;
    if (Object.hasOwn(ENTRADA, tipo)) return ENTRADA[tipo].call(this, op, ficha);
    if (Object.hasOwn(PERSONA, tipo)) {
      const yo = this.porFicha(ficha);
      return yo ? PERSONA[tipo].call(this, op, yo) : 'Primero escribe tu apodo.';
    }
    if (Object.hasOwn(HOST, tipo)) {
      return this.host?.ficha === ficha
        ? HOST[tipo].call(this, op)
        : 'Solo el HOST puede hacer eso.';
    }
    return 'Acción no válida.';
  }

  apodoLibre(apodo, salvo) {
    return !this.personas.some((p) => p !== salvo && clave(p.apodo) === clave(apodo));
  }
  limpiarYincana() {
    this.equipos = [];
    this.juegos = [];
    this.ganadores = [];
    this.ronda = 0;
    this.paso = 'tutorial';
    this.desde = null;
    this.modo = null;
    this.personas = this.personas.filter((p) => p.ficha);
    for (const p of this.personas) p.equipo = null;
  }
  formarEquipos(modo) {
    for (const p of this.personas) p.equipo = null;
    const gente = mezclar(this.personas.filter((p) => p.conectado));
    if (modo === 'azar') {
      gente.slice(0, MAX_EQUIPO * 2).forEach((p, i) => (p.equipo = i % 2));
    } else if (modo === 'mixto') {
      const resto = [];
      for (const p of gente) {
        const e = p.sexo === 'mujer' ? 0 : p.sexo === 'hombre' ? 1 : null;
        if (e === null) resto.push(p);
        else if (this.miembros(e).length < MAX_EQUIPO) p.equipo = e;
      }
      for (const p of resto) {
        const e = this.miembros(0).length <= this.miembros(1).length ? 0 : 1;
        if (this.miembros(e).length < MAX_EQUIPO) p.equipo = e;
      }
    }
  }
  sortearJuegos(cantidad, evitar = []) {
    const menor = Math.min(this.miembros(0).length, this.miembros(1).length);
    return mezclar(
      JUEGOS.filter((j) => j.jugadores[0] <= menor && !evitar.includes(j.id)).map((j) => j.id),
    ).slice(0, cantidad);
  }
  cerrarVotacion(i) {
    const e = this.equipos[i];
    const cuenta = {};
    for (const v of Object.values(e.votos)) cuenta[v] = (cuenta[v] || 0) + 1;
    const max = Math.max(0, ...Object.values(cuenta));
    const conectados = this.miembros(i).filter((p) => p.conectado);
    const candidatos = max
      ? Object.keys(cuenta).filter((k) => cuenta[k] === max)
      : (conectados.length ? conectados : this.miembros(i)).map((p) => p.id);
    e.lider = candidatos[azar(candidatos.length)];
    if (this.equipos.every((x) => x.lider)) {
      this.fase = 'preparar';
      if (!this.juegos.length) this.juegos = this.sortearJuegos(JUEGOS_POR_YINCANA);
    }
  }
  ganar(e) {
    this.ganadores[this.ronda] = e;
    this.paso = 'ganado';
    this.desde = null;
  }
}

const datosPersona = (partida, op, salvo) => {
  const apodo = limpiar(op.apodo, 16);
  if (!apodo) return { error: 'Escribe tu apodo.' };
  if (!['hombre', 'mujer', 'otro'].includes(op.sexo)) return { error: 'Elige una opción de sexo.' };
  if (!partida.apodoLibre(apodo, salvo)) return { error: 'Ese apodo ya está en uso. Elige otro.' };
  return { apodo, sexo: op.sexo };
};

const ENTRADA = {
  entrar(op, ficha) {
    if (this.porFicha(ficha) || this.host?.ficha === ficha) return 'Este aparato ya está dentro.';
    if (this.personas.length >= 60) return 'La sala está llena.';
    const d = datosPersona(this, op);
    if (d.error) return d.error;
    this.personas.push({
      id: nuevoId(),
      ficha,
      ...d,
      equipo: null,
      conectado: true,
      visto: this.ahora(),
      revisar: false,
    });
  },
  // Recupera el lugar de alguien que perdió la conexión
  volver(op, ficha) {
    if (this.porFicha(ficha) || this.host?.ficha === ficha) return 'Este aparato ya está dentro.';
    const p = this.porId(op.id);
    if (!p) return 'Ese lugar ya no está disponible.';
    if (p.conectado) return 'Esa persona sigue conectada.';
    p.ficha = ficha;
    p.conectado = true;
    p.visto = this.ahora();
  },
  serHost(op, ficha) {
    if (this.porFicha(ficha)) return 'Este aparato ya participa. Usa otra pantalla como HOST.';
    if (this.host?.conectado && this.host.ficha !== ficha) return 'Ya hay un HOST conectado.';
    this.host = { ficha, conectado: true };
  },
};

const PERSONA = {
  // Antes de la siguiente yincana cada persona conserva o cambia su apodo
  conservar(op, yo) {
    yo.revisar = false;
  },
  cambiar(op, yo) {
    if (this.enPartida) return 'Podrás cambiar tu apodo al iniciar la siguiente yincana.';
    const d = datosPersona(this, op, yo);
    if (d.error) return d.error;
    Object.assign(yo, d, { revisar: false });
  },
  elegirEquipo(op, yo) {
    if (this.fase !== 'equipos' || this.modo !== 'elegir') return 'Ahora no se eligen equipos.';
    if (op.equipo !== 0 && op.equipo !== 1) {
      yo.equipo = null;
      return;
    }
    if (yo.equipo !== op.equipo && this.miembros(op.equipo).length >= MAX_EQUIPO)
      return 'Ese equipo ya tiene 5 participantes.';
    yo.equipo = op.equipo;
  },
  votar(op, yo) {
    const e = this.equipos[yo.equipo];
    if (this.fase !== 'lider' || !e || e.lider) return 'La votación ya terminó.';
    if (this.porId(op.id)?.equipo !== yo.equipo) return 'Vota por alguien de tu equipo.';
    e.votos[yo.id] = op.id;
    if (this.miembros(yo.equipo).every((p) => !p.conectado || e.votos[p.id]))
      this.cerrarVotacion(yo.equipo);
  },
  nombreEquipo(op, yo) {
    const e = this.equipos[yo.equipo];
    if (this.fase !== 'preparar' || e?.lider !== yo.id) return 'Solo el líder pone el nombre.';
    const nombre = limpiar(op.nombre, 22);
    if (!nombre) return 'Escribe el nombre del equipo.';
    if (this.equipos.some((x) => x !== e && x.nombre && clave(x.nombre) === clave(nombre)))
      return 'El otro equipo ya usa ese nombre.';
    e.nombre = nombre;
  },
  elegirBoton(op, yo) {
    const e = this.equipos[yo.equipo];
    const p = this.porId(op.id);
    if (e?.lider !== yo.id) return 'Solo el líder elige el botón.';
    if (this.fase === 'juego') {
      if (this.porId(e.boton)?.conectado) return 'El botón de tu equipo sigue conectado.';
    } else if (this.fase !== 'preparar') return 'Ahora no se elige el botón.';
    if (p?.equipo !== yo.equipo || !p.conectado) return 'Elige un celular conectado de tu equipo.';
    e.boton = p.id;
  },
  presionar(op, yo) {
    const e = this.equipos[yo.equipo];
    if (!e || e.boton !== yo.id) return 'Este celular no es el botón del equipo.';
    if (this.fase !== 'juego' || op.ronda !== this.ronda) return;
    if (this.paso === 'cuenta' && this.ahora() >= this.desde) this.paso = 'activo';
    if (this.paso === 'activo') this.ganar(yo.equipo);
  },
};

const HOST = {
  dejarHost() {
    this.host = null;
  },
  nueva() {
    if (!['sala', 'final'].includes(this.fase)) return;
    const siguiente = this.fase === 'final';
    this.limpiarYincana();
    if (siguiente) for (const p of this.personas) p.revisar = true;
    this.fase = 'modo';
  },
  cancelar() {
    this.limpiarYincana();
    for (const p of this.personas) p.revisar = false;
    this.fase = 'sala';
  },
  modo(op) {
    if (!['modo', 'equipos'].includes(this.fase)) return;
    if (!['azar', 'elegir', 'mixto'].includes(op.modo)) return 'Elige cómo formar los equipos.';
    this.formarEquipos(op.modo);
    for (const p of this.personas) p.revisar = false; // quien no respondió conserva su apodo
    this.modo = op.modo;
    this.fase = 'equipos';
  },
  confirmarEquipos() {
    if (this.fase !== 'equipos') return;
    if (this.miembros(0).length < MIN_EQUIPO || this.miembros(1).length < MIN_EQUIPO)
      return 'Cada equipo necesita al menos 2 participantes.';
    this.equipos = [0, 1].map(() => ({ nombre: '', lider: null, boton: null, votos: {} }));
    this.fase = 'lider';
  },
  cerrarVotacion(op) {
    if (this.fase === 'lider' && this.equipos[op.equipo] && !this.equipos[op.equipo].lider)
      this.cerrarVotacion(op.equipo);
  },
  // Si el líder se fue antes de comenzar, su equipo vota otra vez
  otroLider(op) {
    const e = this.equipos[op.equipo];
    if (this.fase !== 'preparar' || !e) return;
    Object.assign(e, { lider: null, votos: {} });
    this.fase = 'lider';
  },
  cambiarJuego(op) {
    const i = this.juegos.indexOf(op.id);
    if (this.fase !== 'preparar' || i < 0) return;
    const [otro] = this.sortearJuegos(1, this.juegos);
    if (!otro) return 'No quedan más juegos para este tamaño de equipo.';
    this.juegos[i] = otro;
  },
  comenzar() {
    if (this.fase !== 'preparar') return;
    if (!this.listos()) return 'Falta el nombre o el botón de un equipo.';
    this.fase = 'juego';
    this.ronda = 0;
    this.paso = 'tutorial';
  },
  empezarJuego() {
    if (this.fase !== 'juego' || this.paso !== 'tutorial') return;
    this.paso = 'cuenta';
    this.desde = this.ahora() + CUENTA;
  },
  // Respaldo por si un botón falla
  darPunto(op) {
    if (this.fase !== 'juego' || this.paso === 'tutorial' || ![0, 1].includes(op.equipo)) return;
    this.ganar(op.equipo);
  },
  // Vuelve al tutorial del mismo juego y quita el punto
  repetir() {
    if (this.fase !== 'juego') return;
    this.ganadores.length = this.ronda;
    this.paso = 'tutorial';
    this.desde = null;
  },
  siguiente() {
    if (this.fase !== 'juego' || this.paso !== 'ganado') return;
    if (this.ronda + 1 < this.juegos.length) this.ronda++;
    else if (this.puntos(0) === this.puntos(1)) {
      const [otro] = this.sortearJuegos(1, this.juegos);
      this.juegos.push(otro ?? this.juegos[azar(this.juegos.length)]);
      this.ronda++;
    } else {
      this.fase = 'final';
      return;
    }
    this.paso = 'tutorial';
  },
};

module.exports = { Partida, GRACIA, CUENTA, JUEGOS_POR_YINCANA };
