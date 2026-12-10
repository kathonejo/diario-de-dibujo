import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encabezadoDia, encabezadoDiaHTML, firmaFrase, fuenteCorta } from '../src/titulo.js';

test('sin campos nuevos: etiqueta = fecha y título = tema completo', () => {
  const d = { tema: 'Tema largo (con paréntesis)' };
  assert.deepEqual(encabezadoDia(d, 'martes 8 de diciembre de 2026'), { etiqueta: 'martes 8 de diciembre de 2026', titulo: 'Tema largo (con paréntesis)', bajada: '' });
  assert.ok(!encabezadoDiaHTML(d, 'x').includes('bajada'));
});

test('con campos nuevos: etiqueta, título corto y bajada', () => {
  const d = { tema: 'Largo', etiqueta: 'Miércoles · Color', titulo: 'Color y distancia', bajada: 'Lo cercano, cálido. Lo lejano, frío.' };
  const h = encabezadoDiaHTML(d, 'miércoles 9 de diciembre de 2026');
  assert.ok(h.includes('>Miércoles · Color<'));
  assert.ok(h.includes('>Color y distancia<'));
  assert.ok(h.includes('class="bajada"'));
  assert.ok(!h.includes('miércoles 9'));
});

test('firma y fuente corta: usan el campo nuevo y si no, el de siempre', () => {
  assert.equal(firmaFrase({ frase: { autor: 'Autor largo', firma: 'Autor corto' } }), 'Autor corto');
  assert.equal(firmaFrase({ frase: { autor: 'Autor largo' } }), 'Autor largo');
  assert.equal(fuenteCorta({ fuente_corta: 'Libro, pág. 1' }), 'Libro, pág. 1');
  assert.equal(fuenteCorta({ libro: 'Libro' }), null);
});

import { practicaDe, lineaFecha } from '../src/titulo.js';

test('diario: «practica» manda; si no hay, el título con minúscula inicial; si no hay ninguno, vacío', () => {
  assert.equal(practicaDe({ practica: 'gamas de verdes y rojos', titulo: 'Otra cosa' }, 'es'), 'gamas de verdes y rojos');
  assert.equal(practicaDe({ titulo: 'Gamas de verdes y rojos' }, 'es'), 'gamas de verdes y rojos');
  assert.equal(practicaDe({ tema: 'Tema largo' }, 'es'), '');
});

test('diario: en EN/PT sin traducción del contenido no se arma el encabezado de diario', () => {
  const d = { practica: 'color y distancia', titulo: 'Color y distancia' };
  assert.equal(practicaDe(d, 'en'), '');
  assert.equal(practicaDe({ ...d, i18n: { en: { practica: 'color and distance' } } }, 'en'), 'color and distance');
  assert.equal(practicaDe({ ...d, i18n: { pt: { titulo: 'Cor e distância' } } }, 'pt'), 'cor e distância');
});

test('diario: línea chica con día y fecha, y el tema de la etiqueta sin repetir el día', () => {
  assert.equal(lineaFecha({ etiqueta: 'Jueves · Color' }, '2026-12-10', 'es'), 'jueves · 10 de diciembre · Color');
  assert.equal(lineaFecha({ etiqueta: 'Miércoles · Color' }, '2026-12-09', 'es'), 'miércoles · 9 de diciembre · Color');
  assert.equal(lineaFecha({}, '2026-12-10', 'en'), 'Thursday · December 10');
  assert.equal(lineaFecha({}, '2026-12-10', 'pt'), 'quinta-feira · 10 de dezembro');
});

test('diario: el HTML usa los rótulos fijos y el contenido del día; sin campos, el encabezado viejo', () => {
  const h = encabezadoDiaHTML({ fecha: '2026-12-10', tema: 'Largo', etiqueta: 'Jueves · Color', titulo: 'Gamas de verdes y rojos', bajada: 'Bajada' }, 'jueves 10 de diciembre de 2026', '2026-12-10', 'es');
  assert.ok(h.includes('Querido diario de dibujo,'));
  assert.ok(h.includes('hoy practicaré gamas de verdes y rojos'));
  assert.ok(h.includes('jueves · 10 de diciembre · Color'));
  assert.ok(!h.includes('Bajada'), 'la bajada no se repite en el encabezado de diario');
  const viejo = encabezadoDiaHTML({ fecha: '2026-12-08', tema: 'Tema viejo' }, 'martes 8 de diciembre de 2026', '2026-12-08', 'es');
  assert.ok(viejo.includes('>Tema viejo<') && !viejo.includes('Querido'));
  const en = encabezadoDiaHTML({ fecha: '2026-12-10', tema: 'Long', titulo: 'Gamas' }, 'Thursday, December 10, 2026', '2026-12-10', 'en');
  assert.ok(!en.includes('Dear'), 'EN sin traducción usa el encabezado viejo');
});
