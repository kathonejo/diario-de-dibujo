import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calcularRacha, fechaLocal, validarInvitacion, nuevoCodigo, normalizarCodigo, formatoCodigo, validarAlta,
  calcularLogros, logrosNuevos, armarRanking, urlImagenValida, igualSeguro, NORMAS_VERSION, hashToken, sumarDias,
} from '../worker/src/logica.js';

test('racha: días seguidos, repetidos y desordenados', () => {
  assert.deepEqual(calcularRacha([], '2026-12-10'), { actual: 0, mejor: 0, dias: 0, ultimo: null });
  const r = calcularRacha(['2026-12-10', '2026-12-08', '2026-12-09', '2026-12-09', '2026-12-01'], '2026-12-10');
  assert.equal(r.actual, 3); assert.equal(r.mejor, 3); assert.equal(r.dias, 4); assert.equal(r.ultimo, '2026-12-10');
});
test('racha: sigue viva si el último dibujo fue ayer, se corta si fue anteayer', () => {
  const f = ['2026-12-07', '2026-12-08', '2026-12-09'];
  assert.equal(calcularRacha(f, '2026-12-10').actual, 3);
  assert.equal(calcularRacha(f, '2026-12-11').actual, 0);
  assert.equal(calcularRacha(f, '2026-12-11').mejor, 3);
});
test('racha: cruza meses y años; la mejor puede ser vieja', () => {
  const vieja = Array.from({ length: 10 }, (_, i) => sumarDias('2026-12-25', i)); // 25/12 → 3/1
  assert.equal(vieja.at(-1), '2027-01-03');
  const r = calcularRacha([...vieja, '2027-02-01', '2027-02-02'], '2027-02-02');
  assert.equal(r.mejor, 10); assert.equal(r.actual, 2);
});
test('racha: ignora fechas inválidas', () => {
  assert.equal(calcularRacha(['2026-02-30', 'hola', '2026-12-10'], '2026-12-10').dias, 1);
});
test('fecha local según la zona horaria (Buenos Aires por defecto)', () => {
  const t = Date.parse('2026-12-11T01:30:00Z'); // 22:30 del 10 en Buenos Aires
  assert.equal(fechaLocal(t), '2026-12-10');
  assert.equal(fechaLocal(t, 'Europe/Madrid'), '2026-12-11');
  assert.equal(fechaLocal(t, 'Zona/Inventada'), '2026-12-10');
});
test('invitaciones: válida, revocada, vencida, agotada, inexistente', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  const base = { codigo: 'ABCDE-FGHJK', max_usos: 2, usos: 1, revocada: 0, vence: '2026-12-20T00:00:00Z' };
  assert.deepEqual(validarInvitacion(base, now), { ok: true });
  assert.equal(validarInvitacion({ ...base, revocada: 1 }, now).motivo, 'revocada');
  assert.equal(validarInvitacion({ ...base, vence: '2026-12-01T00:00:00Z' }, now).motivo, 'vencida');
  assert.equal(validarInvitacion({ ...base, usos: 2 }, now).motivo, 'agotada');
  assert.equal(validarInvitacion(null, now).motivo, 'no-existe');
  assert.deepEqual(validarInvitacion({ ...base, vence: null }, now), { ok: true });
});
test('códigos de invitación: formato legible y normalización', () => {
  for (let i = 0; i < 50; i++) assert.ok(formatoCodigo(nuevoCodigo()));
  assert.equal(normalizarCodigo(' abcde fghjk '), 'ABCDE-FGHJK');
  assert.equal(formatoCodigo(normalizarCodigo('abcde-fghj0')), false); // 0 no está en el alfabeto
});
test('alta: pide nombre y aceptar las normas vigentes; limpia HTML', () => {
  assert.equal(validarAlta({ nombre: 'A', normas: NORMAS_VERSION }).error, 'Falta tu nombre');
  assert.equal(validarAlta({ nombre: 'Ana', normas: true }).error, 'Tenés que aceptar las normas de uso');
  const { datos } = validarAlta({ nombre: '<b>Ana</b>  Pérez', normas: NORMAS_VERSION, avatar: '#00a95c', tz: 'X/Y' });
  assert.deepEqual(datos, { nombre: 'Ana Pérez', avatar: '#00A95C', tz: 'America/Argentina/Buenos_Aires' });
});
test('logros: primer dibujo, rachas de 7 y 30, los 4 pinceles nuevos, eventos solo ese día', () => {
  assert.deepEqual(calcularLogros({}), []);
  const siete = Array.from({ length: 7 }, (_, i) => sumarDias('2026-12-01', i));
  assert.deepEqual(calcularLogros({ fechas: siete }), ['primer-dibujo', 'racha-7']);
  const treinta = Array.from({ length: 30 }, (_, i) => sumarDias('2026-11-20', i));
  assert.ok(calcularLogros({ fechas: treinta }).includes('racha-30'));
  assert.ok(!calcularLogros({ fechas: ['2026-12-01'], pinceles: ['plastilina', 'riso', 'holo'] }).includes('cuatro-pinceles'));
  assert.ok(calcularLogros({ fechas: ['2026-12-01'], pinceles: ['plastilina', 'riso', 'holo', 'holorosa', 'tinta'] }).includes('cuatro-pinceles'));
  const eventos = [{ id: 'navidad-2026', fecha: '2026-12-25' }];
  assert.ok(calcularLogros({ fechas: ['2026-12-25'], eventos }).includes('evento:navidad-2026'));
  assert.ok(!calcularLogros({ fechas: ['2026-12-24', '2026-12-26'], eventos }).includes('evento:navidad-2026'));
  assert.deepEqual(logrosNuevos(['a', 'b'], ['a']), ['b']);
});
test('ranking: por racha actual, después mejor racha; sin suspendidas ni dibujos ocultos', () => {
  const now = Date.parse('2026-12-10T15:00:00Z');
  const us = [{ id: 'a', nombre: 'Ana' }, { id: 'b', nombre: 'Beto' }, { id: 'c', nombre: 'Caro', suspendido: 1 }, { id: 'd', nombre: 'Dani' }];
  const s = (usuario, fecha, oculta = 0) => ({ usuario, fecha, url: `u/${usuario}/${fecha}`, creado: fecha + 'T12:00:00Z', oculta });
  const subs = [s('a', '2026-12-09'), s('a', '2026-12-10', 1), s('b', '2026-12-01'), s('b', '2026-12-02'), s('b', '2026-12-03'), s('b', '2026-12-10'), s('c', '2026-12-10')];
  const r = armarRanking(us, subs, now);
  assert.deepEqual(r.map(x => [x.nombre, x.actual, x.mejor]), [['Ana', 2, 2], ['Beto', 1, 3]]);
  assert.equal(r[0].ultima.fecha, '2026-12-09'); // el oculto no se muestra como miniatura
});
test('imágenes: solo del Blob del Diario (o hosts de desarrollo)', () => {
  assert.ok(urlImagenValida('https://1znug4fbryu4u5ym.public.blob.vercel-storage.com/trabajos/2026-12-10/abc123.webp'));
  assert.ok(!urlImagenValida('https://evil.example/trabajos/2026-12-10/abc.webp'));
  assert.ok(!urlImagenValida('https://x.public.blob.vercel-storage.com/otra/cosa.webp'));
  assert.ok(!urlImagenValida('javascript:alert(1)'));
  assert.ok(urlImagenValida('http://localhost:5173/demo/d1.png', ['localhost:5173']));
});
test('tokens: hash estable y comparación segura', async () => {
  assert.equal((await hashToken('x')).length, 64);
  assert.equal(await hashToken('x'), await hashToken('x'));
  assert.ok(igualSeguro('abc', 'abc')); assert.ok(!igualSeguro('abc', 'abd')); assert.ok(!igualSeguro('', ''));
});

