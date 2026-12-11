// Cliente de la comunidad: habla con el Worker; si todavía no hay Worker, usa un modo demostración local.
import { WORKER_URL, WORKER_LOCAL } from './config.js';
import {
  NORMAS_VERSION, LOGROS, fechaLocal, calcularRacha, nuevoCodigo, normalizarCodigo, validarInvitacion, validarAlta,
  calcularLogros, logrosNuevos, limpiarPinceles, armarRanking, tokenNuevo, limpiarNombre, TZ_DEFAULT, importarAlbum, muralComoAlbum,
} from '../../worker/src/logica.js';

const SES = 'comunidad-sesion', ADM = 'comunidad-admin';
const local = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
export const BASE = WORKER_URL || (local ? WORKER_LOCAL : '');
export const esDemo = () => !BASE;

export const sesion = {
  get() { try { return JSON.parse(localStorage.getItem(SES) || 'null'); } catch { return null; } },
  set(s) { localStorage.setItem(SES, JSON.stringify(s)); },
  borrar() { localStorage.removeItem(SES); },
};
export const admin = {
  get() { try { return sessionStorage.getItem(ADM) || ''; } catch { return ''; } },
  set(t) { sessionStorage.setItem(ADM, t); },
  borrar() { sessionStorage.removeItem(ADM); },
};
export const tzNavegador = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || TZ_DEFAULT; } catch { return TZ_DEFAULT; } };

