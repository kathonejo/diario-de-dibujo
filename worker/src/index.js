// Worker de la comunidad del Diario de dibujo (Cloudflare Workers + D1, plan gratis).
import {
  NORMAS_VERSION, LOGROS, fechaLocal, zonaValida, calcularRacha, nuevoCodigo, normalizarCodigo, formatoCodigo,
  validarInvitacion, validarAlta, limpiarNombre, calcularLogros, logrosNuevos, limpiarPinceles, armarRanking,
  urlImagenValida, tokenNuevo, hashToken, igualSeguro, AVATARES, importarAlbum, muralComoAlbum, TZ_DEFAULT,
} from './logica.js';

const MAX_SUBIDAS_DIA = 10;
const LINK_DIAS = 7;
const ahora = () => new Date().toISOString();
const idNuevo = () => tokenNuevo(9);

class Err extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function cors(req, env) {
  const o = req.headers.get('origin') || '';
  const lista = String(env.ORIGENES || '').split(',').map(s => s.trim()).filter(Boolean);
  let ok = lista.includes(o);
  if (!ok && env.ORIGEN_PREVIEW) { try { ok = new RegExp(env.ORIGEN_PREVIEW).test(o); } catch {} }
  return ok ? { 'access-control-allow-origin': o, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'access-control-max-age': '86400', vary: 'origin' } : { vary: 'origin' };
}
const json = (data, status = 200, h = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
async function cuerpo(req) { try { return await req.json(); } catch { return {}; } }

async function usuarioDe(req, env) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) throw new Err(401, 'Tenés que entrar');
  const u = await env.DB.prepare('SELECT u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.hash = ?').bind(await hashToken(tok)).first();
  if (!u) throw new Err(401, 'Tenés que entrar');
  if (u.suspendido) throw new Err(403, 'Cuenta suspendida');
  return u;
}
function esAdmin(req, env) {
  if (!env.ADMIN_TOKEN) throw new Err(503, 'Falta configurar el acceso de admin');
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!igualSeguro(tok, env.ADMIN_TOKEN)) throw new Err(401, 'Clave de admin incorrecta');
}
const eventos = async env => (await env.DB.prepare('SELECT id, nombre, fecha FROM eventos ORDER BY fecha').all()).results;
const subidasDe = async (env, uid) => (await env.DB.prepare('SELECT id, fecha, dia, url, pinceles, creado, oculta FROM subidas WHERE usuario = ? ORDER BY creado DESC').bind(uid).all()).results;

/** Recalcula y guarda los logros (los ganados no se pierden aunque se corte la racha). */
async function actualizarLogros(env, u, subs) {
  const evs = await eventos(env);
  const pinceles = subs.flatMap(s => { try { return JSON.parse(s.pinceles); } catch { return []; } });
  const calc = calcularLogros({ fechas: subs.map(s => s.fecha), pinceles, eventos: evs });
  const guardados = (await env.DB.prepare('SELECT logro, ganado FROM logros WHERE usuario = ?').bind(u.id).all()).results;
  const nuevos = logrosNuevos(calc, guardados.map(g => g.logro));
  const t = ahora();
  if (nuevos.length) await env.DB.batch(nuevos.map(l => env.DB.prepare('INSERT OR IGNORE INTO logros (usuario, logro, ganado) VALUES (?, ?, ?)').bind(u.id, l, t)));
  return { nuevos, ganados: [...guardados, ...nuevos.map(logro => ({ logro, ganado: t }))], eventos: evs };
}
const publico = u => ({ id: u.id, nombre: u.nombre, avatar: u.avatar, ...(u.rol === 'duena' ? { duena: true } : {}) });
const subPublica = s => ({ id: s.id, fecha: s.fecha, dia: s.dia, url: s.url, creado: s.creado, ...(s.oculta ? { oculta: true } : {}) });