import { importarAlbum } from '../worker/src/logica.js';
test('migración: todo el álbum pasa a la cuenta de Katherine, público, con la fecha local de subida', () => {
  const B = 'https://1znug4fbryu4u5ym.public.blob.vercel-storage.com/trabajos';
  const album = {
    '2026-11-19': [{ id: 'a', fecha: '2026-11-19', url: `${B}/2026-11-19/a.webp`, creado: '2026-11-22T16:22:58.989Z', autor: 'nubes al paso', publica: true }],
    '2026-12-10': [
      { id: 'b', fecha: '2026-12-10', url: `${B}/2026-12-10/b.webp`, creado: '2026-12-11T01:30:00.000Z' }, // 22:30 del 10 en Buenos Aires
      { id: 'b2', fecha: '2026-12-10', url: `${B}/2026-12-10/b.webp`, creado: '2026-12-11T01:31:00.000Z' }, // repetida
      { id: 'x', fecha: '2026-12-10', url: 'https://evil.example/x.png', creado: '2026-12-10T10:00:00Z' },
      { id: 'c', fecha: '2026-12-09', url: `${B}/2026-12-09/c.webp` },
    ],
  };
  const r = importarAlbum(album);
  assert.deepEqual(r.map(x => [x.url.split('/').pop(), x.fecha, x.dia, x.oculta]), [
    ['a.webp', '2026-11-22', '2026-11-19', 0], ['c.webp', '2026-12-10', '2026-12-09', 0], ['b.webp', '2026-12-10', '2026-12-10', 0],
  ]);
  assert.equal(importarAlbum(album, { hasta: Date.parse('2026-12-01T00:00:00Z') }).filter(x => x.url.endsWith('b.webp')).length, 0);
});
import { muralComoAlbum } from '../worker/src/logica.js';
test('migración: el mural de la Instalación también se importa', () => {
  const m = { items: [{ id: 'm1', fecha: '2026-11-05', url: 'https://1znug4fbryu4u5ym.public.blob.vercel-storage.com/instalacion/2026-11-05/m1.webp', creado: '2026-11-05T18:00:00Z' }, { id: 'bad', fecha: 'x' }] };
  const r = importarAlbum(muralComoAlbum(m));
  assert.deepEqual(r.map(x => [x.fecha, x.dia]), [['2026-11-05', '2026-11-05']]);
});
