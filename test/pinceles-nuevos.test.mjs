import assert from 'node:assert/strict';
import { test } from 'node:test';
import { t } from '../src/i18n.js';
import { MATERIALES, RISO_TINTAS, motorFondo } from '../src/pinceles.js';

const NUEVOS = ['plastilina', 'riso', 'holo', 'holorosa'];

test('los pinceles nuevos están registrados con ícono, y tienen nombre en es/en/pt', () => {
  for (const id of NUEVOS) {
    const m = MATERIALES.find(x => x.id === id);
    assert.ok(m && m.icon, id);
    for (const lang of ['es', 'en', 'pt']) {
      assert.notEqual(t(`es.m.${id}`, null, lang), `es.m.${id}`, `${id} ${lang}`);
      assert.notEqual(t(`tool.${id}`, null, lang), `tool.${id}`, `${id} tool ${lang}`);
    }
  }
  assert.equal(t('es.m.plastilina', null, 'es'), 'Plastilina');
  assert.equal(t('es.m.plastilina', null, 'en'), 'Clay');
  assert.equal(t('es.m.riso', null, 'pt'), 'Risografia');
});

test('Risografía ofrece las 9 tintas clásicas, con nombre en los tres idiomas', () => {
  assert.equal(RISO_TINTAS.length, 9);
  for (const r of RISO_TINTAS) {
    assert.match(r.hex, /^#[0-9A-F]{6}$/);
    for (const lang of ['es', 'en', 'pt']) assert.notEqual(t(`riso.${r.id}`, null, lang), `riso.${r.id}`);
  }
  assert.equal(t('riso.pink', null, 'en'), 'Fluorescent Pink');
});

test('«Pintar fondo» tiene un motor para cada pincel nuevo', () => {
  for (const id of NUEVOS) assert.ok(['tinta', 'acuarela'].includes(motorFondo(id)), id);
});
