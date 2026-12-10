/**
 * Pinceles «con volumen y color»: Plastilina (claymorphism), Risografía y Holográfico (clásico y rosa).
 * Los usan «Dibujar en pantalla» y la Instalación (a través de src/pinceles.js). Todo es determinista:
 * el mismo trazo pinta igual al rehacer, descargar o reproducir en el mural.
 * Cada pincel se pinta en una capa auxiliar (solo el rectángulo del trazo) y se compone sobre el lienzo.
 */
import { resampleByDistance, hash } from './brushes.js';

// ── utilidades de color
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function rgb(hex) {
  let n = String(hex || '#888888').replace('#', '');
  if (n.length === 3) n = n.split('').map(c => c + c).join('');
  const v = parseInt(n.slice(0, 6), 16);
  return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : [136, 136, 136];
}
const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hsl = (h, s, l, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
const media = pts => pts.reduce((s, p) => s + (p.pr ?? 0.5), 0) / Math.max(1, pts.length);

// ── capa auxiliar compartida (se reutiliza para no pedir memoria en cada cuadro)
const _capas = [];
function capa(i, c2, pts, margen) {
  const W = c2.canvas.width, H = c2.canvas.height;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  x0 = Math.max(0, Math.floor(x0 - margen)); y0 = Math.max(0, Math.floor(y0 - margen));
  x1 = Math.min(W, Math.ceil(x1 + margen)); y1 = Math.min(H, Math.ceil(y1 + margen));
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const c = _capas[i] || (_capas[i] = document.createElement('canvas'));
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.shadowColor = 'rgba(0,0,0,0)'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0;
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(1, 0, 0, 1, -x0, -y0);
  return { c, g, x0, y0, w, h };
}
const poner = (c2, L, dx = 0, dy = 0) => c2.drawImage(L.c, 0, 0, L.w, L.h, L.x0 + dx, L.y0 + dy, L.w, L.h);

function ruta(g, smp, dx = 0, dy = 0) {
  g.beginPath(); g.moveTo(smp[0].x + dx, smp[0].y + dy);
  for (let i = 1; i < smp.length; i++) g.lineTo(smp[i].x + dx, smp[i].y + dy);
  if (smp.length === 1) g.lineTo(smp[0].x + dx + 0.01, smp[0].y + dy);
}
function trazo(g, smp, ancho, estilo, dx = 0, dy = 0) {
  ruta(g, smp, dx, dy);
  g.lineWidth = Math.max(0.5, ancho); g.strokeStyle = estilo; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
/** Ángulo del trazo en la muestra i. */
function angulo(smp, i) {
  const a = smp[Math.max(0, i - 2)], b = smp[Math.min(smp.length - 1, i + 2)];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// ═══════════════ PLASTILINA (claymorphism) ═══════════════
/** Chorizo de plastilina inflado: sombra proyectada abajo-derecha, borde inferior oscuro, volumen y brillo arriba-izquierda. */
export function plastilina(c2, pts, color, size) {
  const smp = resampleByDistance(pts, 2.2); if (!smp.length) return;
  const w = (24 + media(pts) * 14) * size;
  const L = capa(0, c2, smp, w * 1.5 + 6), g = L.g;
  const base = rgb(color), oscuro = mezcla(base, [38, 14, 56], 0.5), claro = mezcla(base, [255, 255, 255], 0.5);
  const lx = -0.6, ly = -0.8; // hacia dónde mira la luz (arriba-izquierda)

  // 1) sombra proyectada, suave, hacia abajo-derecha
  g.save();
  g.shadowColor = 'rgba(40,16,60,0.42)'; g.shadowBlur = w * 0.55; g.shadowOffsetX = w * 0.2; g.shadowOffsetY = w * 0.3;
  trazo(g, smp, w, css(oscuro, 1));
  g.restore();

  // 2) cuerpo: capas cada vez más finas y más claras, corridas hacia la luz (da el volumen de «globo»)
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const t = i / N, ancho = w * (1 - 0.74 * t);
    const k = (w - ancho) / 2 * 0.86;
    const col = t < 0.35 ? mezcla(oscuro, base, t / 0.35) : mezcla(base, claro, Math.pow((t - 0.35) / 0.65, 1.15));
    trazo(g, smp, ancho, css(col, 1), lx * k, ly * k);
  }

  // 3) grano mate de plastilina (puntitos claros y oscuros dentro del volumen)
  const paso = Math.max(2, Math.round(w / 9)), maxPts = 5000;
  let n = 0;
  for (let i = 0; i < smp.length && n < maxPts; i += paso) {
    const p = smp[i];
    for (let k = 0; k < 3; k++) {
      const a = hash(p.x * 0.13 + k, p.y * 0.17) * Math.PI * 2, r = Math.sqrt(hash(p.y + k * 3.1, p.x * 0.7)) * w * 0.42;
      const x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      g.fillStyle = hash(x, y) > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,10,40,0.08)';
      g.fillRect(x, y, 1.3, 1.3); n++;
    }
  }

  // 4) brillo: línea suave arriba-izquierda y un reflejo chico
  g.save();
  g.shadowColor = 'rgba(255,255,255,0.6)'; g.shadowBlur = w * 0.1;
  trazo(g, smp, w * 0.11, 'rgba(255,255,255,0.38)', lx * w * 0.2, ly * w * 0.22);
  g.restore();
  for (let i = 0; i < smp.length; i += Math.max(6, Math.round(w * 1.6))) {
    const p = smp[i];
    g.fillStyle = 'rgba(255,255,255,0.32)';
    g.beginPath(); g.ellipse(p.x + lx * w * 0.2, p.y + ly * w * 0.22, w * 0.07, w * 0.04, -0.6, 0, Math.PI * 2); g.fill();
  }
  poner(c2, L);
}

// ═══════════════ RISOGRAFÍA ═══════════════
/** Tintas Riso estándar (valores de pantalla aproximados que usa la industria). */
export const RISO_TINTAS = [
  { id: 'pink', hex: '#FF48B0' }, { id: 'blue', hex: '#0078BF' }, { id: 'yellow', hex: '#FFE800' },
  { id: 'teal', hex: '#00838A' }, { id: 'red', hex: '#F15060' }, { id: 'black', hex: '#000000' },
  { id: 'federal', hex: '#3D5588' }, { id: 'orange', hex: '#FF6C2F' }, { id: 'green', hex: '#00A95C' },
];

/** Tinta plana semitransparente: multiplica con lo de abajo, con grano, bordes irregulares y un pequeño desfase de registro por color. */
export function riso(c2, pts, color, size) {
  const smp = resampleByDistance(pts, 2); if (!smp.length) return;
  const w = (15 + media(pts) * 12) * size;
  const L = capa(0, c2, smp, w + 10), g = L.g;
  const tinta = rgb(color);

  // cuerpo plano
  trazo(g, smp, w * 0.96, css(tinta, 0.9));
  // borde levemente irregular: bultitos hacia afuera y mordidas hacia adentro
  const paso = 2;
  for (let i = 0; i < smp.length; i += paso) {
    const p = smp[i], a = angulo(smp, i), nx = -Math.sin(a), ny = Math.cos(a);
    for (const lado of [-1, 1]) {
      const h1 = hash(p.x * 0.31 + lado, p.y * 0.29), h2 = hash(p.y * 0.23, p.x * 0.41 + lado);
      const r = 0.5 + h1 * 1.1, off = lado * (w * 0.48 + (h2 - 0.5) * 1.6);
      g.globalCompositeOperation = h2 > 0.45 ? 'source-over' : 'destination-out';
      g.fillStyle = h2 > 0.45 ? css(tinta, 0.9) : 'rgba(0,0,0,0.85)';
      g.beginPath(); g.arc(p.x + nx * off, p.y + ny * off, r, 0, Math.PI * 2); g.fill();
    }
  }
  // manchas suaves de densidad (la tinta no cubre parejo) y grano de tóner
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < smp.length; i += Math.max(4, Math.round(w / 3))) {
    const p = smp[i], r = w * (0.5 + hash(p.x, p.y) * 0.5);
    const x = p.x + (hash(p.y, p.x) - 0.5) * w * 0.5, y = p.y + (hash(p.x * 1.7, p.y) - 0.5) * w * 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${0.1 + hash(x, y) * 0.14})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  let n = 0;
  for (let i = 0; i < smp.length && n < 9000; i++) {
    const p = smp[i], cuantos = Math.ceil(w / 4);
    for (let k = 0; k < cuantos; k++) {
      const hx = hash(p.x * 0.9 + k * 1.3, p.y * 0.7 + i * 0.01), hy = hash(p.y * 1.1 + k, p.x * 0.5);
      if (hx < 0.74) continue;
      const x = p.x + (hy - 0.5) * w, y = p.y + (hash(hx, hy) - 0.5) * w;
      g.fillStyle = `rgba(0,0,0,${0.3 + hx * 0.4})`;
      g.fillRect(x, y, 0.8 + hy * 0.9, 0.8 + hx * 0.8); n++;
    }
  }
  g.globalCompositeOperation = 'source-over';

  // desfase de registro: chico, «al azar» pero fijo para cada color
  const sd = rgb(color).reduce((s, v, i) => s + v * (i + 3), 0);
  const ang = hash(sd * 0.013, 7.7) * Math.PI * 2, mag = (1 + hash(sd * 0.007, 3.1) * 2.4) * (c2.canvas.width / 1200);
  c2.save();
  c2.globalCompositeOperation = 'multiply';
  poner(c2, L, Math.cos(ang) * mag, Math.sin(ang) * mag);
  c2.restore();
}