async function perfil(env, u, { propio }) {
  const subs = await subidasDe(env, u.id);
  const { ganados, eventos: evs } = await actualizarLogros(env, u, subs);
  const racha = calcularRacha(subs.map(s => s.fecha), fechaLocal(Date.now(), u.tz));
  return {
    usuario: propio ? { ...publico(u), tz: u.tz, creado: u.creado } : publico(u),
    racha, logros: ganados, catalogo: LOGROS, eventos: evs,
    subidas: subs.filter(s => propio || !s.oculta).map(subPublica),
  };
}

async function manejar(req, env) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, '') || '/';
  const m = req.method;
  const DB = env.DB;

  if (p === '/salud') return json({ ok: true, normas: NORMAS_VERSION });

  // ---- invitaciones y alta ----
  let r = p.match(/^\/invitaciones\/([\w-]+)$/);
  if (r && m === 'GET') {
    const c = normalizarCodigo(r[1]);
    if (!formatoCodigo(c)) return json({ ok: false, motivo: 'no-existe' });
    const inv = await DB.prepare('SELECT * FROM invitaciones WHERE codigo = ?').bind(c).first();
    return json({ ...validarInvitacion(inv), normas: NORMAS_VERSION });
  }
  if (p === '/alta' && m === 'POST') {
    const b = await cuerpo(req);
    const c = normalizarCodigo(b.codigo);
    const { datos, error } = validarAlta(b);
    if (error) throw new Err(400, error);
    const inv = formatoCodigo(c) ? await DB.prepare('SELECT * FROM invitaciones WHERE codigo = ?').bind(c).first() : null;
    const v = validarInvitacion(inv);
    if (!v.ok) throw new Err(403, `Invitación ${v.motivo}`);
    // Se consume la invitación de forma atómica (si dos personas usan la última plaza a la vez, entra una sola).
    const t = ahora();
    const upd = await DB.prepare('UPDATE invitaciones SET usos = usos + 1 WHERE codigo = ? AND revocada = 0 AND usos < max_usos AND (vence IS NULL OR vence > ?)').bind(c, t).run();
    if (!upd.meta?.changes) throw new Err(403, 'Invitación agotada');
    const uid = idNuevo(), tok = tokenNuevo();
    await DB.batch([
      DB.prepare('INSERT INTO usuarios (id, nombre, avatar, tz, invitacion, normas, creado) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(uid, datos.nombre, datos.avatar, datos.tz, c, NORMAS_VERSION, t),
      DB.prepare('INSERT INTO sesiones (hash, usuario, creado) VALUES (?, ?, ?)').bind(await hashToken(tok), uid, t),
    ]);
    return json({ token: tok, usuario: { id: uid, nombre: datos.nombre, avatar: datos.avatar, tz: datos.tz } }, 201);
  }
  if (p === '/entrar' && m === 'POST') {
    const b = await cuerpo(req);
    const h = await hashToken(String(b.t || ''));
    const l = await DB.prepare('SELECT * FROM links_entrada WHERE hash = ?').bind(h).first();
    if (!l || l.usado || Date.parse(l.vence) <= Date.now()) throw new Err(403, 'El link para entrar no sirve o ya venció');
    const u = await DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(l.usuario).first();
    if (!u) throw new Err(403, 'El link para entrar no sirve o ya venció');
    if (u.suspendido) throw new Err(403, 'Cuenta suspendida');
    const upd = await DB.prepare('UPDATE links_entrada SET usado = 1 WHERE hash = ? AND usado = 0').bind(h).run();
    if (!upd.meta?.changes) throw new Err(403, 'El link para entrar no sirve o ya venció');
    const tok = tokenNuevo();
    await DB.prepare('INSERT INTO sesiones (hash, usuario, creado) VALUES (?, ?, ?)').bind(await hashToken(tok), u.id, ahora()).run();
    return json({ token: tok, usuario: { ...publico(u), tz: u.tz } });
  }

  // ---- públicos ----
  if (p === '/ranking' && m === 'GET') {
    const us = (await DB.prepare('SELECT id, nombre, avatar, tz, suspendido, rol FROM usuarios').all()).results;
    const ss = (await DB.prepare('SELECT usuario, fecha, url, creado, oculta FROM subidas').all()).results;
    return json({ ranking: armarRanking(us, ss).slice(0, 100) }, 200, { 'cache-control': 'public, max-age=30' });
  }
  r = p.match(/^\/u\/([\w-]+)$/);
  if (r && m === 'GET') {
    const u = await DB.prepare('SELECT * FROM usuarios WHERE id = ?').bind(r[1]).first();
    if (!u || u.suspendido) throw new Err(404, 'No existe');
    return json(await perfil(env, u, { propio: false }));
  }

  // ---- con sesión ----
  if (p === '/yo' && m === 'GET') return json(await perfil(env, await usuarioDe(req, env), { propio: true }));
  if (p === '/yo' && m === 'PATCH') {
    const u = await usuarioDe(req, env), b = await cuerpo(req);
    const nombre = b.nombre != null ? limpiarNombre(b.nombre) : u.nombre;
    if (nombre.length < 2) throw new Err(400, 'Falta tu nombre');
    const avatar = AVATARES.includes(String(b.avatar).toUpperCase()) ? String(b.avatar).toUpperCase() : u.avatar;
    const tz = zonaValida(b.tz) ? b.tz : u.tz;
    await DB.prepare('UPDATE usuarios SET nombre = ?, avatar = ?, tz = ? WHERE id = ?').bind(nombre, avatar, tz, u.id).run();
    return json({ ok: true });
  }
  if (p === '/yo/link' && m === 'POST') {
    const u = await usuarioDe(req, env);
    const t = tokenNuevo(), vence = new Date(Date.now() + LINK_DIAS * 864e5).toISOString();
    await DB.batch([
      DB.prepare('DELETE FROM links_entrada WHERE usuario = ?').bind(u.id), // solo vale el último
      DB.prepare('INSERT INTO links_entrada (hash, usuario, vence) VALUES (?, ?, ?)').bind(await hashToken(t), u.id, vence),
    ]);
    return json({ t, vence });
  }
  if (p === '/salir' && m === 'POST') {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (tok) await DB.prepare('DELETE FROM sesiones WHERE hash = ?').bind(await hashToken(tok)).run();
    return json({ ok: true });
  }
  if (p === '/subidas' && m === 'POST') {
    const u = await usuarioDe(req, env), b = await cuerpo(req);
    const hostsDev = String(env.HOSTS_DEV || '').split(',').map(s => s.trim()).filter(Boolean);
    if (!urlImagenValida(b.url, hostsDev)) throw new Err(400, 'Imagen no válida');
    const host = new URL(b.url).host;
    if (!hostsDev.includes(host)) { // la imagen tiene que existir de verdad en el Blob del Diario
      const h = await fetch(b.url, { method: 'HEAD' }).catch(() => null);
      if (!h?.ok || !/^image\/(jpeg|png|webp)/.test(h.headers.get('content-type') || '')) throw new Err(400, 'Imagen no válida');
    }
    const ya = await DB.prepare('SELECT id FROM subidas WHERE url = ?').bind(String(b.url)).first();
    if (ya) throw new Err(409, 'Ese dibujo ya está registrado');
    const fecha = fechaLocal(Date.now(), u.tz);
    const n = await DB.prepare('SELECT COUNT(*) AS n FROM subidas WHERE usuario = ? AND fecha = ?').bind(u.id, fecha).first();
    if ((n?.n ?? 0) >= MAX_SUBIDAS_DIA) throw new Err(429, 'Hoy ya subiste muchos dibujos. Volvé mañana.');
    const dia = /^\d{4}-\d{2}-\d{2}$/.test(b.dia || '') ? b.dia : null;
    const s = { id: idNuevo(), fecha, dia, url: String(b.url), pinceles: JSON.stringify(limpiarPinceles(b.pinceles)), creado: ahora() };
    await DB.prepare('INSERT INTO subidas (id, usuario, fecha, dia, url, pinceles, creado) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(s.id, u.id, s.fecha, s.dia, s.url, s.pinceles, s.creado).run();
    const subs = await subidasDe(env, u.id);
    const { nuevos } = await actualizarLogros(env, u, subs);
    return json({ subida: subPublica(s), racha: calcularRacha(subs.map(x => x.fecha), fecha), nuevos }, 201);
  }

  // ---- admin (Katherine) ----
  if (p.startsWith('/admin/')) {
    esAdmin(req, env);
    if (p === '/admin/resumen' && m === 'GET') {
      const [inv, us, ss, evs] = await Promise.all([
        DB.prepare('SELECT * FROM invitaciones ORDER BY creado DESC').all(),
        DB.prepare('SELECT u.id, u.nombre, u.avatar, u.creado, u.suspendido, u.invitacion, u.rol, (SELECT COUNT(*) FROM subidas s WHERE s.usuario = u.id) AS subidas FROM usuarios u ORDER BY u.creado DESC').all(),
        DB.prepare('SELECT s.id, s.fecha, s.dia, s.url, s.creado, s.oculta, u.nombre AS autor FROM subidas s JOIN usuarios u ON u.id = s.usuario ORDER BY s.creado DESC LIMIT 200').all(),
        eventos(env),
      ]);
      return json({ invitaciones: inv.results.map(i => ({ ...i, ...validarInvitacion(i) })), usuarios: us.results, subidas: ss.results, eventos: evs });
    }
    // Cuenta de Katherine (dueña): se crea una sola vez y devuelve un link de entrada de un solo uso para su navegador.
    if (p === '/admin/duena' && m === 'POST') {
      let u = await DB.prepare("SELECT * FROM usuarios WHERE rol = 'duena'").first();
      if (!u) {
        u = { id: idNuevo(), nombre: limpiarNombre(env.NOMBRE_DUENA || 'Kathonejo'), avatar: '#FFFFFF', tz: TZ_DEFAULT, creado: ahora() };
        await DB.prepare("INSERT INTO usuarios (id, nombre, avatar, tz, invitacion, normas, creado, rol) VALUES (?, ?, ?, ?, NULL, ?, ?, 'duena')").bind(u.id, u.nombre, u.avatar, u.tz, NORMAS_VERSION, u.creado).run();
      }
      const t = tokenNuevo(), vence = new Date(Date.now() + 864e5).toISOString();
      await DB.prepare('INSERT INTO links_entrada (hash, usuario, vence) VALUES (?, ?, ?)').bind(await hashToken(t), u.id, vence).run();
      return json({ usuario: publico({ ...u, rol: 'duena' }), t, vence });
    }
    // Migración: todo el álbum que ya existe pasa a la cuenta de Katherine, público. Se puede repetir sin duplicar.
    if (p === '/admin/importar' && m === 'POST') {
      const u = await DB.prepare("SELECT * FROM usuarios WHERE rol = 'duena'").first();
      if (!u) throw new Err(409, 'Primero creá tu cuenta');
      const b = await cuerpo(req);
      const hasta = b.hasta ? Date.parse(b.hasta) : Date.now();
      const leer = async url => { const r = await fetch(url, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Err(502, 'No se pudo leer el álbum'); return r.json(); };
      const [album, mural] = await Promise.all([leer(env.ALBUM_URL || `${env.SITIO}/api/trabajos`), leer(env.MURAL_URL || `${env.SITIO}/api/instalacion?all=1`)]);
      const hostsDev = String(env.HOSTS_DEV || '').split(',').map(s => s.trim()).filter(Boolean);
      const op = { tz: u.tz, hostsExtra: hostsDev, hasta: Number.isFinite(hasta) ? hasta : Date.now() };
      const items = [...importarAlbum(album, op), ...importarAlbum(muralComoAlbum(mural), op)];
      let nuevos = 0;
      for (let i = 0; i < items.length; i += 50) {
        const res = await DB.batch(items.slice(i, i + 50).map(s => DB.prepare('INSERT OR IGNORE INTO subidas (id, usuario, fecha, dia, url, pinceles, creado, oculta) VALUES (?, ?, ?, ?, ?, ?, ?, 0)').bind(idNuevo(), u.id, s.fecha, s.dia, s.url, '[]', s.creado)));
        nuevos += res.reduce((n, x) => n + (x.meta?.changes || 0), 0);
      }
      const subs = await subidasDe(env, u.id);
      await actualizarLogros(env, u, subs);
      return json({ encontrados: items.length, importados: nuevos, ya_estaban: items.length - nuevos, racha: calcularRacha(subs.map(x => x.fecha), fechaLocal(Date.now(), u.tz)) });
    }
    if (p === '/admin/invitaciones' && m === 'POST') {
      const b = await cuerpo(req);
      const max = Math.min(Math.max(parseInt(b.max_usos) || 1, 1), 100);
      const dias = Math.min(Math.max(parseInt(b.dias) || 0, 0), 365);
      const inv = { codigo: nuevoCodigo(), nota: limpiarNombre(b.nota).slice(0, 40), max_usos: max, vence: dias ? new Date(Date.now() + dias * 864e5).toISOString() : null, creado: ahora() };
      await DB.prepare('INSERT INTO invitaciones (codigo, nota, max_usos, vence, creado) VALUES (?, ?, ?, ?, ?)').bind(inv.codigo, inv.nota, inv.max_usos, inv.vence, inv.creado).run();
      return json({ ...inv, usos: 0, revocada: 0, ok: true }, 201);
    }
    r = p.match(/^\/admin\/invitaciones\/([\w-]+)\/revocar$/);
    if (r && m === 'POST') {
      const b = await cuerpo(req);
      await DB.prepare('UPDATE invitaciones SET revocada = ? WHERE codigo = ?').bind(b.revocada === false ? 0 : 1, normalizarCodigo(r[1])).run();
      return json({ ok: true });
    }
    r = p.match(/^\/admin\/subidas\/([\w-]+)\/ocultar$/);
    if (r && m === 'POST') {
      const b = await cuerpo(req);
      await DB.prepare('UPDATE subidas SET oculta = ? WHERE id = ?').bind(b.oculta === false ? 0 : 1, r[1]).run();
      return json({ ok: true });
    }
    r = p.match(/^\/admin\/usuarios\/([\w-]+)\/suspender$/);
    if (r && m === 'POST') {
      const b = await cuerpo(req), sus = b.suspendido === false ? 0 : 1;
      if (sus && await DB.prepare("SELECT 1 FROM usuarios WHERE id = ? AND rol = 'duena'").bind(r[1]).first()) throw new Err(400, 'Datos no válidos');
      const q = [DB.prepare('UPDATE usuarios SET suspendido = ? WHERE id = ?').bind(sus, r[1])];
      if (sus) q.push(DB.prepare('DELETE FROM sesiones WHERE usuario = ?').bind(r[1]), DB.prepare('DELETE FROM links_entrada WHERE usuario = ?').bind(r[1]));
      await DB.batch(q);
      return json({ ok: true });
    }
    if (p === '/admin/eventos' && m === 'POST') {
      const b = await cuerpo(req);
      const nombre = limpiarNombre(b.nombre);
      if (nombre.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(b.fecha || '')) throw new Err(400, 'Datos no válidos');
      const id = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) + '-' + b.fecha;
      await DB.prepare('INSERT OR REPLACE INTO eventos (id, nombre, fecha) VALUES (?, ?, ?)').bind(id, nombre, b.fecha).run();
      return json({ id, nombre, fecha: b.fecha }, 201);
    }
    r = p.match(/^\/admin\/eventos\/([\w-]+)$/);
    if (r && m === 'DELETE') { await DB.prepare('DELETE FROM eventos WHERE id = ?').bind(r[1]).run(); return json({ ok: true }); }
  }
  throw new Err(404, 'No existe');
}

export default {
  async fetch(req, env) {
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    try {
      const res = await manejar(req, env);
      for (const [k, v] of Object.entries(h)) res.headers.set(k, v);
      return res;
    } catch (e) {
      const status = e instanceof Err ? e.status : 500;
      if (status === 500) console.error(e);
      return json({ error: status === 500 ? 'Error del servidor' : e.message }, status, h);
    }
  },
};
