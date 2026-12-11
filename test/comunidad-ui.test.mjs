import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLAVES, tc, tcErr } from '../src/comunidad/textos.js';
import { NORMAS } from '../src/comunidad/normas.js';
import { enlaces, linkDia } from '../src/comunidad/compartir.js';
import { pie } from '../src/pie.js';
import { setLang } from '../src/i18n.js';

test('textos de la comunidad: en y pt tienen las mismas claves que es', () => {
  const es = Object.keys(CLAVES.es);
  for (const l of ['en', 'pt']) {
    const falta = es.filter(k => !(k in CLAVES[l]) && !['compartir.x', 'compartir.wa'].includes(k));
    assert.deepEqual(falta, [], `faltan en ${l}`);
  }
  assert.equal(tc('sticker.pendiente', null, 'es'), 'sticker pendiente');
  assert.equal(tcErr('Cuenta suspendida', 'en'), 'Account suspended');
});
test('normas: borrador en los 3 idiomas, con respeto, obra propia, moderación, privacidad y cómo pedir que se quite algo', () => {
  for (const l of ['es', 'en', 'pt']) assert.equal(NORMAS[l].secciones.length, 6);
  assert.match(tc('normas.borrador', null, 'es'), /BORRADOR/);
  assert.match(NORMAS.es.secciones.map(s => s.join(' ')).join(' '), /invitación[\s\S]*No pedimos mail[\s\S]*instagram\.com\/diariodedibujoapp/i);
});
test('compartir: link del día, intent de X y WhatsApp, sin publicar solo', () => {
  const s = { fecha: '2026-12-10', dia: '2026-12-09', url: 'https://x.public.blob.vercel-storage.com/trabajos/2026-12-09/a.webp' };
  assert.equal(linkDia(s), 'https://diario-de-dibujo.vercel.app/dia/2026-12-09');
  const e = enlaces(s, 'Hola ✏️');
  assert.match(e.x, /^https:\/\/x\.com\/intent\/post\?text=Hola%20%E2%9C%8F%EF%B8%8F&url=https%3A%2F%2Fdiario-de-dibujo\.vercel\.app%2Fdia%2F2026-12-09$/);
  assert.match(e.wa, /^https:\/\/wa\.me\/\?text=/);
});
test('el pie enlaza a las normas de uso', () => {
  setLang('es', { store: false });
  assert.match(pie(), /href="\/normas">Normas de uso</);
});
