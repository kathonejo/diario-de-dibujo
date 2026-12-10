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