// ═══════════════ HOLOGRÁFICO (clásico y rosa) ═══════════════
const HOLO = {
  clasico: {
    // base cromada/plateada y arcoíris completo
    sombra: 'rgba(70,60,120,0.30)', borde: 'rgba(90,96,130,0.55)',
    cromo: [[0, [112, 122, 146]], [0.28, [214, 220, 232]], [0.5, [255, 255, 255]], [0.76, [188, 196, 214]], [1, [100, 110, 138]]],
    tono: f => f * 360, sat: 84, luz: 72, alfa: 0.62, relieve: 0.17,
  },
  rosa: {
    // base rosa pastel y tornasol rosa–lila–durazno–celeste
    sombra: 'rgba(150,70,120,0.28)', borde: 'rgba(196,110,150,0.55)',
    cromo: [[0, [236, 150, 188]], [0.3, [255, 205, 225]], [0.52, [255, 240, 246]], [0.78, [250, 192, 214]], [1, [226, 140, 180]]],
    // rosa → lila → celeste → lila → durazno → rosa (sin pasar por verdes)
    tono: f => { const pal = [335, 285, 215, 300, 380, 350, 335]; const x = f * 6, i = Math.min(5, Math.floor(x)), t = x - i; return pal[i] + (pal[i + 1] - pal[i]) * t; },
    sat: 82, luz: 83, alfa: 0.56, relieve: 0.12,
  },
};

