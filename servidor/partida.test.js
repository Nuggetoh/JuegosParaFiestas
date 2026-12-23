const test = require('node:test');
const assert = require('node:assert');
const { Partida, GRACIA, CUENTA } = require('./partida');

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
  assert.equal(p.fase, 'preparar');
  p.equipos.forEach((e, i) => {
    const f = p.porId(e.lider).ficha;
    assert.equal(p.aplicar(f, { tipo: 'nombreEquipo', nombre: 'Equipo ' + i }), undefined);
    assert.equal(p.aplicar(f, { tipo: 'elegirBoton', id: p.miembros(i)[1].id }), undefined);
  });
}
const presionar = (p, e) =>
  p.aplicar(p.porId(p.equipos[e].boton).ficha, { tipo: 'presionar', ronda: p.ronda });
function jugar(p, e) {
  host(p, 'empezarJuego');
  reloj += CUENTA;
  presionar(p, e);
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

test('no se puede comenzar sin nombre y botón de ambos equipos', () => {
  const p = sala(4);
  preparar(p);
  p.equipos[1].nombre = '';
  assert.match(host(p, 'comenzar'), /Falta/);
});

test('el líder solo elige celulares de su equipo', () => {
  const p = sala(4);
  preparar(p);
  const f = p.porId(p.equipos[0].lider).ficha;
  assert.match(p.aplicar(f, { tipo: 'elegirBoton', id: p.miembros(1)[0].id }), /tu equipo/);
});

test('el botón no cuenta antes de la señal y solo gana el primero', () => {
  const p = sala(4);
  preparar(p);
  assert.equal(p.juegos.length, 6);
  assert.equal(new Set(p.juegos).size, 6);
  host(p, 'comenzar');
  presionar(p, 0);
  host(p, 'empezarJuego');
  presionar(p, 0);
  assert.equal(p.paso, 'cuenta');
  reloj += CUENTA;
  presionar(p, 1);
  presionar(p, 0);
  assert.deepEqual(p.ganadores, [1]);
  host(p, 'repetir');
  assert.deepEqual([p.paso, p.ganadores.length], ['tutorial', 0]);
});

test('seis juegos terminan la yincana y un empate agrega un desempate', () => {
  const p = sala(4);
  preparar(p);
  host(p, 'comenzar');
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
  host(p, 'comenzar');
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
