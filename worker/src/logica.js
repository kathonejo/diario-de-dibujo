// Comunidad del Diario de dibujo: reglas puras (sin red ni base de datos).
// Las usan el Worker de Cloudflare, el modo demostración del navegador y los tests.

export const TZ_DEFAULT = 'America/Argentina/Buenos_Aires';
export const NORMAS_VERSION = '2026-12-borrador-1';
/** Los 4 pinceles nuevos (ids de src/pinceles.js). */
export const PINCELES_NUEVOS = ['plastilina', 'riso', 'holo', 'holorosa'];
export const LIMITE_NOMBRE = 40;
export const AVATARES = ['#FF48B0', '#0078BF', '#FFE800', '#00838A', '#F15060', '#3D5588', '#FF6C2F', '#00A95C', '#FFFFFF'];

// ---------- fechas ----------
const okFecha = f => /^\d{4}-\d{2}-\d{2}$/.test(f || '') && new Date(f + 'T00:00:00Z').toISOString().slice(0, 10) === f;
export function zonaValida(tz) {
  if (!tz || typeof tz !== 'string' || tz.length > 64) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}
/** Fecha local AAAA-MM-DD de un instante en una zona horaria. */
export function fechaLocal(instante, tz = TZ_DEFAULT) {
  const d = instante instanceof Date ? instante : new Date(instante);
  const zona = zonaValida(tz) ? tz : TZ_DEFAULT;
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
const diaNum = f => Math.round(Date.parse(f + 'T00:00:00Z') / 864e5);
export const sumarDias = (f, n) => new Date((diaNum(f) + n) * 864e5).toISOString().slice(0, 10);

// ---------- racha ----------
/**
 * Racha de días seguidos con al menos un dibujo subido.
 * fechas: fechas locales (pueden repetirse, en cualquier orden). hoy: fecha local de "ahora".
 * La racha actual sigue viva si el último día con dibujo es hoy o ayer (todavía tenés hoy para subir).
 */
export function calcularRacha(fechas = [], hoy) {
  const dias = [...new Set(fechas.filter(okFecha))].map(diaNum).sort((a, b) => a - b);
  if (!dias.length) return { actual: 0, mejor: 0, dias: 0, ultimo: null };
  let mejor = 1, run = 1;
  for (let i = 1; i < dias.length; i++) {
    run = dias[i] === dias[i - 1] + 1 ? run + 1 : 1;
    if (run > mejor) mejor = run;
  }
  const ult = dias[dias.length - 1];
  const h = okFecha(hoy) ? diaNum(hoy) : ult;
  let actual = 0;
  if (h - ult <= 1 && ult <= h) { actual = 1; for (let i = dias.length - 1; i > 0 && dias[i] === dias[i - 1] + 1; i--) actual++; }
  return { actual, mejor, dias: dias.length, ultimo: new Date(ult * 864e5).toISOString().slice(0, 10) };
}

// ---------- invitaciones ----------
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para que se lea bien
export function nuevoCodigo(rand = n => crypto.getRandomValues(new Uint8Array(n))) {
  const b = rand(10);
  let s = ''; for (const x of b) s += ALFABETO[x % ALFABETO.length];
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}
export const normalizarCodigo = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{5})(.+)$/, '$1-$2');
export const formatoCodigo = c => /^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(c);
/**
 * ¿Sirve esta invitación ahora? Devuelve { ok:true } o { ok:false, motivo }.
 * motivo: 'no-existe' | 'revocada' | 'vencida' | 'agotada'
 */
export function validarInvitacion(inv, now = Date.now()) {
  if (!inv) return { ok: false, motivo: 'no-existe' };
  if (inv.revocada) return { ok: false, motivo: 'revocada' };
  if (inv.vence && Date.parse(inv.vence) <= now) return { ok: false, motivo: 'vencida' };
  if ((inv.usos ?? 0) >= (inv.max_usos ?? 1)) return { ok: false, motivo: 'agotada' };
  return { ok: true };
}

// ---------- alta ----------
const limpiar = s => String(s ?? '').normalize('NFC').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f<>"`]/g, '').replace(/\s+/g, ' ').trim();
export const limpiarNombre = s => limpiar(s).slice(0, LIMITE_NOMBRE);
/** Valida los datos del formulario de alta. Devuelve { datos } o { error }. */
export function validarAlta(b = {}) {
  const nombre = limpiarNombre(b.nombre);
  if (nombre.length < 2) return { error: 'Falta tu nombre' };
  if (b.normas !== NORMAS_VERSION) return { error: 'Tenés que aceptar las normas de uso' };
  const avatar = AVATARES.includes(String(b.avatar).toUpperCase()) ? String(b.avatar).toUpperCase() : AVATARES[0];
  const tz = zonaValida(b.tz) ? b.tz : TZ_DEFAULT;
  return { datos: { nombre, avatar, tz } };
}

// ---------- logros / stickers ----------
/** Catálogo de logros. Los stickers son ranuras: la ilustración la pone Katherine (recorte de su conejito). */
export const LOGROS = [
  { id: 'primer-dibujo', tipo: 'logro' },
  { id: 'racha-7', tipo: 'logro' },
  { id: 'racha-30', tipo: 'logro' },
  { id: 'cuatro-pinceles', tipo: 'logro' },
];
/**
 * Qué logros corresponden. eventos: [{ id, fecha, nombre }] (solo se ganan subiendo ese día, en tu zona).
 * entrada: { fechas: [fechas locales], pinceles: [ids usados], eventos }
 */
