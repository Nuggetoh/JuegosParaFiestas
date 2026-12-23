const test = require('node:test');
const assert = require('node:assert');
const { Partida, COLORES, GRACIA, CUENTA, PAUSA } = require('./partida');

let reloj = 0;
function sala(n) {
  reloj = 1000;
  const p = new Partida(() => reloj);
  assert.equal(p.aplicar('host', { tipo: 'serHost' }), undefined);
  for (let i = 0; i < n; i++)
    assert.equal(
      p.aplicar('f' + i, { tipo: 'entrar', apodo: 'P' + i, sexo: i % 2 ? 'hombre' : 'mujer' }),
      undefined,
    );
  return p;
}
const host = (p, tipo, o) => p.aplicar('host', { tipo, ...o });
function preparar(p) {
  host(p, 'nueva');
  host(p, 'modo', { modo: 'azar' });
  assert.equal(host(p, 'confirmarEquipos'), undefined);
  for (const x of p.personas.filter((x) => x.equipo != null))
    p.aplicar(x.ficha, { tipo: 'votar', id: p.miembros(x.equipo)[0].id });
  assert.equal(p.fase, 'juegos');
  assert.equal(host(p, 'sortearJuegos'), undefined);
  assert.equal(p.fase, 'preparar');
  p.equipos.forEach((e, i) => {
    const f = p.porId(e.lider).ficha;
    assert.equal(p.aplicar(f, { tipo: 'nombreEquipo', nombre: 'Equipo ' + i }), undefined);
    assert.equal(p.aplicar(f, { tipo: 'elegirBoton', id: p.miembros(i)[1].id }), undefined);
    assert.equal(p.aplicar(f, { tipo: 'colorEquipo', color: COLORES[i + 2] }), undefined);
  });
}
const lider = (p, e) => p.porId(p.equipos[e].lider).ficha;
function comenzar(p) {
  for (const e of [0, 1]) assert.equal(p.aplicar(lider(p, e), { tipo: 'comenzar' }), undefined);
  assert.deepEqual([p.fase, p.paso], ['juego', 'intro']);
  host(p, 'finIntro');
}
const presionar = (p, e, n = p.pulsos[e] + 1) =>
  p.aplicar(p.porId(p.equipos[e].boton).ficha, { tipo: 'presionar', ronda: p.ronda, n });
function completar(p, e) {
  for (let i = 0; i < p.meta; i++) {
    presionar(p, e);
    reloj += PAUSA;
  }
}
function jugar(p, e) {
  host(p, 'empezarJuego');
  reloj += CUENTA;
  completar(p, e);
  assert.equal(p.ganadores[p.ronda], e);
  host(p, 'siguiente');
}

test('no se repite un apodo, aunque cambien tildes o mayúsculas', () => {
  const p = sala(0);
  p.aplicar('a', { tipo: 'entrar', apodo: 'José', sexo: 'hombre' });
  assert.match(p.aplicar('b', { tipo: 'entrar', apodo: ' jose ', sexo: 'hombre' }), /en uso/);
});

test('los equipos al azar tienen 5 como máximo y el resto queda de público', () => {
  const p = sala(13);
  host(p, 'nueva');
  host(p, 'modo', { modo: 'azar' });
  assert.deepEqual(
    [p.miembros(0).length, p.miembros(1).length, p.miembros(null).length],
    [5, 5, 3],
  );
});

test('hombres contra mujeres separa por sexo', () => {
  const p = sala(6);
  host(p, 'nueva');
  host(p, 'modo', { modo: 'mixto' });
  assert.ok(p.miembros(0).every((x) => x.sexo === 'mujer'));
  assert.ok(p.miembros(1).every((x) => x.sexo === 'hombre'));
});

test('cada persona elige equipo y el sexto no entra', () => {
  const p = sala(7);
  host(p, 'nueva');
  host(p, 'modo', { modo: 'elegir' });
  for (let i = 0; i < 5; i++) p.aplicar('f' + i, { tipo: 'elegirEquipo', equipo: 0 });
  assert.match(p.aplicar('f5', { tipo: 'elegirEquipo', equipo: 0 }), /5 participantes/);
  assert.match(host(p, 'confirmarEquipos'), /al menos 2/);
});

test('comenzar necesita equipo completo y el visto bueno de ambos líderes', () => {
  const p = sala(4);
  preparar(p);
  p.equipos[1].color = null;
  assert.match(p.aplicar(lider(p, 1), { tipo: 'comenzar' }), /Falta/);
  assert.match(
    p.aplicar(lider(p, 1), { tipo: 'colorEquipo', color: p.equipos[0].color }),
    /ya eligió/,
  );
  p.aplicar(lider(p, 0), { tipo: 'comenzar' });
  assert.equal(p.fase, 'preparar');
});

test('los juegos sacados no salen en el sorteo y el orden no se revela', () => {
  const p = sala(4);
  host(p, 'nueva');
  host(p, 'modo', { modo: 'azar' });
  host(p, 'confirmarEquipos');
  host(p, 'cerrarVotacion', { equipo: 0 });
  host(p, 'cerrarVotacion', { equipo: 1 });
  const ids = require('../compartido/yincana.json').map((j) => j.id);
  host(p, 'excluir', { ids, sacar: true });
  assert.match(host(p, 'sortearJuegos'), /al menos 6/);
  const quedan = ids.slice(0, 7);
  host(p, 'excluir', { ids: quedan, sacar: false });
  assert.ok(p.sortearJuegos(30).every((id) => quedan.includes(id)));
  assert.equal(p.vista('host').juego, null);
});

