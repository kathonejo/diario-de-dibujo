import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fmt, clampPos, safeArea } from '../src/timer.js';

test('fmt: minutos y segundos con dos dígitos', () => {
  assert.equal(fmt(0), '00m 00s');
  assert.equal(fmt(1000), '00m 01s');
  assert.equal(fmt(27 * 60e3 + 44e3), '27m 44s');
  assert.equal(fmt(30 * 60e3), '30m 00s');
  assert.equal(fmt(-5), '00m 00s');
});

test('clampPos no deja el reloj debajo de las herramientas ni fuera de la pantalla', () => {
  const box = { top: 60, bottom: 500, width: 390, height: 844 };
  const p = clampPos(12, 400, 280, 240, box);
  assert.equal(p.y, 260, '260 = 500-240, queda encima de las herramientas');
  assert.equal(p.x, 12);
  const off = clampPos(1000, -20, 120, 48, box);
  assert.equal(off.x, 270);
  assert.equal(off.y, 60, 'no sube por encima del encabezado');
});

test('safeArea: sin estudio usa toda la ventana; con estudio, entre encabezado y herramientas', () => {
  const bare = safeArea({ querySelector: () => null }, 390, 844);
  assert.deepEqual(bare, { top: 0, bottom: 844, width: 390, height: 844 });
  const doc = {
    querySelector(sel) {
      if (sel === '.es-top') return { getBoundingClientRect: () => ({ bottom: 52 }) };
      if (sel === '.es-tools') return { getBoundingClientRect: () => ({ top: 520 }) };
      return null;
    },
  };
  const box = safeArea(doc, 390, 844);
  assert.equal(box.top, 60);
  assert.equal(box.bottom, 512);
});
