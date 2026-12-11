-- Comunidad del Diario de dibujo (Cloudflare D1)
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  avatar TEXT NOT NULL,
  tz TEXT NOT NULL DEFAULT 'America/Argentina/Buenos_Aires',
  invitacion TEXT,
  normas TEXT NOT NULL,
  creado TEXT NOT NULL,
  suspendido INTEGER NOT NULL DEFAULT 0,
  rol TEXT NOT NULL DEFAULT 'persona'   -- 'duena' = Katherine (dueña/admin del Diario)
);
CREATE TABLE IF NOT EXISTS sesiones (
  hash TEXT PRIMARY KEY,
  usuario TEXT NOT NULL REFERENCES usuarios(id),
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS sesiones_usuario ON sesiones(usuario);
-- Links para entrar en otro dispositivo (un solo uso, vencen)
CREATE TABLE IF NOT EXISTS links_entrada (
  hash TEXT PRIMARY KEY,
  usuario TEXT NOT NULL REFERENCES usuarios(id),
  vence TEXT NOT NULL,
  usado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS invitaciones (
  codigo TEXT PRIMARY KEY,
  nota TEXT NOT NULL DEFAULT '',
  max_usos INTEGER NOT NULL DEFAULT 1,
  usos INTEGER NOT NULL DEFAULT 0,
  vence TEXT,
  revocada INTEGER NOT NULL DEFAULT 0,
  creado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subidas (
  id TEXT PRIMARY KEY,
  usuario TEXT NOT NULL REFERENCES usuarios(id),
  fecha TEXT NOT NULL,          -- fecha local de la persona al subir (cuenta para la racha)
  dia TEXT,                     -- página del diario a la que pertenece (AAAA-MM-DD)
  url TEXT NOT NULL,
  pinceles TEXT NOT NULL DEFAULT '[]',
  creado TEXT NOT NULL,
  oculta INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS subidas_usuario ON subidas(usuario, fecha);
CREATE UNIQUE INDEX IF NOT EXISTS subidas_url ON subidas(url);
CREATE TABLE IF NOT EXISTS logros (
  usuario TEXT NOT NULL REFERENCES usuarios(id),
  logro TEXT NOT NULL,
  ganado TEXT NOT NULL,
  PRIMARY KEY (usuario, logro)
);
CREATE TABLE IF NOT EXISTS eventos (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  fecha TEXT NOT NULL
);