export function calcularLogros({ fechas = [], pinceles = [], eventos = [] } = {}) {
  const r = calcularRacha(fechas);
  const usados = new Set(pinceles);
  const set = new Set(fechas);
  const out = [];
  if (r.dias >= 1) out.push('primer-dibujo');
  if (r.mejor >= 7) out.push('racha-7');
  if (r.mejor >= 30) out.push('racha-30');
  if (PINCELES_NUEVOS.every(p => usados.has(p))) out.push('cuatro-pinceles');
  for (const e of eventos) if (e?.id && okFecha(e.fecha) && set.has(e.fecha)) out.push(`evento:${e.id}`);
  return out;
}
/** Logros nuevos respecto de los que ya tenía guardados. */
export const logrosNuevos = (calculados, guardados = []) => calculados.filter(x => !guardados.includes(x));
export const limpiarPinceles = arr => [...new Set((Array.isArray(arr) ? arr : []).map(String).filter(p => /^[a-z]{2,20}$/.test(p)))].slice(0, 30);

// ---------- leaderboard ----------
/**
 * Arma el ranking. usuarios: [{id,nombre,avatar,tz,suspendido}], subidas: [{usuario,fecha,url,creado,oculta}]
 * Orden: racha actual, luego mejor racha, luego días totales, luego nombre.
 */
export function armarRanking(usuarios = [], subidas = [], now = Date.now()) {
  const por = new Map();
  for (const s of subidas) { if (!por.has(s.usuario)) por.set(s.usuario, []); por.get(s.usuario).push(s); }
  return usuarios.filter(u => !u.suspendido && por.has(u.id)).map(u => {
    const sus = por.get(u.id);
    const r = calcularRacha(sus.map(s => s.fecha), fechaLocal(now, u.tz));
    const visibles = sus.filter(s => !s.oculta).sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    return { id: u.id, nombre: u.nombre, avatar: u.avatar, ...(u.rol === 'duena' ? { duena: true } : {}), actual: r.actual, mejor: r.mejor, dias: r.dias, ultima: visibles[0] ? { url: visibles[0].url, fecha: visibles[0].fecha } : null };
  }).sort((a, b) => b.actual - a.actual || b.mejor - a.mejor || b.dias - a.dias || a.nombre.localeCompare(b.nombre));
}

// ---------- imágenes ----------
/** La imagen tiene que venir del Blob del Diario (álbum del día o mural de la Instalación) o de un host permitido en desarrollo. */
export function urlImagenValida(u, hostsExtra = []) {
  let x; try { x = new URL(String(u)); } catch { return false; }
  if (!/^\/(trabajos|instalacion)\/\d{4}-\d{2}-\d{2}\/[\w-]{1,40}\.(jpe?g|png|webp)$/i.test(x.pathname) && !hostsExtra.includes(x.host)) return false;
  if (hostsExtra.includes(x.host)) return x.protocol === 'http:' || x.protocol === 'https:';
  return x.protocol === 'https:' && /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/.test(x.host);
}

// ---------- tokens ----------
export function tokenNuevo(bytes = 32) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function hashToken(tok) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(tok)));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}
/** Comparación de tiempo constante para el token de admin. */
export function igualSeguro(a, b) {
  a = String(a ?? ''); b = String(b ?? '');
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ---------- migración del álbum existente a la cuenta de Katherine ----------
/**
 * Convierte el álbum actual (GET /api/trabajos: { "AAAA-MM-DD": [{id,url,creado,fecha,...}] }) en subidas de su cuenta.
 * La fecha que cuenta para la racha es el día local (su zona) en que se subió; si falta `creado`, el día de la página.
 * Solo imágenes del Blob del Diario; sin repetidas; todas públicas (oculta = 0).
 */
export function importarAlbum(album = {}, { tz = TZ_DEFAULT, hostsExtra = [], hasta = Infinity } = {}) {
  const out = [], vistas = new Set();
  for (const [dia, lista] of Object.entries(album || {})) {
    if (!okFecha(dia) || !Array.isArray(lista)) continue;
    for (const it of lista) {
      const url = String(it?.url || '');
      if (!urlImagenValida(url, hostsExtra) || vistas.has(url)) continue;
      const t = Date.parse(it.creado);
      if (Number.isFinite(t) && t > hasta) continue;
      vistas.add(url);
      out.push({ dia: okFecha(it.fecha) ? it.fecha : dia, url, fecha: Number.isFinite(t) ? fechaLocal(t, tz) : dia, creado: Number.isFinite(t) ? new Date(t).toISOString() : `${dia}T12:00:00.000Z`, oculta: 0 });
    }
  }
  return out.sort((a, b) => a.creado.localeCompare(b.creado));
}
/** El mural de la Instalación ({ items: [...] }) en el mismo formato que el álbum, para importarlo igual. */
export function muralComoAlbum(m = {}) {
  const out = {};
  for (const it of Array.isArray(m?.items) ? m.items : []) if (okFecha(it?.fecha)) (out[it.fecha] ??= []).push(it);
  return out;
}
