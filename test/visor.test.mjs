import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clamp, limiteDesplazo, zoomEn, MAX_ZOOM } from '../src/focus.js';

test('visor: clamp y zoom máximo', () => {
  assert.equal(clamp(9, 1, MAX_ZOOM), MAX_ZOOM);
  assert.equal(clamp(0.2, 1, MAX_ZOOM), 1);
});

test('visor: sin zoom no hay desplazamiento; con zoom, solo lo que sobra de la caja', () => {
  assert.deepEqual(limiteDesplazo(300, 400, 1, 400, 500), { x: 0, y: 0 });
  assert.deepEqual(limiteDesplazo(300, 400, 2, 400, 500), { x: 100, y: 150 });
});

test('visor: el punto bajo el dedo queda fijo al hacer zoom', () => {
  const p = zoomEn(50, -30, 0, 0, 1, 2.5);
  // punto de la imagen bajo (50,-30) antes: u=(50,-30); después: t + u*s = p
  assert.equal(p.x + (50 - 0) * 2.5, 50 + 0, 'x fijo');
  assert.ok(Math.abs(p.x + 50 * 2.5 - 50) < 1e-9);
  assert.ok(Math.abs(p.y + -30 * 2.5 - -30) < 1e-9);
});
