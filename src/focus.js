/** Visor de imágenes a pantalla completa: zoom (pellizco, doble toque, rueda), arrastre, deslizar entre páginas. */
import { t } from './i18n.js';

let el = null, cierre = null;
export const focusAbierto = () => !!el;

export const MAX_ZOOM = 6;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Límite de desplazamiento: la imagen escalada no deja huecos del lado que sobra. */
export function limiteDesplazo(ancho, alto, escala, cajaAncho, cajaAlto) {
  return { x: Math.max(0, (ancho * escala - cajaAncho) / 2), y: Math.max(0, (alto * escala - cajaAlto) / 2) };
}
/** Nueva traslación para que el punto bajo el dedo (relativo al centro) quede fijo al cambiar la escala. */
export function zoomEn(px, py, tx, ty, s0, s1) {
  return { x: px - ((px - tx) / s0) * s1, y: py - ((py - ty) / s0) * s1 };
}

const ICON = {
  atras: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  mas: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  menos: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  fs: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  lapiz: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z"/></svg>',
  ant: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
  sig: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6l6 6-6 6"/></svg>',
};
const sinGlifo = s => s.replace('⛶', '').trim();

export function openFocus(images, start = 0, paleta = '', onDibujar = null) {
  if (!images?.length) return;
  if (el) cierre?.(true);
  const previo = document.activeElement;
  const n = images.length;
  let i = clamp(start, 0, n - 1);
  const s = { k: 1, x: 0, y: 0 };

  el = document.createElement('div');
  el.className = 'focus';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', t('focus'));
  el.innerHTML = `<div class="f-stage"><img class="f-img" alt="" draggable="false"></div>
    <div class="f-bar">
      <button type="button" class="f-btn f-salir" aria-label="${t('f.volver')}" title="${t('f.volver')} (Esc)">${ICON.atras}<span>${t('f.volver')}</span></button>
      ${n > 1 ? `<span class="f-count" aria-live="polite"></span>` : '<span></span>'}
      <div class="f-tools">
        <button type="button" class="f-btn f-zout" aria-label="${t('f.zout')}" title="${t('f.zout')}">${ICON.menos}</button>
        <button type="button" class="f-btn f-zin" aria-label="${t('f.zin')}" title="${t('f.zin')}">${ICON.mas}</button>
        <button type="button" class="f-btn f-fs" aria-pressed="false" aria-label="${sinGlifo(t('f.fs'))}" title="${sinGlifo(t('f.fs'))}">${ICON.fs}</button>
        ${onDibujar ? `<button type="button" class="f-btn f-dibujar" aria-label="${t('es.abrir')}" title="${t('es.abrir')}">${ICON.lapiz}<span>${t('es.abrir')}</span></button>` : ''}
      </div>
    </div>
    ${n > 1 ? `<button type="button" class="f-btn f-nav f-prev" aria-label="${t('f.prev')}" title="${t('f.prev')}">${ICON.ant}</button><button type="button" class="f-btn f-nav f-next" aria-label="${t('f.next')}" title="${t('f.next')}">${ICON.sig}</button>` : ''}
    ${paleta ? `<div class="f-paleta">${paleta}</div>` : ''}
    ${n > 1 ? `<div class="f-chips">${images.map((m, k) => `<button type="button" data-k="${k}" aria-label="${m.label || ''}"><span class="f-th"><img src="${m.src}" alt=""></span><em>${m.label || ''}</em></button>`).join('')}</div>` : ''}`;
  document.body.append(el); document.body.classList.add('en-focus');
  const stage = el.querySelector('.f-stage'), img = el.querySelector('.f-img');

  // ── transformación
  const limite = () => limiteDesplazo(img.offsetWidth, img.offsetHeight, s.k, stage.clientWidth, stage.clientHeight);
  const aplicar = (extraX = 0) => {
    if (s.k <= 1.001) { s.k = 1; s.x = 0; s.y = 0; }
    else { const l = limite(); s.x = clamp(s.x, -l.x, l.x); s.y = clamp(s.y, -l.y, l.y); }
    img.style.transform = `translate(${s.x + extraX}px, ${s.y}px) scale(${s.k})`;
    el.classList.toggle('con-zoom', s.k > 1);
  };
  const centro = () => { const r = stage.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const zoomA = (k1, px, py) => {
    k1 = clamp(k1, 1, MAX_ZOOM);
    const p = zoomEn(px, py, s.x, s.y, s.k, k1);
    s.k = k1; s.x = p.x; s.y = p.y; aplicar();
  };
  const zoomCentro = f => zoomA(s.k * f, 0, 0);

  // ── navegación entre imágenes
  const pinta = () => {
    el.querySelector('.f-count')?.replaceChildren(document.createTextNode(`${i + 1}/${n}`));
    el.querySelector('.f-count')?.setAttribute('aria-label', t('f.cnt', { i: i + 1, n }));
    el.querySelectorAll('[data-k]').forEach(b => { const on = +b.dataset.k === i; b.classList.toggle('sel', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    el.querySelector('.f-chips .sel')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  const muestra = k => { i = ((k % n) + n) % n; img.src = images[i].src; img.alt = images[i].label || ''; s.k = 1; s.x = 0; s.y = 0; aplicar(); pinta(); };
  let animando = false;
  const ir = async (k, dir) => {
    if (n < 2 || animando) return;
    const destino = ((k % n) + n) % n; if (destino === i) return;
    dir = dir || (k > i ? 1 : -1);
    animando = true;
    const w = stage.clientWidth;
    try {
      if (img.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await img.animate([{ transform: img.style.transform, opacity: 1 }, { transform: `translate(${-dir * w * .5}px, 0) scale(1)`, opacity: 0 }], { duration: 130, easing: 'ease-in' }).finished;
        muestra(destino);
        await img.animate([{ transform: `translate(${dir * w * .25}px, 0) scale(1)`, opacity: 0 }, { transform: 'translate(0,0) scale(1)', opacity: 1 }], { duration: 190, easing: 'ease-out' }).finished;
      } else muestra(destino);
    } catch { muestra(destino); }
    animando = false;
  };

  // ── gestos: un dedo (arrastrar / deslizar), dos dedos (pellizco), doble toque, rueda
  const ptrs = new Map();
  let g = null, ultimoToque = null;
  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const medio = () => { const [a, b] = [...ptrs.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  const rel = p => { const c = centro(); return { x: p.x - c.x, y: p.y - c.y }; };
  stage.addEventListener('pointerdown', e => {
    if (e.button != null && e.button !== 0) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { stage.setPointerCapture(e.pointerId); } catch {}
    if (ptrs.size === 2) {
      const m = rel(medio());
      g = { modo: 'pinch', d0: dist(), k0: s.k, m0: m, x0: s.x, y0: s.y };
    } else if (ptrs.size === 1) {
      g = { modo: s.k > 1 ? 'pan' : 'swipe', x: e.clientX, y: e.clientY, sx: s.x, sy: s.y, dx: 0, dy: 0, t: Date.now(), mov: false };
    }
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!g) return;
    if (g.modo === 'pinch' && ptrs.size >= 2) {
      const k1 = clamp(g.k0 * dist() / g.d0, 1, MAX_ZOOM), m = rel(medio());
      const p = zoomEn(g.m0.x, g.m0.y, g.x0, g.y0, g.k0, k1);
      s.k = k1; s.x = p.x + (m.x - g.m0.x); s.y = p.y + (m.y - g.m0.y); aplicar();
    } else if (g.modo === 'pan') {
      g.mov = true; s.x = g.sx + (e.clientX - g.x); s.y = g.sy + (e.clientY - g.y); aplicar();
    } else if (g.modo === 'swipe') {
      g.dx = e.clientX - g.x; g.dy = e.clientY - g.y;
      if (!g.mov && Math.hypot(g.dx, g.dy) > 8) g.mov = true;
      if (g.mov && Math.abs(g.dx) > Math.abs(g.dy) && n > 1 && !animando) aplicar(g.dx * .9);
    }
  });
  const fin = e => {
    if (!ptrs.has(e.pointerId)) return;
    const eraDos = g?.modo === 'pinch';
    ptrs.delete(e.pointerId);
    try { stage.releasePointerCapture(e.pointerId); } catch {}
    if (eraDos) { g = ptrs.size === 1 ? { modo: s.k > 1 ? 'pan' : 'swipe', x: [...ptrs.values()][0].x, y: [...ptrs.values()][0].y, sx: s.x, sy: s.y, dx: 0, dy: 0, t: Date.now(), mov: true, tras: true } : null; if (s.k <= 1.02) { s.k = 1; aplicar(); } return; }
    if (!g || ptrs.size) return;
    const gg = g; g = null;
    if (gg.modo === 'swipe') {
      const w = stage.clientWidth, v = Math.abs(gg.dx) / Math.max(1, Date.now() - gg.t);
      if (e.type === 'pointerup' && n > 1 && Math.abs(gg.dx) > Math.abs(gg.dy) && (Math.abs(gg.dx) > w * .18 || (v > .5 && Math.abs(gg.dx) > 40))) { aplicar(); ir(i + (gg.dx < 0 ? 1 : -1), gg.dx < 0 ? 1 : -1); return; }
      aplicar();
    }
    // doble toque / doble clic
    if (e.type === 'pointerup' && !gg.mov && !gg.tras) {
      const ahora = Date.now();
      if (ultimoToque && ahora - ultimoToque.t < 320 && Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) < 30) {
        ultimoToque = null;
        const p = rel({ x: e.clientX, y: e.clientY });
        if (s.k > 1) { s.k = 1; s.x = 0; s.y = 0; aplicar(); } else zoomA(2.5, p.x, p.y);
      } else ultimoToque = { t: ahora, x: e.clientX, y: e.clientY };
    }
  };
  stage.addEventListener('pointerup', fin);
  stage.addEventListener('pointercancel', fin);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const p = rel({ x: e.clientX, y: e.clientY });
    zoomA(s.k * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0018)), p.x, p.y);
  }, { passive: false });
  stage.addEventListener('dblclick', e => e.preventDefault());
  addEventListener('resize', aplicar);

  // ── historia: «atrás» del navegador cierra el visor
  history.pushState({ visor: 1 }, '');
  const alAtras = () => { if (el) desmontar(); };
  addEventListener('popstate', alAtras);

  const desmontar = () => {
    if (!el) return;
    document.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', fs);
    removeEventListener('popstate', alAtras); removeEventListener('resize', aplicar);
    el.remove(); el = null; cierre = null; document.body.classList.remove('en-focus');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    try { previo?.focus?.({ preventScroll: true }); } catch {}
  };
  // sinHistoria: al abrir el estudio o reemplazar el visor no hace falta volver atrás en la historia
  cierre = sinHistoria => { if (!el) return; if (!sinHistoria && history.state?.visor) history.back(); else desmontar(); };

  const key = e => {
    if (e.key === 'Escape') { e.preventDefault(); cierre(); }
    else if (e.key === 'ArrowLeft') ir(i - 1, -1);
    else if (e.key === 'ArrowRight') ir(i + 1, 1);
    else if (e.key === '+' || e.key === '=') zoomCentro(1.4);
    else if (e.key === '-' || e.key === '_') zoomCentro(1 / 1.4);
    else if (e.key === '0') { s.k = 1; aplicar(); }
  };
  const fs = () => { const b = el?.querySelector('.f-fs'); if (!b) return; const on = !!document.fullscreenElement; b.setAttribute('aria-pressed', on); const l = sinGlifo(t(on ? 'f.fs.salir' : 'f.fs')); b.title = l; b.setAttribute('aria-label', l); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !el.contains(b) || b.classList.contains('sw')) return;
    if (b.dataset.k) ir(+b.dataset.k, +b.dataset.k > i ? 1 : -1);
    else if (b.classList.contains('f-prev')) ir(i - 1, -1);
    else if (b.classList.contains('f-next')) ir(i + 1, 1);
    else if (b.classList.contains('f-zin')) zoomCentro(1.5);
    else if (b.classList.contains('f-zout')) zoomCentro(1 / 1.5);
    else if (b.classList.contains('f-dibujar')) { const k = i; cierre(true); onDibujar(k); }
    else if (b.classList.contains('f-fs')) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else document.documentElement.requestFullscreen?.().catch(() => {}); }
    else if (b.classList.contains('f-salir')) cierre();
  });
  document.addEventListener('keydown', key);
  document.addEventListener('fullscreenchange', fs);
  muestra(i);
  img.addEventListener('load', aplicar);
  el.tabIndex = -1; el.style.outline = 'none'; el.focus({ preventScroll: true });
}
