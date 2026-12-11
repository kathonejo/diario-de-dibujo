// Comunidad del Diario de dibujo: rutas /comunidad…, /normas y el registro de subidas para la racha.
import './comunidad.css';
import { api, sesion, admin, esDemo, ApiError, DEMO_CODIGO, tzNavegador } from './api.js';
import { tc, tcErr, dias } from './textos.js';
import { normas } from './normas.js';
import { compartir, copiar } from './compartir.js';
import { ARTE } from './stickers.js';
import { AVATARES, LOGROS, normalizarCodigo, formatoCodigo, fechaLocal } from '../../worker/src/logica.js';
import { fechaLarga } from '../i18n.js';
import { pie } from '../pie.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const oscuro = hex => { const n = parseInt(String(hex).slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (r * 299 + g * 587 + b * 114) / 1000 > 150; };
export const avatarHTML = (u, cls = '') => `<span class="c-av ${cls}" style="--c:${esc(u.avatar)};--t:${oscuro(u.avatar) ? '#1d3f8f' : '#fff'}" aria-hidden="true">${esc((u.nombre || '?').trim().charAt(0).toUpperCase())}</span>`;
// Fechas AAAA-MM-DD tal cual; instantes ISO, en la zona de quien mira (si no, a la noche de Argentina sale «mañana»).
const fechaCorta = iso => { const s = String(iso); try { return fechaLarga(s.length > 10 ? fechaLocal(s, tzNavegador()) : s.slice(0, 10)); } catch { return s.slice(0, 10); } };
const demoBanner = () => esDemo() ? `<p class="c-demo" role="note">${tc('demo')}</p>` : '';
const go = href => { history.pushState(null, '', href); dispatchEvent(new PopStateEvent('popstate')); };
const errTxt = e => tcErr(e?.message || tc('error'));

// ---------------- registro de subidas (racha) ----------------
const PIN = 'comunidad-pinceles';
function pincelesHoy() { try { const p = JSON.parse(localStorage.getItem(PIN) || '{}'); return p.fecha === fechaLocal(Date.now()) ? p.ids : []; } catch { return []; } }
let enganchado = false;
export function engancharComunidad() {
  if (enganchado || typeof document === 'undefined') return; enganchado = true;
  // Qué pinceles se usaron hoy (para el logro de los 4 pinceles nuevos).
  document.addEventListener('click', e => {
    const b = e.target.closest?.('[data-tool]'); if (!b) return;
    const ids = [...new Set([...pincelesHoy(), b.dataset.tool])];
    try { localStorage.setItem(PIN, JSON.stringify({ fecha: fechaLocal(Date.now()), ids })); } catch {}
  }, true);
  // Cuando alguien con cuenta sube su dibujo al álbum, cuenta para su racha.
  document.addEventListener('trabajo-subido', async e => {
    if (!sesion.get()) return;
    try {
      const r = await api.subir({ url: e.detail.url, dia: e.detail.fecha, pinceles: pincelesHoy() });
      aviso([tc('subida.ok', { racha: dias(r.racha.actual) }), ...r.nuevos.map(n => tc('subida.sticker', { nombre: nombreLogro(n, []) }))]);
      if (/^\/comunidad\/yo\/?$/.test(location.pathname)) dispatchEvent(new PopStateEvent('popstate'));
    } catch (err) { if (err instanceof ApiError) aviso([err.status === 403 ? tc('suspendida') : tcErr(err.message)]); }
  });
}
function aviso(lineas) {
  const d = document.createElement('div'); d.className = 'c-toast'; d.setAttribute('role', 'status');
  d.innerHTML = lineas.map(l => `<p>${esc(l)}</p>`).join('');
  document.body.append(d); setTimeout(() => d.classList.add('fuera'), 5200); setTimeout(() => d.remove(), 6000);
}