test('un material se reparte entre todos y, si falta, cambia los juegos que lo usan', () => {
  const p = sala(4);
  preparar(p);
  const m = p.listaMateriales()[0].nombre;
  p.aplicar('f0', { tipo: 'material', nombre: m, estado: 'busca' });
  assert.equal(p.vista('f1').materiales[0].quien, 'P0');
  assert.equal(host(p, 'sinMaterial', { nombre: m }), undefined);
  assert.equal(new Set(p.juegos).size, 6);
  assert.ok(!p.listaMateriales().some((x) => x.nombre === m));
});

test('la foto la sube el líder y terminar la sesión borra todo', () => {
  const p = sala(4);
  preparar(p);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0]);
  assert.match(p.ponerFoto(lider(p, 0), Buffer.from('<svg>')), /JPEG/);
  assert.match(p.ponerFoto('host', jpg), /líder/);
  assert.equal(p.ponerFoto(lider(p, 0), jpg), undefined);
  assert.equal(p.fotos.size, 1);
  host(p, 'terminarSesion');
  assert.deepEqual([p.fotos.size, p.personas.length, p.equipos.length], [0, 0, 0]);
  assert.equal(p.vista('host').rol, 'host');
});

test('el líder solo elige celulares de su equipo', () => {
  const p = sala(4);
  preparar(p);
  const f = p.porId(p.equipos[0].lider).ficha;
  assert.match(p.aplicar(f, { tipo: 'elegirBoton', id: p.miembros(1)[0].id }), /tu equipo/);
});

test('cada participante presiona una vez y gana el primer equipo que completa', () => {
  const p = sala(5); // un equipo de 3 y otro de 2: ambos presionan 3 veces
  preparar(p);
  assert.equal(new Set(p.juegos).size, 6);
  comenzar(p);
  assert.equal(p.meta, 3);
  presionar(p, 0);
  host(p, 'empezarJuego');
  presionar(p, 0);
  assert.deepEqual([p.paso, p.pulsos], ['cuenta', [0, 0]]);
  reloj += CUENTA;
  presionar(p, 1);
  presionar(p, 1); // doble toque: muy seguido
  reloj += PAUSA;
  presionar(p, 1, 1); // aviso repetido del primer toque
  assert.deepEqual(p.pulsos, [0, 1]);
  completar(p, 0);
  assert.deepEqual(p.ganadores, [0]);
  completar(p, 1);
  assert.deepEqual([p.ganadores, p.pulsos], [[0], [3, 1]]);
  host(p, 'repetir');
  assert.deepEqual([p.paso, p.ganadores.length, p.pulsos], ['tutorial', 0, [0, 0]]);
});

test('seis juegos terminan la yincana y un empate agrega un desempate', () => {
  const p = sala(4);
  preparar(p);
  comenzar(p);
  for (const e of [0, 1, 0, 1, 0, 1]) jugar(p, e);
  assert.deepEqual([p.fase, p.juegos.length, p.ronda], ['juego', 7, 6]);
  jugar(p, 1);
  assert.equal(p.fase, 'final');
  host(p, 'nueva');
  assert.ok(p.personas.every((x) => x.revisar && x.equipo === null));
  assert.equal(p.aplicar('f0', { tipo: 'cambiar', apodo: 'Otra', sexo: 'mujer' }), undefined);
});

test('quien pierde la conexión puede volver a su lugar en la partida', () => {
  const p = sala(4);
  preparar(p);
  comenzar(p);
  const x = p.miembros(0)[1];
  const vieja = x.ficha;
  assert.match(p.aplicar('nueva', { tipo: 'volver', id: x.id }), /sigue conectada/);
  p.conexion(vieja, false);
  reloj += GRACIA;
  p.revisarSesiones();
  assert.equal(p.vista(vieja).rol, 'nadie');
  assert.equal(p.aplicar('nueva', { tipo: 'volver', id: x.id }), undefined);
  assert.equal(p.vista('nueva').yo, x.id);
  assert.equal(p.equipos[0].boton, x.id);
});

test('en la sala, la sesión perdida libera el apodo', () => {
  const p = sala(1);
  p.conexion('f0', false);
  reloj += GRACIA;
  assert.ok(p.revisarSesiones());
  assert.equal(p.aplicar('g', { tipo: 'entrar', apodo: 'P0', sexo: 'otro' }), undefined);
});

test('nadie más puede tomar el HOST ni usar sus acciones', () => {
  const p = sala(2);
  assert.match(p.aplicar('zz', { tipo: 'serHost' }), /Ya hay un HOST/);
  assert.match(p.aplicar('f0', { tipo: 'nueva' }), /Solo el HOST/);
  assert.ok(!JSON.stringify(p.vista('f0')).includes('host":{'));
  assert.ok(!JSON.stringify(p.vista('f0')).includes('ficha'));
});