export class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function pedir(metodo, ruta, { body, token } = {}) {
  if (esDemo()) return demo(metodo, ruta, body, token);
  const r = await fetch(BASE + ruta, {
    method: metodo,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(r.status, data.error || 'Error');
  return data;
}
const yo = () => sesion.get()?.token;
export const api = {
  invitacion: c => pedir('GET', `/invitaciones/${encodeURIComponent(normalizarCodigo(c))}`),
  alta: datos => pedir('POST', '/alta', { body: { ...datos, normas: NORMAS_VERSION, tz: tzNavegador() } }),
  entrar: t => pedir('POST', '/entrar', { body: { t } }),
  salir: () => pedir('POST', '/salir', { token: yo() }),
  yo: () => pedir('GET', '/yo', { token: yo() }),
  editar: d => pedir('PATCH', '/yo', { body: d, token: yo() }),
  link: () => pedir('POST', '/yo/link', { token: yo() }),
  subir: d => pedir('POST', '/subidas', { body: d, token: yo() }),
  ranking: () => pedir('GET', '/ranking'),
  perfil: id => pedir('GET', `/u/${encodeURIComponent(id)}`),
  admin: {
    resumen: () => pedir('GET', '/admin/resumen', { token: admin.get() }),
    invitar: d => pedir('POST', '/admin/invitaciones', { body: d, token: admin.get() }),
    revocar: (c, revocada = true) => pedir('POST', `/admin/invitaciones/${c}/revocar`, { body: { revocada }, token: admin.get() }),
    ocultar: (id, oculta = true) => pedir('POST', `/admin/subidas/${id}/ocultar`, { body: { oculta }, token: admin.get() }),
    suspender: (id, suspendido = true) => pedir('POST', `/admin/usuarios/${id}/suspender`, { body: { suspendido }, token: admin.get() }),
    evento: d => pedir('POST', '/admin/eventos', { body: d, token: admin.get() }),
    borrarEvento: id => pedir('DELETE', `/admin/eventos/${id}`, { token: admin.get() }),
    duena: () => pedir('POST', '/admin/duena', { body: {}, token: admin.get() }),
    importar: () => pedir('POST', '/admin/importar', { body: {}, token: admin.get() }),
  },
};

// ---------------- Modo demostración (mismas reglas que el Worker, datos en localStorage) ----------------
// Por ahora la única usuaria es Katherine: el demo arranca solo con su cuenta «Kathonejo» y sus dibujos del álbum y del mural.
// Sin personas inventadas y sin invitaciones (el sistema de invitación está listo pero sin usar).
const DEMO = 'comunidad-demo-v2';
function db() {
  let d; try { d = JSON.parse(localStorage.getItem(DEMO) || 'null'); } catch {}
  if (!d) d = { usuarios: [{ id: 'kathonejo', nombre: 'Kathonejo', avatar: '#FFFFFF', tz: TZ_DEFAULT, creado: new Date().toISOString(), suspendido: 0, rol: 'duena' }], sesiones: {}, links: {}, invitaciones: [], subidas: [], logros: [], eventos: [], importado: false };
  return d;
}
async function importarDemo(d) {
  const u = d.usuarios.find(x => x.rol === 'duena');
  const leer = url => fetch(url).then(x => x.ok ? x.json() : {}).catch(() => ({}));
  const [album, mural] = await Promise.all([leer('/api/trabajos'), leer('/api/instalacion?all=1')]);
  const items = [...importarAlbum(album, { tz: u.tz }), ...importarAlbum(muralComoAlbum(mural), { tz: u.tz })];
  const ya = new Set(d.subidas.map(x => x.url)); let n = 0;
  for (const it of items) if (!ya.has(it.url)) { d.subidas.push({ id: tokenNuevo(9), usuario: u.id, pinceles: [], ...it }); n++; }
  d.importado = true;
  return { encontrados: items.length, importados: n };
}
const guardar = d => localStorage.setItem(DEMO, JSON.stringify(d));
function demo(m, ruta, b = {}, token) {
  const d = db(), now = new Date().toISOString();
  const quien = () => { const u = d.usuarios.find(x => x.id === d.sesiones[token]); if (!u) throw new ApiError(401, 'Tenés que entrar'); if (u.suspendido) throw new ApiError(403, 'Cuenta suspendida'); return u; };
  const deAdmin = () => { if (!token) throw new ApiError(401, 'Clave de admin incorrecta'); }; // en demo cualquier clave sirve
  const logrosDe = u => {
    const subs = d.subidas.filter(s => s.usuario === u.id);
    const calc = calcularLogros({ fechas: subs.map(s => s.fecha), pinceles: subs.flatMap(s => s.pinceles), eventos: d.eventos });
    const ya = d.logros.filter(l => l.usuario === u.id);
    const nuevos = logrosNuevos(calc, ya.map(l => l.logro));
    nuevos.forEach(logro => d.logros.push({ usuario: u.id, logro, ganado: now }));
    return { nuevos, ganados: d.logros.filter(l => l.usuario === u.id) };
  };
  const perfil = (u, propio) => {
    const subs = d.subidas.filter(s => s.usuario === u.id).sort((a, b) => b.creado.localeCompare(a.creado));
    const { ganados } = logrosDe(u); guardar(d);
    return { usuario: { id: u.id, nombre: u.nombre, avatar: u.avatar, tz: u.tz }, racha: calcularRacha(subs.map(s => s.fecha), fechaLocal(Date.now(), u.tz)), logros: ganados, catalogo: LOGROS, eventos: d.eventos, subidas: subs.filter(s => propio || !s.oculta) };
  };
  let r;
  return Promise.resolve().then(async () => {
    if (!d.importado) { await importarDemo(d); guardar(d); }
    if ((r = ruta.match(/^\/invitaciones\/(.+)$/))) return { ...validarInvitacion(d.invitaciones.find(i => i.codigo === normalizarCodigo(decodeURIComponent(r[1])))), normas: NORMAS_VERSION };
    if (ruta === '/alta') {
      const { datos, error } = validarAlta(b); if (error) throw new ApiError(400, error);
      const inv = d.invitaciones.find(i => i.codigo === normalizarCodigo(b.codigo)); const v = validarInvitacion(inv);
      if (!v.ok) throw new ApiError(403, `Invitación ${v.motivo}`);
      inv.usos++; const u = { id: tokenNuevo(9), ...datos, creado: now, suspendido: 0 }; d.usuarios.push(u);
      const tok = tokenNuevo(); d.sesiones[tok] = u.id; guardar(d); return { token: tok, usuario: u };
    }
    if (ruta === '/entrar') { const uid = d.links[b.t]; if (!uid) throw new ApiError(403, 'El link para entrar no sirve o ya venció'); delete d.links[b.t]; const tok = tokenNuevo(); d.sesiones[tok] = uid; guardar(d); return { token: tok, usuario: d.usuarios.find(u => u.id === uid) }; }
    if (ruta === '/salir') { delete d.sesiones[token]; guardar(d); return { ok: true }; }
    if (ruta === '/yo' && m === 'GET') return perfil(quien(), true);
    if (ruta === '/yo' && m === 'PATCH') { const u = quien(); if (b.nombre) u.nombre = limpiarNombre(b.nombre); if (b.avatar) u.avatar = b.avatar; guardar(d); return { ok: true }; }
    if (ruta === '/yo/link') { const u = quien(); const t = tokenNuevo(); d.links[t] = u.id; guardar(d); return { t, vence: new Date(Date.now() + 7 * 864e5).toISOString() }; }
    if (ruta === '/subidas') {
      const u = quien(); const s = { id: tokenNuevo(9), usuario: u.id, fecha: fechaLocal(Date.now(), u.tz), dia: b.dia || null, url: String(b.url), pinceles: limpiarPinceles(b.pinceles), creado: now, oculta: 0 };
      d.subidas.push(s); const { nuevos } = logrosDe(u); guardar(d);
      return { subida: s, racha: calcularRacha(d.subidas.filter(x => x.usuario === u.id).map(x => x.fecha), s.fecha), nuevos };
    }
    if (ruta === '/ranking') return { ranking: armarRanking(d.usuarios, d.subidas) };
    if ((r = ruta.match(/^\/u\/(.+)$/))) { const u = d.usuarios.find(x => x.id === decodeURIComponent(r[1]) && !x.suspendido); if (!u) throw new ApiError(404, 'No existe'); return perfil(u, false); }
    if (ruta.startsWith('/admin/')) {
      deAdmin();
      if (ruta === '/admin/resumen') return { invitaciones: d.invitaciones.map(i => ({ ...i, ...validarInvitacion(i) })), usuarios: d.usuarios.map(u => ({ ...u, subidas: d.subidas.filter(s => s.usuario === u.id).length })), subidas: d.subidas.map(s => ({ ...s, autor: d.usuarios.find(u => u.id === s.usuario)?.nombre })).reverse(), eventos: d.eventos };
      if (ruta === '/admin/invitaciones') { const inv = { codigo: nuevoCodigo(), nota: limpiarNombre(b.nota), max_usos: Math.max(1, +b.max_usos || 1), usos: 0, vence: +b.dias ? new Date(Date.now() + b.dias * 864e5).toISOString() : null, revocada: 0, creado: now }; d.invitaciones.unshift(inv); guardar(d); return inv; }
      if ((r = ruta.match(/^\/admin\/invitaciones\/(.+)\/revocar$/))) { const i = d.invitaciones.find(x => x.codigo === r[1]); if (i) i.revocada = b.revocada === false ? 0 : 1; guardar(d); return { ok: true }; }
      if ((r = ruta.match(/^\/admin\/subidas\/(.+)\/ocultar$/))) { const s = d.subidas.find(x => x.id === r[1]); if (s) s.oculta = b.oculta === false ? 0 : 1; guardar(d); return { ok: true }; }
      if ((r = ruta.match(/^\/admin\/usuarios\/(.+)\/suspender$/))) { const u = d.usuarios.find(x => x.id === r[1]); if (u) u.suspendido = b.suspendido === false ? 0 : 1; guardar(d); return { ok: true }; }
      if (ruta === '/admin/eventos' && m === 'POST') { const e = { id: `${limpiarNombre(b.nombre).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${b.fecha}`, nombre: limpiarNombre(b.nombre), fecha: b.fecha }; d.eventos.push(e); guardar(d); return e; }
      if (ruta === '/admin/duena') { let u = d.usuarios.find(x => x.rol === 'duena'); if (!u) { u = { id: tokenNuevo(9), nombre: 'Kathonejo', avatar: '#FFFFFF', tz: TZ_DEFAULT, creado: now, suspendido: 0, rol: 'duena' }; d.usuarios.push(u); } const t = tokenNuevo(); d.links[t] = u.id; guardar(d); return { usuario: u, t }; }
      if (ruta === '/admin/importar') {
        const u = d.usuarios.find(x => x.rol === 'duena'); if (!u) throw new ApiError(409, 'Primero creá tu cuenta');
        const r2 = await importarDemo(d); logrosDe(u); guardar(d);
        return { ...r2, ya_estaban: r2.encontrados - r2.importados, racha: calcularRacha(d.subidas.filter(x => x.usuario === u.id).map(x => x.fecha), fechaLocal(Date.now(), u.tz)) };
      }
      if ((r = ruta.match(/^\/admin\/eventos\/(.+)$/))) { d.eventos = d.eventos.filter(e => e.id !== r[1]); guardar(d); return { ok: true }; }
    }
    throw new ApiError(404, 'No existe');
  });
}