// ---------------- logros ----------------
function nombreLogro(id, eventos) {
  if (id.startsWith('evento:')) return eventos.find(e => `evento:${e.id}` === id)?.nombre || id.slice(7);
  return tc(`l.${id}`);
}
function albumHTML(p) {
  const ganados = new Map(p.logros.map(l => [l.logro, l.ganado]));
  const slots = [...LOGROS.map(l => ({ id: l.id, nombre: tc(`l.${l.id}`), desc: tc(`l.${l.id}.d`) })),
    ...p.eventos.map(e => ({ id: `evento:${e.id}`, nombre: e.nombre, desc: tc('l.evento.d', { fecha: fechaCorta(e.fecha) }), evento: true }))];
  return `<section class="c-album" aria-labelledby="c-album-h">
    <h2 id="c-album-h">${tc('album')}</h2><p class="c-sub">${tc('album.p')}</p>
    <ul class="c-stickers">${slots.map(s => {
      const g = ganados.get(s.id), arte = ARTE[s.id];
      return `<li class="c-sticker ${g ? 'on' : 'off'} ${s.evento ? 'evento' : ''}">
        <div class="c-sticker-arte">${arte ? `<img src="${esc(arte)}" alt="">` : `<span>${tc('sticker.pendiente')}</span>`}</div>
        <strong>${esc(s.nombre)}</strong><small>${esc(s.desc)}</small>
        <em>${g ? '✓ ' + tc('sticker.ganado', { fecha: fechaCorta(g) }) : '🔒 ' + tc('sticker.bloqueado')}</em></li>`;
    }).join('')}</ul></section>`;
}

// ---------------- dibujos + compartir ----------------
const dibujosHTML = (subs, propio) => subs.length
  ? `<ul class="c-dibujos">${subs.map((s, i) => `<li class="${s.oculta ? 'oculta' : ''}"><img loading="lazy" src="${esc(s.url)}" alt="${esc(fechaCorta(s.fecha))}"><span>${esc(fechaCorta(s.fecha))}</span>${s.oculta ? `<em>${tc('oculto')}</em>` : `<div class="c-share"><button type="button" class="btn sec" data-share="${i}">${tc('compartir')}</button></div>`}</li>`).join('')}</ul>`
  : `<p class="c-sub">${tc('sin.dibujos')}</p>`;
function engancharCompartir(el, subs, propio = true) {
  el.querySelectorAll('[data-share]').forEach(b => { b.onclick = () => compartir(subs[+b.dataset.share], b.parentElement, tc(propio ? 'compartir.texto' : 'compartir.texto.otro')); });
}

// ---------------- vistas ----------------
async function vistaRanking(app) {
  const s = sesion.get();
  app.innerHTML = `${demoBanner()}<section class="c-head"><p class="eyebrow">${tc('nav')}</p><h1>${tc('h')}</h1><p>${tc('p')}</p>
    <p class="c-sub">${s ? '' : tc('solo.invitacion')}</p>
    <div class="c-acc">${s ? `<a class="btn" href="/comunidad/yo">${tc('mi.perfil')}</a>` : ''}<a class="btn sec" href="/normas">${tc('normas.nav')}</a></div></section>
    <section class="c-ranking"><h2>${tc('ranking')}</h2><div id="c-rk"><p class="c-sub">${tc('cargando')}</p></div></section>${pie()}`;
  const box = app.querySelector('#c-rk');
  try {
    const { ranking } = await api.ranking();
    box.innerHTML = ranking.length ? `<ol class="c-rk">${ranking.map((r, i) => `<li${s?.usuario?.id === r.id ? ' class="yo"' : ''}>
      <span class="c-pos">${i + 1}</span>
      <a class="c-quien" href="/comunidad/u/${esc(r.id)}">${avatarHTML(r)}<span class="c-nom"><strong>${esc(r.nombre)}${r.duena ? ` <span class="c-duena" title="${tc('duena')}">✦</span>` : ''}</strong><small class="c-mm">${tc('col.mejor')}: ${dias(r.mejor)}</small></span></a>
      <span class="c-n"><b>${dias(r.actual)}</b><small>${tc('col.racha')}</small></span>
      <span class="c-n c-mejor"><b>${dias(r.mejor)}</b><small>${tc('col.mejor')}</small></span>
      ${r.ultima ? `<img class="c-thumb" loading="lazy" src="${esc(r.ultima.url)}" alt="${tc('col.ultimo')}">` : '<span class="c-thumb vacio"></span>'}
    </li>`).join('')}</ol>` : `<p class="c-sub">${tc('ranking.vacio')}</p>`;
  } catch (e) { box.innerHTML = `<p class="c-sub">${esc(errTxt(e))}</p>`; }
}

