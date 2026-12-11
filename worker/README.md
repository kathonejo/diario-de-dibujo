# Comunidad del Diario de dibujo — Worker (Cloudflare, plan gratis)

Usuarios por invitación, rachas, ranking, logros/stickers y moderación. Cloudflare Workers + D1.
Las imágenes **no** pasan por acá: se suben como siempre al álbum del día (Vercel Blob, `/api/upload` + `/api/trabajos`);
cuando alguien con cuenta sube, el sitio le avisa al Worker la URL del Blob (`POST /subidas`), que la verifica y suma a la racha.

## Acceso (sin mail ni contraseña)
- Katherine crea invitaciones en `/comunidad/admin` (código `XXXXX-XXXXX`, link `/comunidad/unirse/<código>`, usos y vencimiento).
- Con la invitación, la persona elige nombre y color, **acepta las normas** y queda con un token de sesión largo en su navegador
  (en la base solo se guarda el hash SHA-256).
- Para otro dispositivo: en su perfil genera un link de un solo uso que vence en 7 días (`/comunidad/entrar#t=…`; el token va en el `#`, no llega a ningún log).
- Suspender a alguien borra sus sesiones y links.

## Por ahora: una sola usuaria
Katherine es la única usuaria (cuenta «Kathonejo», rol `duena`). Las invitaciones están listas pero sin usar: no hay ninguna creada.

## Migración del álbum existente
En `/comunidad/admin` → «Tu cuenta»: «Crear mi cuenta y entrar acá» crea su cuenta (una sola vez) y la deja con sesión en ese navegador;
«Pasar los dibujos del álbum a mi cuenta» lee `GET /api/trabajos` (álbum) y `GET /api/instalacion?all=1` (mural) del sitio y guarda cada imagen como subida suya,
pública (`oculta = 0`). La fecha de racha es el día de subida en hora de Buenos Aires (si falta, el día de la página). No toca el Blob: el álbum se sigue viendo igual que hoy.
Es idempotente (índice único por URL): repetirla no duplica. Ojo: si más adelante hay otras personas, volver a correrla también tomaría dibujos nuevos de visitantes sin cuenta (se puede limitar con `{"hasta": "<fecha ISO>"}`).

## Panel de admin
Protegido por el secreto `ADMIN_TOKEN` del Worker (nunca en el repo ni en Vercel). Se escribe una vez en `/comunidad/admin`
y queda solo en la pestaña (sessionStorage).

## Desarrollo local
```bash
cd worker && npm install
echo "ADMIN_TOKEN=$(openssl rand -hex 24)" > .dev.vars   # .dev.vars está en .gitignore
npm run db:local        # crea las tablas en la D1 local
npm run dev             # http://localhost:8787 (el sitio en localhost usa esta URL sola)
npm run e2e             # prueba de punta a punta contra el Worker local
```

## Puesta en marcha (necesita la cuenta de Cloudflare de Katherine)
```bash
cd worker
npx wrangler login                                   # una vez, en el navegador
npx wrangler d1 create diario-comunidad              # copiar el database_id a wrangler.toml
npm run db:remoto                                    # crea las tablas
openssl rand -hex 32 | npx wrangler secret put ADMIN_TOKEN   # guardar ese valor en un lugar seguro: es la llave del panel
npm run deploy                                       # da la URL https://diario-comunidad.<cuenta>.workers.dev
```
Después: pegar esa URL en `src/comunidad/config.js` (`WORKER_URL`). Mientras esté vacía, el sitio muestra la comunidad en **modo demostración** (datos solo en el navegador; arranca solo con la cuenta de Katherine y sus dibujos; cualquier clave abre el panel).

## Stickers
Las ranuras dicen «sticker pendiente». Cuando estén los recortes del conejito de Katherine: `public/stickers/<id>.png` y mapearlos en `src/comunidad/stickers.js`
(ids: `primer-dibujo`, `racha-7`, `racha-30`, `cuatro-pinceles`, `evento:<id-del-evento>`).
