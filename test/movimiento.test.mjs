import assert from 'node:assert/strict';
import { test } from 'node:test';
import { movimientoInicial, trazosAnimables, ANIMADOS } from '../src/movimiento.js';
import { t } from '../src/i18n.js';

test('Movimiento: prendido por defecto, apagado si el sistema pide menos movimiento, y lo guardado manda', () => {
  assert.equal(movimientoInicial({}), true);
  assert.equal(movimientoInicial({ reducido: true }), false);
  assert.equal(movimientoInicial({ guardado: 'off' }), false);
  assert.equal(movimientoInicial({ guardado: 'on', reducido: true }), true);
  assert.equal(movimientoInicial({ guardado: 'cualquiera', reducido: false }), true);
});

test('solo se animan los holográficos que siguen en la hoja, con tope', () => {
  const p = [{ x: 1, y: 1, pr: 0.5 }, { x: 9, y: 9, pr: 0.5 }];
  assert.deepEqual([...ANIMADOS].sort(), ['holo', 'holorosa']);
  const a = { tool: 'holo', points: p }, b = { tool: 'grafito', points: p }, c = { tool: 'holorosa', points: p };
  assert.deepEqual(trazosAnimables([a, b, c]), [a, c]);
  assert.deepEqual(trazosAnimables([a, { tool: 'limpiar' }, c]), [c], 'limpiar deja afuera lo anterior');
  assert.deepEqual(trazosAnimables([{ t: 'holo', p: [[1, 1, 0.5]] }]).length, 1, 'formato compacto de la Instalación');
  assert.deepEqual(trazosAnimables([{ tool: 'holo', fill: true, points: p }]), [], 'pintar fondo no se anima');
  const muchos = Array.from({ length: 80 }, () => ({ tool: 'holo', points: p }));
  assert.equal(trazosAnimables(muchos, 60).length, 60);
  assert.equal(trazosAnimables(muchos, 60)[59], muchos[79], 'se quedan los últimos');
});

test('el botón tiene nombre en los tres idiomas', () => {
  assert.equal(t('mov', null, 'es'), 'Movimiento');
  assert.equal(t('mov', null, 'en'), 'Motion');
  assert.equal(t('mov', null, 'pt'), 'Movimento');
});