function rachaHTML(p) {
  const hoy = fechaLocal(Date.now(), p.usuario.tz);
  return `<div class="c-racha">
    <div class="c-big"><b>${p.racha.actual}</b><span>${tc('racha.actual')}</span></div>
    <div class="c-big"><b>${p.racha.mejor}</b><span>${tc('racha.mejor')}</span></div>
    <div class="c-big"><b>${p.racha.dias}</b><span>${tc('racha.total')}</span></div>
  </div><p class="c-hoy">${p.racha.ultimo === hoy ? tc('racha.hoy.si') : tc('racha.hoy.no')}</p>`;
}

async function vistaYo(app) {
  if (!sesion.get()) { app.innerHTML = `${demoBanner()}<section class="c-head"><h1>${tc('mi.perfil')}</h1><p>${tc('necesitas.entrar')}</p><div class="c-acc"><a class="btn sec" href="/comunidad">${tc('nav')}</a></div></section>${pie()}`; return; }
  app.innerHTML = `${demoBanner()}<p class="c-sub">${tc('cargando')}</p>`;
  let p;
  try { p = await api.yo(); } catch (e) {
    if (e.status === 401 || e.status === 403) sesion.borrar();
    app.innerHTML = `${demoBanner()}<section class="c-head"><h1>${tc('mi.perfil')}</h1><p>${esc(e.status === 403 ? tc('suspendida') : errTxt(e))}</p></section>${pie()}`; return;
  }
  app.innerHTML = `${demoBanner()}<section class="c-perfil">
    <div class="c-id">${avatarHTML(p.usuario, 'grande')}<div><p class="eyebrow">${tc('mi.perfil')}${p.usuario.duena ? ' · ' + tc('duena') : ''}</p><h1>${esc(p.usuario.nombre)}</h1></div></div>
    ${rachaHTML(p)}
    <p class="c-sub">${tc('racha.como')}</p>
    <div class="c-acc"><a class="btn" href="/">${tc('ir.hoy')}</a><a class="btn sec" href="/comunidad">${tc('ranking')}</a></div>
  </section>
  ${albumHTML(p)}
  <section><h2>${tc('mis.dibujos')}</h2><div id="c-dib">${dibujosHTML(p.subidas, true)}</div></section>
  <section class="c-dispositivo card"><h3>${tc('otro.dispositivo')}</h3><p>${tc('otro.dispositivo.p')}</p>
    <div class="c-acc"><button type="button" class="btn sec" id="c-link">${tc('link.generar')}</button><button type="button" class="btn sec" id="c-salir">${tc('salir')}</button></div><p class="c-linkout" aria-live="polite"></p></section>
  ${pie()}`;
  engancharCompartir(app, p.subidas);
  app.querySelector('#c-link').onclick = async ev => {
    const out = app.querySelector('.c-linkout');
    try {
      const { t } = await api.link();
      const url = `${location.origin}/comunidad/entrar#t=${encodeURIComponent(t)}`;
      out.innerHTML = `<code>${esc(url)}</code> <button type="button" class="btn sec" id="c-copy">${tc('link.copiar')}</button>`;
      out.querySelector('#c-copy').onclick = async e2 => { if (await copiar(url)) e2.target.textContent = tc('link.copiado'); };
    } catch (e) { out.textContent = errTxt(e); }
  };
  app.querySelector('#c-salir').onclick = async () => { try { await api.salir(); } catch {} sesion.borrar(); go('/comunidad'); };
}

