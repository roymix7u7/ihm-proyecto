-- =====================================================================================
-- Ceniza – Alta Cocina de Origen · Base de datos PostgreSQL
-- Crea las tablas del modelo, los catálogos que usa el sistema y la cuenta de demostración.
-- Se puede ejecutar varias veces: no borra ni duplica nada (IF NOT EXISTS / ON CONFLICT).
-- Uso: npm run bd:crear   (lee DATABASE_URL de .env.local)
-- =====================================================================================

-- ---------------------------------------------------------------- Catálogos -----------
-- Los textos e imágenes de cada ambiente viven en el frontend (src/datos/catalogos/ambientes.js).
-- Aquí están los datos que el servidor necesita: nombre y aforo.
CREATE TABLE IF NOT EXISTS ambientes (
  id            integer PRIMARY KEY,
  nombre        varchar(80)  NOT NULL,
  slug          varchar(80)  NOT NULL UNIQUE,
  aforo_maximo  integer      NOT NULL CHECK (aforo_maximo > 0),
  es_activo     boolean      NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS metodos_pago (
  id         integer PRIMARY KEY,
  clave      varchar(20) NOT NULL UNIQUE,
  nombre     varchar(60) NOT NULL,
  is_active  boolean     NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS parametros (
  id                        integer PRIMARY KEY,
  garantia_por_persona      numeric(10,2) NOT NULL,
  minutos_para_completar    integer       NOT NULL,
  personas_minimo           integer       NOT NULL,
  personas_maximo           integer       NOT NULL,
  dias_anticipacion_maxima  integer       NOT NULL,
  tolerancia_minutos        integer       NOT NULL
);

-- dia_semana: 0 = domingo … 6 = sábado. Los lunes no se atiende.
-- turnos = horas de llegada que se pueden reservar dentro del horario.
CREATE TABLE IF NOT EXISTS horarios_atencion (
  id             integer PRIMARY KEY,
  dia_semana     smallint NOT NULL CHECK (dia_semana BETWEEN 0 AND 6),
  hora_apertura  time     NOT NULL,
  hora_cierre    time     NOT NULL,
  turnos         time[]   NOT NULL,
  es_activo      boolean  NOT NULL DEFAULT true
);

-- ---------------------------------------------------------------- Usuarios ------------
CREATE TABLE IF NOT EXISTS usuarios (
  id                       serial PRIMARY KEY,
  nombre_completo          varchar(120) NOT NULL,
  tipo_documento           varchar(10)  NOT NULL DEFAULT 'DNI' CHECK (tipo_documento IN ('DNI', 'CE', 'PASAPORTE')),
  dni                      varchar(12)  NOT NULL,             -- número del documento elegido
  correo                   varchar(254) NOT NULL UNIQUE,
  password_hash            text         NOT NULL,             -- scrypt$sal$hash, nunca la contraseña
  telefono                 varchar(9)   NOT NULL,
  correo_verificado        boolean      NOT NULL DEFAULT false,
  -- Código de verificación pendiente (se guarda su hash, no el código).
  verificacion_hash        text,
  verificacion_expira      timestamptz,
  verificacion_intentos    integer      NOT NULL DEFAULT 0,
  verificacion_enviada_at  timestamptz,
  created_at               timestamptz  NOT NULL DEFAULT now(),
  updated_at               timestamptz  NOT NULL DEFAULT now(),
  UNIQUE (tipo_documento, dni)
);

-- ---------------------------------------------------------------- Reservas ------------
CREATE TABLE IF NOT EXISTS reservas (
  id                    serial PRIMARY KEY,
  usuarios_id           integer       NOT NULL REFERENCES usuarios (id),
  ambientes_id          integer       NOT NULL REFERENCES ambientes (id),
  parametros_id         integer       NOT NULL REFERENCES parametros (id),
  fecha                 date          NOT NULL,
  hora                  time          NOT NULL,
  numero_comensales     integer       NOT NULL CHECK (numero_comensales BETWEEN 1 AND 30),
  comentarios           varchar(500)  NOT NULL DEFAULT '',
  precio_por_persona    numeric(10,2) NOT NULL,
  monto_garantia        numeric(10,2) NOT NULL,
  codigo_reserva        varchar(20)   NOT NULL UNIQUE,
  estado                varchar(12)   NOT NULL DEFAULT 'confirmada' CHECK (estado IN ('confirmada', 'cancelada')),
  -- Datos de contacto escritos en el paso "Datos" (pueden ser distintos a los de la cuenta).
  contacto_nombre       varchar(120)  NOT NULL,
  contacto_telefono     varchar(9)    NOT NULL,
  contacto_correo       varchar(254)  NOT NULL,
  -- Se llenan al cancelar, según la política de reembolso.
  reembolso_porcentaje  integer,
  reembolso_monto       numeric(10,2),
  created_at            timestamptz   NOT NULL DEFAULT now(),
  updated_at            timestamptz   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reservas_usuario_idx ON reservas (usuarios_id);
CREATE INDEX IF NOT EXISTS reservas_turno_idx ON reservas (fecha, hora, ambientes_id) WHERE estado = 'confirmada';

-- ---------------------------------------------------------------- Pagos ---------------
CREATE TABLE IF NOT EXISTS pagos (
  id                serial PRIMARY KEY,
  reservas_id       integer       REFERENCES reservas (id),   -- NULL si el pago fue rechazado
  usuarios_id       integer       NOT NULL REFERENCES usuarios (id),
  metodos_pago_id   integer       NOT NULL REFERENCES metodos_pago (id),
  monto             numeric(10,2) NOT NULL,
  fecha_pago        timestamptz   NOT NULL DEFAULT now(),
  transaccion_id    varchar(40)   NOT NULL,
  estado            varchar(12)   NOT NULL CHECK (estado IN ('aprobado', 'rechazado')),
  tarjeta_ultimos4  char(4),
  motivo_rechazo    text
);
CREATE INDEX IF NOT EXISTS pagos_reserva_idx ON pagos (reservas_id);

CREATE TABLE IF NOT EXISTS comprobantes (
  id              serial PRIMARY KEY,
  pagos_id        integer     NOT NULL UNIQUE REFERENCES pagos (id),
  numero          varchar(20) NOT NULL UNIQUE,
  enviado_correo  boolean     NOT NULL DEFAULT false,
  archivo_path    text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Numeración compartida de reservas (CEN-2026-0832) y comprobantes (B001-00000832).
CREATE SEQUENCE IF NOT EXISTS secuencia_codigos START 832;

-- ---------------------------------------------------------------- Datos de catálogo ---
INSERT INTO ambientes (id, nombre, slug, aforo_maximo) VALUES
  (1, 'El Jardín Secreto', 'jardin-secreto', 16),
  (2, 'El Balcón Suspendido', 'balcon-suspendido', 12),
  (3, 'El Segundo Piso', 'segundo-piso', 20)
ON CONFLICT (id) DO NOTHING;

INSERT INTO metodos_pago (id, clave, nombre) VALUES
  (1, 'tarjeta', 'Tarjeta de Crédito / Débito'),
  (2, 'yape', 'Yape'),
  (3, 'plin', 'Plin')
ON CONFLICT (id) DO NOTHING;

INSERT INTO parametros VALUES (1, 30, 10, 2, 20, 60, 15) ON CONFLICT (id) DO NOTHING;

INSERT INTO horarios_atencion (id, dia_semana, hora_apertura, hora_cierre, turnos) VALUES
  (1, 0, '13:00', '17:00', '{13:00,14:00,15:00,16:00}'),
  (21, 2, '13:00', '16:00', '{13:00,14:00,15:00}'), (22, 2, '19:30', '23:00', '{19:30,20:00,20:30,21:00,21:30,22:00}'),
  (31, 3, '13:00', '16:00', '{13:00,14:00,15:00}'), (32, 3, '19:30', '23:00', '{19:30,20:00,20:30,21:00,21:30,22:00}'),
  (41, 4, '13:00', '16:00', '{13:00,14:00,15:00}'), (42, 4, '19:30', '23:00', '{19:30,20:00,20:30,21:00,21:30,22:00}'),
  (51, 5, '13:00', '16:00', '{13:00,14:00,15:00}'), (52, 5, '19:30', '23:00', '{19:30,20:00,20:30,21:00,21:30,22:00}'),
  (61, 6, '13:00', '16:00', '{13:00,14:00,15:00}'), (62, 6, '19:30', '23:00', '{19:30,20:00,20:30,21:00,21:30,22:00}')
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------- Cuenta de demostración
-- carlos.menalv@gmail.com / Ceniza2026, con una reserva confirmada dentro de 5 días (6 si cae lunes).
INSERT INTO usuarios (id, nombre_completo, tipo_documento, dni, correo, password_hash, telefono, correo_verificado)
VALUES (1, 'Carlos Alonso Mendoza Alvarez', 'DNI', '72845196', 'carlos.menalv@gmail.com',
        'scrypt$d1171db8be5323856bff37234a145fef$1751cbc7346cc1f2109be72e43ebe1ef5ea1a606be99de79c1722eb84edb3d56ed6f8bf47717c93f0d04abd787fb1102158fb3e27704c7d82066ad1f57e832fc',
        '982752941', true)
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('usuarios', 'id'), GREATEST((SELECT max(id) FROM usuarios), 1));

INSERT INTO reservas (id, usuarios_id, ambientes_id, parametros_id, fecha, hora, numero_comensales, comentarios,
                      precio_por_persona, monto_garantia, codigo_reserva, estado,
                      contacto_nombre, contacto_telefono, contacto_correo)
VALUES (1, 1, 1, 1,
        current_date + 5 + CASE WHEN extract(dow FROM current_date + 5) = 1 THEN 1 ELSE 0 END,
        '20:30', 2, 'Celebramos nuestro aniversario.', 30, 60, 'CEN-2026-0831', 'confirmada',
        'Carlos Alonso Mendoza Alvarez', '982752941', 'carlos.menalv@gmail.com')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('reservas', 'id'), GREATEST((SELECT max(id) FROM reservas), 1));

INSERT INTO pagos (id, reservas_id, usuarios_id, metodos_pago_id, monto, transaccion_id, estado, tarjeta_ultimos4)
VALUES (1, 1, 1, 1, 60, 'TX-SEMILLA-0001', 'aprobado', '8824')
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('pagos', 'id'), GREATEST((SELECT max(id) FROM pagos), 1));

INSERT INTO comprobantes (id, pagos_id, numero, enviado_correo)
VALUES (1, 1, 'B001-00000831', true)
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('comprobantes', 'id'), GREATEST((SELECT max(id) FROM comprobantes), 1));
