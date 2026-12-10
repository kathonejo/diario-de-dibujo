// Títulos cortos opcionales en la página del día. Solo se usan si el dia.json trae los campos nuevos;
// si no, se muestra el tema completo como siempre (días anteriores). El «tema» largo sigue guardado para el mural y los índices.
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const txt = v => (typeof v === 'string' ? v.trim() : '');

/** Encabezado del día: etiqueta chica, título y bajada. Sin campos nuevos, etiqueta = fecha y título = tema. */
export function encabezadoDia(d, fechaLarga) {
  return { etiqueta: txt(d?.etiqueta) || fechaLarga, titulo: txt(d?.titulo) || d?.tema || '', bajada: txt(d?.bajada) };
}
export function encabezadoDiaHTML(d, fechaLarga) {
  const { etiqueta, titulo, bajada } = encabezadoDia(d, fechaLarga);
  return `<p class="eyebrow">${esc(etiqueta)}</p><h1${txt(d?.titulo) ? ` title="${esc(d.tema)}"` : ''}>${esc(titulo)}</h1>${bajada ? `<p class="bajada">${esc(bajada)}</p>` : ''}`;
}
/** Firma de la cita: frase.firma si existe; si no, el autor completo. */
export const firmaFrase = d => txt(d?.frase?.firma) || d?.frase?.autor || '';
/** Fuente de un ejercicio: datos[i].fuente_corta si existe; si no, null (se arma como antes). */
export const fuenteCorta = x => txt(x?.fuente_corta) || null;
