/**
 * «Movimiento»: deja vivo el brillo de los pinceles que se mueven mientras pintás.
 * Hoy solo los holográficos (clásico y rosa) tienen animación al pintar: sus destellos y el tornasol
 * cambian con cada tramo nuevo. Con Movimiento prendido, esos destellos siguen titilando y recorriendo
 * el trazo, y un brillo suave lo atraviesa, en una capa encima del lienzo. El lienzo (lo que se
 * descarga o se sube) no cambia: la animación es solo para mirar.
 */
import { resampleByDistance, hash } from './brushes.js';

export const ANIMADOS = new Set(['holo', 'holorosa']);
export const MAX_ANIMADOS = 60;
const CLAVE = 'movimiento';

/** Estado inicial: lo guardado manda; si no hay nada, prendido salvo que el sistema pida menos movimiento. */
export function movimientoInicial({ guardado = null, reducido = false } = {}) {
  if (guardado === 'on') return true;
  if (guardado === 'off') return false;
  return !reducido;
}

/** Trazos que se animan: los holográficos que siguen en la hoja (después del último «limpiar»), los últimos `max`. */
export function trazosAnimables(trazos = [], max = MAX_ANIMADOS) {
  let desde = 0;
  trazos.forEach((s, i) => { if (s?.tool === 'limpiar' || s?.t === 'limpiar') desde = i + 1; });
  const vivos = trazos.slice(desde).filter(s => s && !(s.fill || s.f || s.kind === 'fill') && ANIMADOS.has(s.tool || s.t) && (s.points || s.p || []).length);
  return vivos.slice(-max);
}

const cache = new WeakMap();
function geometria(s) {
  let g = cache.get(s);
  if (g) return g;
  const raw = s.points || s.p || [];
  const pts = raw.map(p => Array.isArray(p) ? { x: +p[0], y: +p[1], pr: +(p[2] ?? 0.55) } : { x: +p.x, y: +p.y, pr: +(p.pr ?? 0.5) });
  if (pts.length === 1) pts.push({ ...pts[0], x: pts[0].x + 0.8, y: pts[0].y + 0.4 });
  const smp = resampleByDistance(pts, 2.4);
  const size = Math.max(0.3, Math.min(4, +(s.size ?? s.sz ?? 1) || 1));
  const w = (24 + pts.reduce((a, p) => a + p.pr, 0) / pts.length * 12) * size;
  const total = smp.length ? (smp[smp.length - 1].s || 0) : 0;
  const semilla = hash(pts[0].x * 0.37, pts[0].y * 0.73);
  g = { smp, w, total, semilla, alpha: Math.max(0.05, Math.min(1, s.alpha ?? s.a ?? 1)) };
  cache.set(s, g);
  return g;
}
const puntoEn = (g, d) => g.smp[Math.max(0, Math.min(g.smp.length - 1, Math.round(d / 2.4)))];

function estrella(c, x, y, r) {
  c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x + r * 0.08, y - r * 0.08, x + r, y); c.quadraticCurveTo(x + r * 0.08, y + r * 0.08, x, y + r);
  c.quadraticCurveTo(x - r * 0.08, y + r * 0.08, x - r, y); c.quadraticCurveTo(x - r * 0.08, y - r * 0.08, x, y - r);
  c.fill();
}

