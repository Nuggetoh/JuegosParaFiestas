const test = require('node:test');
const assert = require('node:assert');
const { Tunel } = require('./tunel');

test('sin autorizar no entra nadie, y el código equivocado no autoriza', () => {
  const t = new Tunel('http://tunel:2000');
  assert.equal(t.permite('200.1.1.1'), false);
  assert.equal(t.autorizar('otro', '200.1.1.1'), false);
  assert.equal(t.permite('200.1.1.1'), false);
  assert.equal(t.permite(undefined), false);
});

test('entra la misma IPv4 y la misma red IPv6', () => {
  const t = new Tunel('http://tunel:2000');
  t.autorizar(t.codigo, '200.1.1.1');
  t.autorizar(t.codigo, '2800:300:1:2::10');
  assert.ok(t.permite('200.1.1.1'));
  assert.ok(t.permite('2800:300:1:2:aaaa:bbbb:cccc:dddd'));
  assert.ok(!t.permite('200.1.1.2'));
  assert.ok(!t.permite('2800:300:1:3::10'));
});

test('si la casa cambia de dirección, la anterior deja de servir', () => {
  const t = new Tunel('http://tunel:2000');
  t.autorizar(t.codigo, '200.1.1.1');
  t.autorizar(t.codigo, '200.9.9.9');
  assert.ok(!t.permite('200.1.1.1'));
  assert.ok(t.permite('200.9.9.9'));
});

test('el enlace se muestra solo cuando ya responde', async () => {
  const t = new Tunel('http://tunel:2000');
  let responde = false;
  const visitar = async (url) => {
    if (url.endsWith('/quicktunnel'))
      return { json: async () => ({ hostname: 'a.trycloudflare.com' }) };
    if (!responde) throw new Error('DNS');
    return { ok: true };
  };
  await t.revisar(visitar);
  assert.equal(t.url, null);
  responde = true;
  assert.equal(await t.revisar(visitar), true);
  assert.equal(t.url, 'https://a.trycloudflare.com');
});