async function vistaPerfil(app, id) {
  app.innerHTML = `<p class="c-sub">${tc('cargando')}</p>`;
  try {
    const p = await api.perfil(id);
    app.innerHTML = `${demoBanner()}<section class="c-perfil"><div class="c-id">${avatarHTML(p.usuario, 'grande')}<div><p class="eyebrow">${p.usuario.duena ? tc('duena') : tc('nav')}</p><h1>${esc(p.usuario.nombre)}</h1></div></div>${rachaHTML(p)}</section>
      ${albumHTML(p)}<section><h2>${tc('sus.dibujos')}</h2>${dibujosHTML(p.subidas, false)}</section>${pie()}`;
    engancharCompartir(app, p.subidas, false);
  } catch (e) { app.innerHTML = `<section class="c-head"><h1>${tc('nav')}</h1><p>${esc(errTxt(e))}</p></section>${pie()}`; }
}

function vistaUnirse(app, codigoUrl) {
  const yaTiene = !!sesion.get();
  const c0 = normalizarCodigo(codigoUrl || '');
  app.innerHTML = `${demoBanner()}<section class="c-unirse">
    <p class="eyebrow">${tc('nav')}</p><h1>${tc('unirse.h')}</h1><p>${tc('unirse.p')}</p>
    ${yaTiene ? `<p class="c-aviso">${tc('ya.tenes')} <a href="/comunidad/yo">${tc('mi.perfil')}</a></p>` : ''}
    ${esDemo() ? `<p class="c-sub">Demo: <code>${DEMO_CODIGO}</code></p>` : ''}
    <form class="c-form card" novalidate>
      <label>${tc('unirse.codigo')}<input name="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX" value="${esc(c0)}" required></label>
      <p class="c-inv" aria-live="polite"></p>
      <label>${tc('unirse.nombre')}<input name="nombre" maxlength="40" autocomplete="nickname" placeholder="${tc('unirse.nombre.ph')}" required></label>
      <fieldset class="c-colores"><legend>${tc('unirse.avatar')}</legend>${AVATARES.map((c, i) => `<label class="c-color" style="--c:${c}"><input type="radio" name="avatar" value="${c}"${i === 0 ? ' checked' : ''}><span class="sr">${c}</span></label>`).join('')}</fieldset>
      <div class="c-prev">${avatarHTML({ nombre: '?', avatar: AVATARES[0] })}<span></span></div>
      <label class="c-check"><input type="checkbox" name="normas" required> <span>${tc('unirse.normas', { link: `<a href="/normas" target="_blank">${tc('unirse.normas.link')}</a>` })}</span></label>
      <p class="c-estado" aria-live="polite"></p>
      <button class="btn" type="submit" disabled>${tc('unirse.boton')}</button>
    </form></section>${pie()}`;
  const f = app.querySelector('form'), btn = f.querySelector('button[type=submit]'), inv = f.querySelector('.c-inv'), est = f.querySelector('.c-estado');
  let invOk = false, timer;
  const listo = () => { btn.disabled = !(invOk && f.nombre.value.trim().length >= 2 && f.normas.checked); };
  const prev = () => { const a = f.querySelector('[name=avatar]:checked').value; f.querySelector('.c-prev').innerHTML = `${avatarHTML({ nombre: f.nombre.value || '?', avatar: a })}<span>${esc(f.nombre.value)}</span>`; };
  async function chequear() {
    const c = normalizarCodigo(f.codigo.value);
    if (!formatoCodigo(c)) { invOk = false; inv.textContent = f.codigo.value ? tc('inv.no-existe') : tc('unirse.sin.codigo'); inv.className = 'c-inv mal'; listo(); return; }
    try { const r = await api.invitacion(c); invOk = r.ok; inv.textContent = r.ok ? tc('inv.ok') : tc(`inv.${r.motivo}`); inv.className = `c-inv ${r.ok ? 'bien' : 'mal'}`; }
    catch (e) { invOk = false; inv.textContent = errTxt(e); inv.className = 'c-inv mal'; }
    listo();
  }
  f.codigo.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(chequear, 350); });
  f.addEventListener('input', () => { prev(); listo(); });
  f.addEventListener('change', () => { prev(); listo(); });
  if (c0) chequear(); else inv.textContent = tc('unirse.sin.codigo');
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (btn.disabled) return;
    btn.disabled = true; est.textContent = tc('unirse.creando');
    try {
      const r = await api.alta({ codigo: f.codigo.value, nombre: f.nombre.value, avatar: f.querySelector('[name=avatar]:checked').value });
      sesion.set({ token: r.token, usuario: r.usuario });
      try { const a = JSON.parse(localStorage.getItem('diario-autoria') || '{}'); localStorage.setItem('diario-autoria', JSON.stringify({ ...a, autor: r.usuario.nombre })); } catch {}
      go('/comunidad/yo');
    } catch (err) { est.textContent = errTxt(err); btn.disabled = false; }
  });
}