/** Dibuja un cuadro de la animación de un trazo holográfico en `c` (tiempo en segundos). */
export function cuadroHolo(c, s, tiempo) {
  const g = geometria(s);
  if (!g.smp.length) return;
  const { w, total, semilla } = g;
  c.save();
  c.globalAlpha = g.alpha;
  // brillo que recorre el trazo
  if (total > w) {
    const largo = Math.min(total * 0.35, w * 5), vel = Math.max(60, w * 4);
    const u = ((tiempo * vel + semilla * total) % (total + largo)) - largo * 0.2;
    c.lineCap = 'round';
    for (let d = Math.max(0, u - largo); d < Math.min(total, u); d += 2.4) {
      const a = puntoEn(g, d), b = puntoEn(g, d + 2.4), f = 1 - (u - d) / largo;
      c.strokeStyle = `rgba(255,255,255,${(0.42 * Math.sin(Math.PI * Math.max(0, Math.min(1, f)))).toFixed(3)})`;
      c.lineWidth = w * 0.5;
      c.beginPath(); c.moveTo(a.x - w * 0.06, a.y - w * 0.08); c.lineTo(b.x - w * 0.06, b.y - w * 0.08); c.stroke();
    }
  }
  // destellos que titilan y se deslizan por el trazo
  const n = Math.max(1, Math.round(total / (w * 2.2)));
  c.fillStyle = '#fff'; c.shadowColor = 'rgba(255,255,255,1)';
  for (let k = 0; k < n; k++) {
    const hk = hash(k * 1.37 + semilla * 10, semilla * 3.1 + k);
    const sentido = hk > 0.5 ? 1 : -1;
    const d = (((k + 0.5) / n) * total + sentido * tiempo * w * 0.9 + total * 4) % Math.max(1, total);
    const p = puntoEn(g, d);
    const brillo = Math.max(0, Math.sin(tiempo * (2.2 + hk * 1.6) + k * 1.9 + semilla * 6));
    if (brillo < 0.05) continue;
    const r = w * (0.16 + hk * 0.16) * (0.35 + 0.85 * brillo);
    c.globalAlpha = g.alpha * (0.35 + 0.65 * brillo);
    c.shadowBlur = r * 0.9;
    estrella(c, p.x - w * 0.1, p.y - w * 0.14, r);
  }
  c.restore();
}

/**
 * Capa animada encima de un lienzo. `trazos()` devuelve la lista actual (se lee en cada cuadro, así deshacer,
 * rehacer y limpiar se reflejan solos). Devuelve { on, alternar(v), destruir() }.
 */
export function crearMovimiento(lienzo, trazos, { inicial } = {}) {
  const capa = document.createElement('canvas');
  capa.className = 'mov-capa';
  capa.setAttribute('aria-hidden', 'true');
  Object.assign(capa.style, { position: 'absolute', pointerEvents: 'none', left: '0px', top: '0px' });
  const padre = lienzo.parentNode;
  if (getComputedStyle(padre).position === 'static') padre.style.position = 'relative';
  padre.insertBefore(capa, lienzo.nextSibling);
  const c = capa.getContext('2d');
  const reducido = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let guardado = null; try { guardado = localStorage.getItem(CLAVE); } catch {}
  let on = inicial ?? movimientoInicial({ guardado, reducido });
  let raf = 0, ultimo = 0;
  const ubicar = () => {
    if (capa.width !== lienzo.width || capa.height !== lienzo.height) { capa.width = lienzo.width; capa.height = lienzo.height; }
    capa.style.left = (lienzo.offsetLeft + lienzo.clientLeft) + 'px'; capa.style.top = (lienzo.offsetTop + lienzo.clientTop) + 'px';
    capa.style.width = lienzo.clientWidth + 'px'; capa.style.height = lienzo.clientHeight + 'px';
  };
  const cuadro = ms => {
    raf = 0;
    if (!lienzo.isConnected) return destruir();
    if (!on) return;
    raf = requestAnimationFrame(cuadro);
    if (document.hidden || ms - ultimo < 33) return; // ~30 cuadros por segundo
    ultimo = ms;
    ubicar();
    c.clearRect(0, 0, capa.width, capa.height);
    for (const s of trazosAnimables(trazos())) cuadroHolo(c, s, ms / 1000);
  };
  const alternar = (v = !on) => {
    on = !!v;
    try { localStorage.setItem(CLAVE, on ? 'on' : 'off'); } catch {}
    if (on && !raf) raf = requestAnimationFrame(cuadro);
    if (!on) { if (raf) cancelAnimationFrame(raf); raf = 0; c.clearRect(0, 0, capa.width, capa.height); }
    return on;
  };
  function destruir() { if (raf) cancelAnimationFrame(raf); raf = 0; capa.remove(); }
  if (on) raf = requestAnimationFrame(cuadro);
  return { get on() { return on; }, alternar, destruir, capa };
}
