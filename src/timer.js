import { t } from './i18n.js';
const KEY = 'timer';
export const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s/60)).padStart(2,'0')}m ${String(s%60).padStart(2,'0')}s`; };
function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t0 = ctx.currentTime + i * 0.35;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.18, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.2);
      o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + 2.3);
    });
  } catch {}
}

/** Área libre para el temporizador: en el estudio, entre el encabezado y las herramientas. */
export function safeArea(doc = document, vw = 0, vh = 0) {
  const width = vw || (typeof innerWidth === 'number' ? innerWidth : 0);
  const height = vh || (typeof innerHeight === 'number' ? innerHeight : 0);
  const tools = doc.querySelector?.('.es-tools');
  const head = doc.querySelector?.('.es-top');
  const top = head ? Math.min(height, head.getBoundingClientRect().bottom + 8) : 0;
  const bottom = tools ? Math.max(top, tools.getBoundingClientRect().top - 8) : height;
  return { top, bottom, width, height };
}

export function clampPos(left, top, w, h, box) {
  const maxX = Math.max(0, box.width - w);
  const maxY = Math.max(box.top, box.bottom - h);
  return {
    x: Math.min(Math.max(0, left), maxX),
    y: Math.min(Math.max(box.top, top), maxY),
  };
}

let home = null;
let applySavedPos = () => {};

/** En el estudio móvil el reloj entra al flujo, entre el lienzo y las herramientas. */
export function dockTimer(host) {
  const el = document.getElementById('timer');
  if (!el || !host) return;
  if (!el.classList.contains('timer-dock')) home = { parent: el.parentNode, next: el.nextSibling };
  el.classList.add('timer-dock');
  el.classList.remove('movido', 'arrastrando');
  el.style.left = '';
  el.style.top = '';
  const tools = host.querySelector('.es-tools');
  host.insertBefore(el, tools || null);
}

export function undockTimer() {
  const el = document.getElementById('timer');
  if (!el) return;
  el.classList.remove('timer-dock');
  if (home?.parent) {
    home.parent.insertBefore(el, home.next);
    home = null;
  }
  applySavedPos();
}

export function initTimer(el) {

  let st = Object.assign({ total: 30*60e3, left: 30*60e3, end: 0, running: false, min: true }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  el.innerHTML = `<div class="t-head">
      <div class="t-drag" title="${t('t.drag')}" aria-label="${t('t.drag.aria')}" role="button">⠿</div>
      <div class="t-lbl">${t('t.lbl')}</div>
      <button type="button" class="t-min" aria-label="${t('t.min')}">–</button>
    </div>
    <div class="t-time" aria-live="polite">30:00</div>
    <div class="t-bar"><i></i></div>
    <div class="t-pre">${[15,30,60].map(m=>`<button type="button" data-min="${m}">${m} min</button>`).join('')}</div>
    <div class="t-ctl"><button type="button" class="t-go primary">${t('t.iniciar')}</button><button type="button" class="t-rs">${t('t.reiniciar')}</button></div>`;
  const $ = s => el.querySelector(s);
  const left = () => st.running ? st.end - Date.now() : st.left;
  function draw() {
    const l = left(); $('.t-time').textContent = fmt(l);
    $('.t-bar i').style.width = `${100 - Math.max(0, l) / st.total * 100}%`;
    $('.t-go').textContent = st.running ? t('t.pausar') : (st.left < st.total && st.left > 0 ? t('t.seguir') : t('t.iniciar'));
    el.classList.toggle('min', st.min); el.classList.toggle('on', st.running);
    el.querySelectorAll('[data-min]').forEach(b => b.classList.toggle('sel', +b.dataset.min * 60e3 === st.total));
    if (st.running) document.title = `${fmt(l)} · ${t('site')}`;
  }
  function done() {
    st.running = false; st.left = 0; save(); chime();
    document.title = t('t.fin');
    if ('Notification' in window && Notification.permission === 'granted') new Notification(t('t.fin.notif'), { body: t('t.fin.body') });
    el.classList.add('fin'); setTimeout(() => el.classList.remove('fin'), 4000);
    stopRaf();
  }
  function tick() {
    if (st.running && left() <= 0) done();
    else draw();
  }
  let raf = 0;
  const stopRaf = () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } };
  const loop = () => { tick(); if (st.running) raf = requestAnimationFrame(loop); else raf = 0; };
  const startRaf = () => { if (!raf && st.running) raf = requestAnimationFrame(loop); };
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);

  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (b.dataset.min) { st = { ...st, total: b.dataset.min*60e3, left: b.dataset.min*60e3, running: false }; document.title = t('site'); stopRaf(); }
    else if (b.classList.contains('t-go')) {
      if (st.running) { st.left = left(); st.running = false; stopRaf(); }
      else { if (st.left <= 0) st.left = st.total; st.end = Date.now() + st.left; st.running = true;
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        startRaf(); }
    } else if (b.classList.contains('t-rs')) { st.running = false; st.left = st.total; document.title = t('site'); stopRaf(); }
    else if (b.classList.contains('t-min')) st.min = !st.min;
    save(); draw();
    if (el.classList.contains('movido')) clamp();
  });
  el.addEventListener('click', e => {
    if (dragged) { dragged = false; return; }
    if (st.min && !e.target.closest('button')) { st.min = false; save(); draw(); if (el.classList.contains('movido')) clamp(); }
  });

  // --- arrastrar con mouse o dedo (el asa, el encabezado, o todo el reloj minimizado) ---
  const POS = 'timer-pos', head = el.querySelector('.t-head');
  const clamp = () => {
    if (!el.classList.contains('movido')) return;
    const r = el.getBoundingClientRect();
    const p = clampPos(r.left, r.top, r.width, r.height, safeArea(document, innerWidth, innerHeight));
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    return { x: p.x / innerWidth, y: p.y / innerHeight };
  };
  const place = p => { el.classList.add('movido'); el.style.left = p.x * innerWidth + 'px'; el.style.top = p.y * innerHeight + 'px'; clamp(); };
  const saved = JSON.parse(localStorage.getItem(POS) || 'null'); if (saved) place(saved);
  let start = null, dragged = false;
  const canDragFrom = t => !t.closest('button, .t-pre, .t-ctl, .t-bar, input');
  function onDown(e) {
    if (el.classList.contains('timer-dock')) return;
    if (e.button != null && e.button !== 0) return;
    if (!canDragFrom(e.target)) return;
    if (!st.min && !e.target.closest('.t-head')) return;
    e.stopPropagation();
    // En el reloj chico no prevenimos el default hasta que hay arrastre: si no, no llega el click para agrandar.
    if (!st.min) e.preventDefault();
    const r = el.getBoundingClientRect();
    start = { dx: e.clientX - r.left, dy: e.clientY - r.top, id: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top };
    dragged = false;
    try { el.setPointerCapture(e.pointerId); } catch {}
  }
  function onMove(e) {
    if (!start || e.pointerId !== start.id) return;
    if (!dragged && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) {
      dragged = true;
      el.classList.add('movido', 'arrastrando');
      el.style.left = start.left + 'px';
      el.style.top = start.top + 'px';
    }
    if (!dragged) return;
    e.preventDefault();
    el.style.left = (e.clientX - start.dx) + 'px';
    el.style.top = (e.clientY - start.dy) + 'px';
    clamp();
  }
  function onUp(e) {
    if (!start || (e && e.pointerId !== start.id)) return;
    start = null;
    el.classList.remove('arrastrando');
    try { if (e) el.releasePointerCapture(e.pointerId); } catch {}
    const pos = clamp();
    if (pos) localStorage.setItem(POS, JSON.stringify(pos));
    if (dragged) setTimeout(() => { dragged = false; }, 0);
  }
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  // Si setPointerCapture falla (algunos WebView), el dedo sigue llegando al documento.
  addEventListener('pointermove', onMove, { passive: false });
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  head.addEventListener('dblclick', e => {
    if (e.target.closest('button')) return;
    localStorage.removeItem(POS); el.classList.remove('movido'); el.style.left = el.style.top = '';
  });
  applySavedPos = () => { if (el.classList.contains('timer-dock')) return; const p = JSON.parse(localStorage.getItem(POS) || 'null'); if (p) place(p); else clamp(); };
  addEventListener('resize', applySavedPos);
  new MutationObserver(() => { if (el.classList.contains('movido')) clamp(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('langchange', () => {
    const h = el.querySelector('.t-drag');
    h.title = t('t.drag'); h.setAttribute('aria-label', t('t.drag.aria'));
    $('.t-min').setAttribute('aria-label', t('t.min')); $('.t-lbl').textContent = t('t.lbl'); $('.t-rs').textContent = t('t.reiniciar');
    draw();
  });
  draw();
  if (st.running) startRaf();
}
