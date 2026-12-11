// Compartir un dibujo: Web Share API (con la imagen si se puede) o X / WhatsApp / copiar link. Nunca publica solo.
import { tc } from './textos.js';

export const SITIO = 'https://diario-de-dibujo.vercel.app';
export const linkDia = s => `${SITIO}/dia/${s.dia || s.fecha}`;
export function enlaces(s, texto = tc('compartir.texto')) {
  const url = linkDia(s);
  return {
    url,
    x: `https://x.com/intent/post?text=${encodeURIComponent(texto)}&url=${encodeURIComponent(url)}`,
    wa: `https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`,
  };
}
async function copiar(txt) {
  try { await navigator.clipboard.writeText(txt); return true; } catch {
    const t = Object.assign(document.createElement('textarea'), { value: txt }); document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); return ok;
  }
}
/** Abre el compartir nativo; si no hay, despliega el menú de respaldo dentro de `cont`. */
export async function compartir(s, cont, texto = tc('compartir.texto')) {
  const { url, x, wa } = enlaces(s, texto);
  if (navigator.share) {
    try {
      let files;
      try {
        const blob = await fetch(s.url, { mode: 'cors' }).then(r => r.ok ? r.blob() : null);
        const f = blob && new File([blob], `diario-${s.fecha}.${(blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`, { type: blob.type });
        if (f && navigator.canShare?.({ files: [f] })) files = [f];
      } catch {}
      await navigator.share({ title: 'Diario de dibujo', text: texto, url, ...(files ? { files } : {}) });
      return;
    } catch (e) { if (e?.name === 'AbortError') return; }
  }
  cont.querySelector('.c-share-menu')?.remove();
  const m = document.createElement('div');
  m.className = 'c-share-menu';
  m.innerHTML = `<a href="${x}" target="_blank" rel="noopener noreferrer">X</a><a href="${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a><button type="button" data-copiar>${tc('compartir.copiar')}</button>`;
  m.querySelector('[data-copiar]').onclick = async ev => { if (await copiar(url)) ev.target.textContent = tc('compartir.copiado'); };
  cont.append(m);
}
export { copiar };