async function vistaEntrar(app) {
  const t = new URLSearchParams(location.hash.slice(1)).get('t');
  history.replaceState(null, '', '/comunidad/entrar'); // el token no queda en la barra ni en el historial
  app.innerHTML = `<section class="c-head"><h1>${tc('entrar.h')}</h1></section>`;
  try {
    if (!t) throw new Error('x');
    const r = await api.entrar(t);
    sesion.set({ token: r.token, usuario: r.usuario });
    go('/comunidad/yo');
  } catch (e) { app.innerHTML = `${demoBanner()}<section class="c-head"><h1>${tc('otro.dispositivo')}</h1><p>${esc(e.status === 403 && /suspendida/i.test(e.message) ? tc('suspendida') : tc('entrar.mal'))}</p></section>${pie()}`; }
}

async function vistaAdmin(app) {
  if (!admin.get()) {
    app.innerHTML = `${demoBanner()}<section class="c-unirse"><p class="eyebrow">${tc('nav')}</p><h1>${tc('admin.h')}</h1><p>${tc('admin.p')}</p>
      <form class="c-form card"><label>${tc('admin.clave')}<input name="clave" type="password" autocomplete="current-password" required></label><p class="c-estado" aria-live="polite"></p><button class="btn">${tc('admin.entrar')}</button></form></section>${pie()}`;
    const f = app.querySelector('form');
    f.onsubmit = async e => {
      e.preventDefault(); admin.set(f.clave.value.trim());
      try { await api.admin.resumen(); vistaAdmin(app); } catch (err) { admin.borrar(); f.querySelector('.c-estado').textContent = err.status === 401 ? tc('admin.mal') : errTxt(err); }
    };
    return;
  }
  let d;
  try { d = await api.admin.resumen(); } catch (e) { if (e.status === 401) { admin.borrar(); return vistaAdmin(app); } app.innerHTML = `<p>${esc(errTxt(e))}</p>`; return; }
  const linkInv = c => `${location.origin}/comunidad/unirse/${c}`;
  const estadoInv = i => i.ok ? tc('admin.inv.ok') : tc(`inv.${i.motivo}`);
  app.innerHTML = `${demoBanner()}<section class="c-head izq"><p class="eyebrow">${tc('nav')}</p><h1>${tc('admin.h')}</h1><p>${tc('admin.p')}</p><button type="button" class="btn sec" id="c-asalir">${tc('admin.salir')}</button></section>
  <section class="c-adm"><h2>${tc('admin.cuenta')}</h2><div class="card c-cuenta"><p>${tc('admin.cuenta.p')}</p>
    <div class="c-acc"><button type="button" class="btn" id="c-duena">${d.usuarios.find(u => u.rol === 'duena') ? tc('admin.cuenta.entrar') : tc('admin.cuenta.crear')}</button>${d.usuarios.find(u => u.rol === 'duena') ? `<button type="button" class="btn sec" id="c-importar">${tc('admin.importar')}</button>` : ''}</div><p class="c-estado" id="c-cuenta-est" aria-live="polite"></p></div></section>
  <section class="c-adm"><h2>${tc('admin.inv')}</h2>
    <form class="c-fila card" id="c-finv"><label>${tc('admin.inv.nota')}<input name="nota" maxlength="40"></label><label>${tc('admin.inv.usos')}<input name="max_usos" type="number" min="1" max="100" value="1"></label><label>${tc('admin.inv.dias')}<input name="dias" type="number" min="0" max="365" value="14"></label><button class="btn">${tc('admin.inv.crear')}</button></form>
    ${d.invitaciones.length ? `<div class="c-tabla"><table><thead><tr><th>Código</th><th>${tc('admin.inv.nota')}</th><th>${tc('admin.inv.usos')}</th><th>${tc('admin.inv.estado')}</th><th></th></tr></thead><tbody>${d.invitaciones.map(i => `<tr class="${i.ok ? '' : 'apagada'}"><td><code>${esc(i.codigo)}</code></td><td>${esc(i.nota)}</td><td>${i.usos}/${i.max_usos}</td><td>${esc(estadoInv(i))}</td><td class="c-bt"><button type="button" class="btn sec" data-copiar="${esc(linkInv(i.codigo))}">${tc('link.copiar')}</button><button type="button" class="btn sec" data-revocar="${esc(i.codigo)}" data-v="${i.revocada ? 0 : 1}">${i.revocada ? tc('admin.inv.activar') : tc('admin.inv.revocar')}</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="c-sub">${tc('admin.vacio')}</p>`}
  </section>
  <section class="c-adm"><h2>${tc('admin.usuarios')}</h2>
    ${d.usuarios.length ? `<ul class="c-gente">${d.usuarios.map(u => `<li class="${u.suspendido ? 'apagada' : ''}">${avatarHTML(u)}<span><strong>${esc(u.nombre)}${u.rol === 'duena' ? ' ✦' : ''}</strong><small>${tc('admin.subidas.n', { n: u.subidas })} · ${esc(fechaCorta(u.creado))}${u.suspendido ? ' · ' + tc('admin.suspendida') : ''}</small></span>${u.rol === 'duena' ? '' : `<button type="button" class="btn sec" data-suspender="${esc(u.id)}" data-v="${u.suspendido ? 0 : 1}">${u.suspendido ? tc('admin.reactivar') : tc('admin.suspender')}</button>`}</li>`).join('')}</ul>` : `<p class="c-sub">${tc('admin.vacio')}</p>`}
  </section>
  <section class="c-adm"><h2>${tc('admin.dibujos')}</h2>
    ${d.subidas.length ? `<ul class="c-dibujos adm">${d.subidas.map((s, i) => `<li class="${s.oculta ? 'oculta' : ''}"${i >= 30 ? ' hidden' : ''}><img loading="lazy" src="${esc(s.url)}" alt=""><span>${esc(s.autor)} · ${esc(fechaCorta(s.fecha))}</span><button type="button" class="btn sec" data-ocultar="${esc(s.id)}" data-v="${s.oculta ? 0 : 1}">${s.oculta ? tc('admin.mostrar') : tc('admin.ocultar')}</button></li>`).join('')}</ul>${d.subidas.length > 30 ? `<button type="button" class="btn sec" id="c-mas">${tc('admin.ver.todos', { n: d.subidas.length })}</button>` : ''}` : `<p class="c-sub">${tc('admin.vacio')}</p>`}
  </section>
  <section class="c-adm"><h2>${tc('admin.eventos')}</h2><p class="c-sub">${tc('admin.eventos.p')}</p>
    <form class="c-fila card" id="c-fev"><label>${tc('admin.evento.nombre')}<input name="nombre" maxlength="40" required></label><label>${tc('admin.evento.fecha')}<input name="fecha" type="date" required></label><button class="btn">${tc('admin.evento.crear')}</button></form>
    ${d.eventos.length ? `<ul class="c-gente">${d.eventos.map(e => `<li><span><strong>${esc(e.nombre)}</strong><small>${esc(fechaCorta(e.fecha))}</small></span><button type="button" class="btn sec" data-borrar-ev="${esc(e.id)}">${tc('admin.borrar')}</button></li>`).join('')}</ul>` : ''}
  </section>${pie()}`;
  const recargar = () => vistaAdmin(app);
  const hacer = fn => async ev => { ev.preventDefault?.(); try { await fn(ev); recargar(); } catch (e) { alert(errTxt(e)); } };
  const mas = app.querySelector('#c-mas');
  if (mas) mas.onclick = () => { app.querySelectorAll('.c-dibujos.adm li[hidden]').forEach(li => { li.hidden = false; }); mas.remove(); };
  const est = app.querySelector('#c-cuenta-est');
  app.querySelector('#c-duena').onclick = async () => {
    try { const r = await api.admin.duena(); const e = await api.entrar(r.t); sesion.set({ token: e.token, usuario: e.usuario }); await recargar(); app.querySelector('#c-cuenta-est').textContent = tc('admin.cuenta.ok', { nombre: e.usuario.nombre }); }
    catch (e) { est.textContent = errTxt(e); }
  };
  const imp = app.querySelector('#c-importar');
  if (imp) imp.onclick = async () => {
    imp.disabled = true; est.textContent = tc('cargando');
    try { const r = await api.admin.importar(); await recargar(); app.querySelector('#c-cuenta-est').textContent = tc('admin.importar.ok', { importados: r.importados, ya: r.ya_estaban, racha: dias(r.racha.actual), mejor: dias(r.racha.mejor) }); }
    catch (e) { est.textContent = errTxt(e); imp.disabled = false; }
  };
  app.querySelector('#c-asalir').onclick = () => { admin.borrar(); recargar(); };
  app.querySelector('#c-finv').onsubmit = hacer(ev => { const f = ev.target; return api.admin.invitar({ nota: f.nota.value, max_usos: +f.max_usos.value, dias: +f.dias.value }); });
  app.querySelector('#c-fev').onsubmit = hacer(ev => { const f = ev.target; return api.admin.evento({ nombre: f.nombre.value, fecha: f.fecha.value }); });
  app.querySelectorAll('[data-revocar]').forEach(b => b.onclick = hacer(() => api.admin.revocar(b.dataset.revocar, b.dataset.v === '1')));
  app.querySelectorAll('[data-suspender]').forEach(b => b.onclick = hacer(() => api.admin.suspender(b.dataset.suspender, b.dataset.v === '1')));
  app.querySelectorAll('[data-ocultar]').forEach(b => b.onclick = hacer(() => api.admin.ocultar(b.dataset.ocultar, b.dataset.v === '1')));
  app.querySelectorAll('[data-borrar-ev]').forEach(b => b.onclick = hacer(() => api.admin.borrarEvento(b.dataset.borrarEv)));
  app.querySelectorAll('[data-copiar]').forEach(b => b.onclick = async () => { if (await copiar(b.dataset.copiar)) b.textContent = tc('link.copiado'); });
}

export function normasHTML() {
  const n = normas();
  return `<section class="c-normas">
    <p class="c-borrador">${tc('normas.borrador')}</p>
    <p class="eyebrow">${tc('nav')}</p><h1>${tc('normas.h')}</h1><p class="c-intro">${n.intro}</p>
    <ol>${n.secciones.map(([h, p]) => `<li><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
    <p class="c-intro">${n.cierre}</p></section>`;
}

/** ¿Es una ruta de la comunidad? */
export const esRutaComunidad = p => /^\/(comunidad|normas)(\/|$)/.test(p);
export async function comunidad(app, p = location.pathname) {
  engancharComunidad();
  let m;
  document.title = `${p.startsWith('/normas') ? tc('normas.h') : tc('nav')} · Diario de dibujo`;
  if (p.startsWith('/normas')) { app.innerHTML = `${normasHTML()}${pie()}`; return; }
  if (/^\/comunidad\/yo\/?$/.test(p)) return vistaYo(app);
  if (/^\/comunidad\/admin\/?$/.test(p)) return vistaAdmin(app);
  if (/^\/comunidad\/entrar\/?$/.test(p)) return vistaEntrar(app);
  if ((m = p.match(/^\/comunidad\/unirse(?:\/([\w-]+))?\/?$/))) return vistaUnirse(app, m[1] || new URLSearchParams(location.search).get('c'));
  if ((m = p.match(/^\/comunidad\/u\/([\w-]+)\/?$/))) return vistaPerfil(app, m[1]);
  return vistaRanking(app);
}
