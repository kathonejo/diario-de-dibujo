// Encabezado de la página del día.
// Si el dia.json trae «practica» (o «titulo»), el encabezado es el de diario:
//   línea chica con el día y la fecha · «Querido diario de dibujo,» en script · «hoy practicaré …»
// Si no, queda el encabezado anterior: etiqueta (o fecha) + título corto (o tema) + bajada.
// El «tema» largo sigue guardado para el mural y los índices.
import { t, getLang } from './i18n.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const txt = v => (typeof v === 'string' ? v.trim() : '');
const minuscula = s => s ? s.charAt(0).toLocaleLowerCase('es') + s.slice(1) : s;

/** Encabezado del día (versión anterior): etiqueta chica, título y bajada. Sin campos nuevos, etiqueta = fecha y título = tema. */
export function encabezadoDia(d, fechaLarga) {
  return { etiqueta: txt(d?.etiqueta) || fechaLarga, titulo: txt(d?.titulo) || d?.tema || '', bajada: txt(d?.bajada) };
}

/**
 * Contenido de «hoy practicaré …» en el idioma actual, o '' si no hay.
 * En EN/PT solo cuenta si ese idioma tiene «practica» o «titulo» traducidos (no se muestra contenido en español).
 */
export function practicaDe(d, lang = getLang()) {
  if (!d) return '';
  if (lang !== 'es') {
    const tr = d.i18n?.[lang];
    return txt(tr?.practica) || minuscula(txt(tr?.titulo));
  }
  return txt(d.practica) || minuscula(txt(d.titulo));
}

/** Línea chica: día de la semana · fecha (sin año). Si la etiqueta empieza con ese día, suma lo que sigue («· Color»). */
export function lineaFecha(d, fecha, lang = getLang()) {
  const base = fechaCorta(fecha, lang);
  const et = txt(d?.etiqueta);
  if (!et) return base;
  const [primero, ...resto] = et.split('·').map(s => s.trim());
  const diaSemana = base.split('·')[0].trim();
  const extra = primero.toLocaleLowerCase() === diaSemana.toLocaleLowerCase() ? resto.join(' · ') : et;
  return extra ? `${base} · ${extra}` : base;
}

function fechaCorta(f, lang) {
  const [y, m, n] = String(f).split('-').map(Number);
  const dow = new Date(y, m - 1, n).getDay();
  const dias = { es: ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'], en: ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'], pt: ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'] };
  const meses = { es: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'], en: ['January','February','March','April','May','June','July','August','September','October','November','December'], pt: ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'] };
  const l = dias[lang] ? lang : 'es';
  return l === 'en' ? `${dias.en[dow]} · ${meses.en[m - 1]} ${n}` : `${dias[l][dow]} · ${n} de ${meses[l][m - 1]}`;
}

/**
 * HTML del encabezado. «fecha» es AAAA-MM-DD (para la línea chica del diario); «fechaLarga» es la fecha completa de antes.
 */
export function encabezadoDiaHTML(d, fechaLarga, fecha = d?.fecha, lang = getLang()) {
  const practica = fecha ? practicaDe(d, lang) : '';
  if (practica) {
    return `<header class="qd">
      <p class="eyebrow qd-fecha">${esc(lineaFecha(d, fecha, lang))}</p>
      <p class="qd-hola">${esc(t('qd.hola', null, lang))}</p>
      <h1 class="qd-practica" title="${esc(d.tema)}">${esc(t('qd.practica', { p: practica }, lang))}</h1>
    </header>`;
  }
  const { etiqueta, titulo, bajada } = encabezadoDia(d, fechaLarga);
  return `<p class="eyebrow">${esc(etiqueta)}</p><h1${txt(d?.titulo) ? ` title="${esc(d.tema)}"` : ''}>${esc(titulo)}</h1>${bajada ? `<p class="bajada">${esc(bajada)}</p>` : ''}`;
}
/** Firma de la cita: frase.firma si existe; si no, el autor completo. */
export const firmaFrase = d => txt(d?.frase?.firma) || d?.frase?.autor || '';
/** Fuente de un ejercicio: datos[i].fuente_corta si existe; si no, null (se arma como antes). */
export const fuenteCorta = x => txt(x?.fuente_corta) || null;