export function holografico(c2, pts, variante, size) {
  const V = HOLO[variante] || HOLO.clasico;
  const smp = resampleByDistance(pts, 2.4); if (!smp.length) return;
  const w = (24 + media(pts) * 12) * size;
  const L = capa(0, c2, smp, w * 1.4 + 6), g = L.g;
  const N = 12;

  // 1) borde y sombra suave (se ve bien sobre fondo claro y oscuro)
  g.save();
  g.shadowColor = V.sombra; g.shadowBlur = w * 0.4; g.shadowOffsetX = w * 0.08; g.shadowOffsetY = w * 0.14;
  trazo(g, smp, w + 2, V.borde);
  g.restore();

  // 2) base cromada: franjas concéntricas claro/oscuro, con la luz corrida arriba-izquierda
  const cromo = t => { const c = V.cromo; for (let i = 1; i < c.length; i++) if (t <= c[i][0]) { const a = c[i - 1], b = c[i]; return mezcla(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return c[c.length - 1][1]; };
  for (let i = 0; i <= N; i++) {
    const t = i / N, ancho = w * (1 - t * 0.9), k = (w - ancho) / 2 * 0.5;
    trazo(g, smp, ancho, css(cromo(t), 1), -0.6 * k, -0.8 * k);
  }

  // 3) iridiscencia: el tono recorre el espectro según la posición, el ángulo del trazo y la franja de ancho
  const total = smp[smp.length - 1].s || 1;
  const fase = i => {
    const p = smp[i], a = angulo(smp, i);
    return ((p.s || 0) / 170 + Math.sin(a) * 0.32 + Math.cos(a * 2) * 0.12 + p.x * 0.0011 + p.y * 0.0017 + 4) % 1;
  };
  const bandas = [[1, 0], [0.62, 0.16], [0.3, 0.34]];
  for (const [rel, desf] of bandas) {
    for (let i = 1; i < smp.length; i++) {
      const f = (fase(i) + desf) % 1, a = smp[i - 1], b = smp[i];
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
      g.lineWidth = w * rel; g.lineCap = 'round';
      g.strokeStyle = hsl(V.tono(f), V.sat, V.luz - (rel < 1 ? 4 : 0), V.alfa * (rel === 1 ? 0.8 : 0.7));
      g.stroke();
    }
    if (smp.length === 1) { g.fillStyle = hsl(V.tono(0.1), V.sat, V.luz, V.alfa); g.beginPath(); g.arc(smp[0].x, smp[0].y, w * rel / 2, 0, Math.PI * 2); g.fill(); }
  }

  // relieve cromado por encima del tornasol (se ve el metal/perlado de abajo)
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, ancho = w * (1 - t * 0.9), k = (w - ancho) / 2 * 0.5;
    trazo(g, smp, ancho, css(cromo(t), V.relieve), -0.6 * k, -0.8 * k);
  }

  // 4) reflejos: línea fina brillante, línea secundaria y destellos en cruz
  g.save();
  g.shadowColor = 'rgba(255,255,255,0.95)'; g.shadowBlur = w * 0.12;
  trazo(g, smp, w * 0.1, 'rgba(255,255,255,0.8)', -0.6 * w * 0.2, -0.8 * w * 0.2);
  g.restore();
  trazo(g, smp, w * 0.05, 'rgba(255,255,255,0.45)', 0.5 * w * 0.22, 0.7 * w * 0.2);
  const cada = Math.max(8, Math.round(w * 2.2));
  for (let i = Math.round(cada / 2); i < smp.length; i += cada) {
    const p = smp[i], r = w * (0.18 + hash(p.x, p.y) * 0.16);
    if (hash(p.y * 0.3, p.x * 0.3) < 0.25) continue;
    g.save(); g.translate(p.x - w * 0.1, p.y - w * 0.14);
    g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = r * 0.8;
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath();
    g.moveTo(0, -r); g.quadraticCurveTo(r * 0.08, -r * 0.08, r, 0); g.quadraticCurveTo(r * 0.08, r * 0.08, 0, r);
    g.quadraticCurveTo(-r * 0.08, r * 0.08, -r, 0); g.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r);
    g.fill(); g.restore();
  }
  poner(c2, L);
}
