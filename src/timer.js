import { t } from './i18n.js';
const KEY = 'timer';
export const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s/60)).padStart(2,'0')}m ${String(s%60).padStart(2,'0')}s`; };
/** Dígitos en la serif del logotipo; «m» y «s» con la cursiva del swash de la «i». */
export const fmtHTML = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const n = v => String(v).padStart(2, '0');
  return `<span class="n">${n(Math.floor(s / 60))}</span><span class="u">m</span> <span class="n">${n(s % 60)}</span><span class="u">s</span>`;
};
const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.6" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1.6" fill="currentColor"/></svg>',
  reset: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5v4h4"/></svg>',
};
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

/** Reloj integrado en la página (layout v2 del día): ocupa su lugar en el flujo y no se arrastra, así nunca tapa nada. */
export function dockTimerEn(slot) {
  const el = document.getElementById('timer');
  if (!el || !slot) return;
  if (!el.classList.contains('timer-dock') && !el.classList.contains('timer-slot')) home = { parent: el.parentNode, next: el.nextSibling };
  el.classList.remove('movido', 'arrastrando', 'abierto');
  el.classList.add('timer-slot');
  el.style.left = ''; el.style.top = '';
  slot.append(el);
}

export function undockTimer() {
  const el = document.getElementById('timer');
  if (!el) return;
  el.classList.remove('timer-dock', 'timer-slot', 'movido', 'arrastrando', 'abierto');
  el.style.left = el.style.top = '';
  if (home?.parent) {
    home.parent.insertBefore(el, home.next);
    home = null;
  }
  applySavedPos();
}

export function initTimer(el) {

  let st = Object.assign({ total: 30*60e3, left: 30*60e3, end: 0, running: false, min: true }, JSON.parse(localStorage.getItem(KEY) || '{}'));
  const save = () => localStorage.setItem(KEY, JSON.stringify(st));
  el.innerHTML = `<div class="t-time" role="timer" aria-live="off"></div>
    <div class="t-ctl">
      <button type="button" class="t-go"></button>
      <button type="button" class="t-rs" aria-label="${t('t.reiniciar')}" title="${t('t.reiniciar')}">${ICON.reset}</button>
      <button type="button" class="t-dur" aria-haspopup="true" aria-expanded="false"></button>
    </div>
    <div class="t-pre" role="group" aria-label="${t('t.dur')}">${[15,30,60].map(m=>`<button type="button" data-min="${m}" aria-label="${t('t.dur.min', { m })}">${m}<small>min</small></button>`).join('')}</div>
    <div class="t-bar"><i></i></div>`;
  const $ = s => el.querySelector(s);
  const left = () => st.running ? st.end - Date.now() : st.left;
  function draw() {
    const l = left(); $('.t-time').innerHTML = fmtHTML(l); $('.t-time').setAttribute('aria-label', fmt(l));
    $('.t-bar i').style.width = `${100 - Math.max(0, l) / st.total * 100}%`;
    const go = $('.t-go'), lbl = st.running ? t('t.pausar') : (st.left < st.total && st.left > 0 ? t('t.seguir') : t('t.iniciar'));
    const ic = st.running ? 'pause' : 'play';
    if (go.dataset.ic !== ic) { go.innerHTML = ICON[ic]; go.dataset.ic = ic; }
    go.setAttribute('aria-label', lbl); go.title = lbl;
    const dur = $('.t-dur'), mins = Math.round(st.total / 60e3);
    dur.innerHTML = `${mins}<small>min</small>`; dur.setAttribute('aria-label', t('t.dur.aria', { m: mins })); dur.title = t('t.dur.aria', { m: mins });
    dur.setAttribute('aria-expanded', el.classList.contains('abierto'));
    el.classList.toggle('on', st.running);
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

  const cerrarMenu = () => { el.classList.remove('abierto'); };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (dragged) { dragged = false; return; }
    if (b.dataset.min) { st = { ...st, total: b.dataset.min*60e3, left: b.dataset.min*60e3, running: false }; document.title = t('site'); stopRaf(); cerrarMenu(); }
    else if (b.classList.contains('t-go')) {
      cerrarMenu();
      if (st.running) { st.left = left(); st.running = false; stopRaf(); }
      else { if (st.left <= 0) st.left = st.total; st.end = Date.now() + st.left; st.running = true;
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
        startRaf(); }
    } else if (b.classList.contains('t-rs')) { cerrarMenu(); st.running = false; st.left = st.total; document.title = t('site'); stopRaf(); }
    else if (b.classList.contains('t-dur')) {
      const abrir = !el.classList.contains('abierto');
      el.classList.toggle('abierto', abrir);
      if (abrir) el.classList.toggle('abajo', el.getBoundingClientRect().top < 110);
    }
    save(); draw();
    if (el.classList.contains('movido')) clamp();
  });
  document.addEventListener('pointerdown', e => { if (el.classList.contains('abierto') && !el.contains(e.target)) { cerrarMenu(); draw(); } });

  // --- arrastrar con mouse o dedo (el asa, el encabezado, o todo el reloj minimizado) ---
  const POS = 'timer-pos';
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
  const canDragFrom = t => !el.classList.contains('timer-slot') && !t.closest('button, .t-pre, input');
  function onDown(e) {
    if (e.button != null && e.button !== 0) return;
    if (!canDragFrom(e.target)) return;
    e.stopPropagation();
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
    if (pos && !el.classList.contains('timer-dock')) localStorage.setItem(POS, JSON.stringify(pos));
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
  el.addEventListener('dblclick', e => {
    if (e.target.closest('button')) return;
    if (!el.classList.contains('timer-dock')) localStorage.removeItem(POS);
    el.classList.remove('movido'); el.style.left = el.style.top = '';
  });
  applySavedPos = () => { if (el.classList.contains('timer-dock')) return; const p = JSON.parse(localStorage.getItem(POS) || 'null'); if (p) place(p); else clamp(); };
  addEventListener('resize', applySavedPos);
  new MutationObserver(() => { if (el.classList.contains('movido')) clamp(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('langchange', () => {
    const rs = $('.t-rs'); rs.setAttribute('aria-label', t('t.reiniciar')); rs.title = t('t.reiniciar');
    el.querySelector('.t-pre').setAttribute('aria-label', t('t.dur'));
    el.querySelectorAll('[data-min]').forEach(b => b.setAttribute('aria-label', t('t.dur.min', { m: b.dataset.min })));
    draw();
  });
  draw();
  if (st.running) startRaf();
}
