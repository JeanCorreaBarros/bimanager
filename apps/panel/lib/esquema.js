// Tablas del panel. Se puede ejecutar varias veces: solo crea lo que falta.
export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS empresa(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  nombre text NOT NULL,
  ciudad text NOT NULL DEFAULT '',
  claude text NOT NULL DEFAULT 'clave' CHECK (claude IN ('cuenta','clave')),
  propia boolean NOT NULL DEFAULT false,
  activa boolean NOT NULL DEFAULT true,
  desactivada_en timestamptz,
  creada timestamptz NOT NULL DEFAULT now(),
  -- La cuenta de Claude del dueño del sistema solo sirve para su propia empresa.
  CONSTRAINT cuenta_solo_propia CHECK (claude = 'clave' OR propia),
  CONSTRAINT propia_siempre_activa CHECK (activa OR NOT propia)
);
CREATE UNIQUE INDEX IF NOT EXISTS una_propia ON empresa(propia) WHERE propia;

CREATE TABLE IF NOT EXISTS usuario(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  correo text NOT NULL,
  nombre text NOT NULL,
  rol text NOT NULL CHECK (rol IN ('dueno','equipo','ver')),
  maestro boolean NOT NULL DEFAULT false,
  clave text,
  ultima_entrada timestamptz,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, correo),
  UNIQUE (empresa_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS un_maestro ON usuario(maestro) WHERE maestro;

CREATE TABLE IF NOT EXISTS invitacion(
  huella text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  vence timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS equipo(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  usuario_id uuid REFERENCES usuario(id) ON DELETE SET NULL,
  marca text NOT NULL,
  nombre text NOT NULL,
  trabaja boolean NOT NULL DEFAULT false,
  estado jsonb NOT NULL DEFAULT '{}',
  visto timestamptz,
  bloqueo_visto timestamptz,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, marca)
);
ALTER TABLE equipo ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'escritorio' CHECK (tipo IN ('escritorio','movil'));
-- El celular mira y decide; los agentes solo trabajan en un computador.
DO $f$ BEGIN ALTER TABLE equipo ADD CONSTRAINT movil_no_trabaja CHECK (tipo='escritorio' OR NOT trabaja); EXCEPTION WHEN duplicate_object THEN NULL; END $f$;
CREATE UNIQUE INDEX IF NOT EXISTS un_equipo_trabaja ON equipo(empresa_id) WHERE trabaja;

CREATE TABLE IF NOT EXISTS sesion(
  huella text PRIMARY KEY,
  usuario_id uuid NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  equipo_id uuid REFERENCES equipo(id) ON DELETE CASCADE,
  vence timestamptz NOT NULL,
  creada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesion_usuario ON sesion(usuario_id);
-- Última señal de cada sesión y de cada persona, para saber quién está activo.
ALTER TABLE sesion ADD COLUMN IF NOT EXISTS visto timestamptz;
ALTER TABLE usuario ADD COLUMN IF NOT EXISTS visto timestamptz;

CREATE TABLE IF NOT EXISTS orden(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  texto text NOT NULL,
  estado text NOT NULL DEFAULT 'en_espera' CHECK (estado IN ('en_espera','trabajando','hecha','fallo','cancelada')),
  resultado text,
  pedida_por text NOT NULL,
  equipo_id uuid REFERENCES equipo(id) ON DELETE SET NULL,
  creada timestamptz NOT NULL DEFAULT now(),
  actualizada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orden_cola ON orden(empresa_id, estado, id);

CREATE TABLE IF NOT EXISTS cliente(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  externo text NOT NULL,
  nombre text NOT NULL,
  ciudad text NOT NULL DEFAULT 'Sin confirmar',
  sector text NOT NULL DEFAULT 'Sin confirmar',
  estado text NOT NULL CHECK (estado IN ('por_contactar','contactada','respondio','con_reunion','ganada','descartada','no_contactar')),
  ultimo_contacto timestamptz,
  sigue text NOT NULL DEFAULT '',
  aprobo text NOT NULL DEFAULT '',
  actualizado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, externo)
);

CREATE TABLE IF NOT EXISTS pieza(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  externo text NOT NULL,
  cliente_externo text,
  tipo text NOT NULL CHECK (tipo IN ('mensaje','contenido')),
  titulo text NOT NULL,
  detalle text NOT NULL DEFAULT '',
  asunto text NOT NULL DEFAULT '',
  cuerpo text NOT NULL,
  estado text NOT NULL DEFAULT 'por_aprobar' CHECK (estado IN ('por_aprobar','aprobada','rechazada','enviada')),
  decidida_por text,
  decidida_en timestamptz,
  enviada_en timestamptz,
  creada timestamptz NOT NULL DEFAULT now(),
  UNIQUE (empresa_id, externo),
  -- Nada sale sin que una persona lo apruebe, aunque falle el resto del código.
  CONSTRAINT con_aprobacion CHECK (estado NOT IN ('aprobada','enviada') OR (decidida_por IS NOT NULL AND decidida_en IS NOT NULL))
);

-- La oficina en vivo: qué hace cada agente y lo último que pasó.
CREATE TABLE IF NOT EXISTS agente(
  empresa_id uuid NOT NULL REFERENCES empresa(id), clave text NOT NULL, nombre text NOT NULL, oficio text NOT NULL DEFAULT '',
  estado text NOT NULL CHECK (estado IN ('trabajando','libre','pausa')), tarea text NOT NULL DEFAULT '', avance int CHECK (avance BETWEEN 0 AND 100), orden int NOT NULL DEFAULT 0,
  actualizado timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (empresa_id, clave)
);
CREATE TABLE IF NOT EXISTS actividad(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, empresa_id uuid NOT NULL REFERENCES empresa(id), externo text NOT NULL,
  agente text NOT NULL DEFAULT '', texto text NOT NULL, fecha timestamptz NOT NULL, UNIQUE (empresa_id, externo)
);
CREATE INDEX IF NOT EXISTS actividad_reciente ON actividad(empresa_id, fecha DESC);

-- La oficina virtual y el equipo que arma cada empresa. Sin fila, se usa lo de siempre.
CREATE TABLE IF NOT EXISTS diseno(
  empresa_id uuid PRIMARY KEY REFERENCES empresa(id), oficina jsonb, agentes jsonb NOT NULL DEFAULT '[]', version int NOT NULL DEFAULT 1,
  cambiado_por text NOT NULL DEFAULT '', actualizado timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE diseno ADD COLUMN IF NOT EXISTS logo bytea;
-- Lo que la empresa le enseña a cada agente: un nombre, para qué sirve y sus pasos en orden.
CREATE TABLE IF NOT EXISTS funcion(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid NOT NULL REFERENCES empresa(id), clave text NOT NULL,
  nombre text NOT NULL, para text NOT NULL DEFAULT '', pasos jsonb NOT NULL, quien text NOT NULL, creada timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS funcion_agente ON funcion(empresa_id, clave, creada);
-- Lo que entregan los agentes propios. Es solo para leer: no se envía ni se publica.
CREATE TABLE IF NOT EXISTS informe(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, empresa_id uuid NOT NULL REFERENCES empresa(id), externo text NOT NULL,
  clave text NOT NULL, titulo text NOT NULL, texto text NOT NULL, fecha timestamptz NOT NULL, UNIQUE (empresa_id, externo)
);
CREATE INDEX IF NOT EXISTS informe_reciente ON informe(empresa_id, fecha DESC);

CREATE TABLE IF NOT EXISTS resumen(empresa_id uuid PRIMARY KEY REFERENCES empresa(id), datos jsonb NOT NULL, actualizado timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS bitacora(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empresa_id uuid NOT NULL REFERENCES empresa(id),
  quien text NOT NULL, accion text NOT NULL, fecha timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bitacora_empresa ON bitacora(empresa_id, id);

CREATE TABLE IF NOT EXISTS intento(clave text PRIMARY KEY, veces int NOT NULL, hasta timestamptz NOT NULL);

-- Una vez enviada o rechazada, una pieza no cambia. El texto aprobado tampoco.
CREATE OR REPLACE FUNCTION pieza_firme() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.estado <> 'por_aprobar' THEN RAISE EXCEPTION 'Una pieza nueva siempre espera aprobación'; END IF;
    RETURN NEW;
  END IF;
  IF OLD.estado IN ('enviada','rechazada') THEN RAISE EXCEPTION 'Esa pieza ya está cerrada'; END IF;
  IF OLD.estado = 'aprobada' AND (NEW.cuerpo <> OLD.cuerpo OR NEW.asunto <> OLD.asunto) THEN RAISE EXCEPTION 'El texto aprobado no se cambia'; END IF;
  IF NEW.estado = 'enviada' AND OLD.estado <> 'aprobada' THEN RAISE EXCEPTION 'Falta la aprobación'; END IF;
  RETURN NEW;
END $f$;
CREATE OR REPLACE TRIGGER pieza_firme BEFORE INSERT OR UPDATE ON pieza FOR EACH ROW EXECUTE FUNCTION pieza_firme();

-- Quien pide la baja queda excluido para siempre.
CREATE OR REPLACE FUNCTION baja_permanente() RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado = 'no_contactar' THEN RAISE EXCEPTION 'La lista de exclusión es permanente'; END IF;
    RETURN OLD;
  END IF;
  IF OLD.estado = 'no_contactar' THEN NEW.estado := 'no_contactar'; END IF;
  RETURN NEW;
END $f$;
CREATE OR REPLACE TRIGGER baja_permanente BEFORE UPDATE OR DELETE ON cliente FOR EACH ROW EXECUTE FUNCTION baja_permanente();
`;
