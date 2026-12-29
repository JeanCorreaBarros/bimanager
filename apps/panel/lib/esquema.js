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
-- Cuántos computadores trabajan a la vez lo dice el plan de la empresa. El que lleva más tiempo es el principal.
DROP INDEX IF EXISTS un_equipo_trabaja;
ALTER TABLE equipo ADD COLUMN IF NOT EXISTS trabaja_desde timestamptz;
UPDATE equipo SET trabaja_desde=creado WHERE trabaja AND trabaja_desde IS NULL;

-- Planes que arma el usuario maestro. Los cuatro primeros son una propuesta y se pueden cambiar.
CREATE TABLE IF NOT EXISTS plan(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nombre text NOT NULL, descripcion text NOT NULL DEFAULT '', orden int NOT NULL DEFAULT 0,
  equipos int NOT NULL CHECK (equipos BETWEEN 1 AND 50), usuarios int NOT NULL CHECK (usuarios BETWEEN 1 AND 500), agentes int NOT NULL CHECK (agentes BETWEEN 0 AND 12),
  permisos jsonb NOT NULL DEFAULT '{}'
);
CREATE UNIQUE INDEX IF NOT EXISTS plan_nombre ON plan(lower(nombre));
INSERT INTO plan(nombre,descripcion,orden,equipos,usuarios,agentes,permisos) SELECT * FROM (VALUES
  ('Básico','Para empezar con los agentes en un solo computador.',1,1,3,0,'{"carpetas":true,"logo":true,"movil":true}'::jsonb),
  ('Startup','Para equipos pequeños que ya venden.',2,2,6,2,'{"carpetas":true,"logo":true,"movil":true,"oficina":true,"navegador":true}'::jsonb),
  ('Pymes','Para empresas con varias personas atendiendo clientes.',3,5,15,6,'{"carpetas":true,"logo":true,"movil":true,"oficina":true,"navegador":true,"whatsapp":true,"ensenar":true}'::jsonb),
  ('Empresarial','Para empresas con varias sedes o áreas.',4,15,60,12,'{"carpetas":true,"logo":true,"movil":true,"oficina":true,"navegador":true,"whatsapp":true,"ensenar":true}'::jsonb)
) v WHERE NOT EXISTS (SELECT 1 FROM plan);
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES plan(id);
-- trabajo: quién define el plan del día y qué clave de IA se usa. ia_clave va cifrada; la empresa dueña del sistema nunca tiene una.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS trabajo jsonb NOT NULL DEFAULT '{}';
-- perfil: { sector, objetivos }. Con él se recomiendan opciones y agentes.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS perfil jsonb NOT NULL DEFAULT '{}';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS ia_clave text CONSTRAINT propia_sin_clave CHECK (ia_clave IS NULL OR NOT propia);
UPDATE empresa SET plan_id=(SELECT id FROM plan ORDER BY orden,nombre LIMIT 1) WHERE plan_id IS NULL AND NOT propia;

-- Las opciones que llegaron después: los planes que ya existían las reciben una sola vez.
UPDATE plan SET permisos='{"clientes":true,"contenido":true,"plan":true,"calendario":true,"resultados":true,"consumo":true}'::jsonb||jsonb_build_object('chat',COALESCE((permisos->>'ensenar')::boolean,false))||permisos WHERE permisos->'clientes' IS NULL;
-- extras: lo que el maestro regala (true) o bloquea (false) a una empresa. opciones: lo que la empresa apaga u oculta en sus apps.
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS extras jsonb NOT NULL DEFAULT '{}';
ALTER TABLE empresa ADD COLUMN IF NOT EXISTS opciones jsonb NOT NULL DEFAULT '{}';

-- Contactos ya tomados, como huellas que no se pueden leer. Así dos computadores no le escriben a la misma empresa y la baja vale para todos.
CREATE TABLE IF NOT EXISTS contacto(empresa_id uuid NOT NULL REFERENCES empresa(id), huella text NOT NULL, base text NOT NULL, baja boolean NOT NULL DEFAULT false, PRIMARY KEY (empresa_id, huella));
-- Mensajes que salieron cada día, sumados entre todos los computadores.
CREATE TABLE IF NOT EXISTS salida(empresa_id uuid NOT NULL REFERENCES empresa(id), externo text NOT NULL, dia date NOT NULL, PRIMARY KEY (empresa_id, externo));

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
-- Abierta desde la entrada del maestro. Las del acceso de empresas nunca llegan al panel maestro.
ALTER TABLE sesion ADD COLUMN IF NOT EXISTS maestra boolean NOT NULL DEFAULT false;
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
-- Cada computador que trabaja cuenta lo suyo.
DO $f$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='agente' AND column_name='equipo_id') THEN
  DELETE FROM agente; ALTER TABLE agente DROP CONSTRAINT agente_pkey; ALTER TABLE agente ADD COLUMN equipo_id uuid NOT NULL REFERENCES equipo(id) ON DELETE CASCADE; ALTER TABLE agente ADD PRIMARY KEY (equipo_id, clave);
END IF; END $f$;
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
DO $f$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='resumen' AND column_name='equipo_id') THEN
  DELETE FROM resumen; ALTER TABLE resumen DROP CONSTRAINT resumen_pkey; ALTER TABLE resumen ADD COLUMN equipo_id uuid PRIMARY KEY REFERENCES equipo(id) ON DELETE CASCADE;
END IF; END $f$;

-- Tokens de Claude por computador, día y agente, y las últimas tareas.
CREATE TABLE IF NOT EXISTS consumo(empresa_id uuid NOT NULL REFERENCES empresa(id), base text NOT NULL, dia date NOT NULL, clave text NOT NULL, nombre text NOT NULL, entrada bigint NOT NULL, salida bigint NOT NULL, memoria bigint NOT NULL, llamadas int NOT NULL, PRIMARY KEY (empresa_id, base, dia, clave));
CREATE INDEX IF NOT EXISTS consumo_dia ON consumo(empresa_id, dia);
CREATE TABLE IF NOT EXISTS consumo_tarea(empresa_id uuid NOT NULL REFERENCES empresa(id), externo text NOT NULL, clave text NOT NULL, nombre text NOT NULL, titulo text NOT NULL, fecha timestamptz NOT NULL, entrada bigint NOT NULL, salida bigint NOT NULL, memoria bigint NOT NULL, llamadas int NOT NULL, PRIMARY KEY (empresa_id, externo));
CREATE INDEX IF NOT EXISTS consumo_tarea_fecha ON consumo_tarea(empresa_id, fecha DESC);

-- Agentes de chat para la web, tienda o app de la empresa. El id es público; lo que escribe cada visitante se abre solo con su llave.
CREATE TABLE IF NOT EXISTS chat(id text PRIMARY KEY, empresa_id uuid NOT NULL REFERENCES empresa(id), clave text NOT NULL, activo boolean NOT NULL DEFAULT false, config jsonb NOT NULL DEFAULT '{}', creado timestamptz NOT NULL DEFAULT now(), UNIQUE (empresa_id, clave));
-- Documentos que consulta cada chat: solo su texto, en trozos.
-- Dónde consulta un agente antes de responder un WhatsApp. secreto va cifrado y nunca vuelve al panel.
CREATE TABLE IF NOT EXISTS conexion(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid NOT NULL REFERENCES empresa(id), nombre text NOT NULL, que text NOT NULL, url text NOT NULL, encabezado text NOT NULL DEFAULT '', secreto text, creada timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS conexion_empresa ON conexion(empresa_id);
CREATE TABLE IF NOT EXISTS documento(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), empresa_id uuid NOT NULL REFERENCES empresa(id), clave text NOT NULL, nombre text NOT NULL, letras int NOT NULL, creado timestamptz NOT NULL DEFAULT now(), UNIQUE (empresa_id, clave, nombre), FOREIGN KEY (empresa_id, clave) REFERENCES chat(empresa_id, clave) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS documento_trozo(documento_id uuid NOT NULL REFERENCES documento(id) ON DELETE CASCADE, n int NOT NULL, texto text NOT NULL, busca tsvector NOT NULL, PRIMARY KEY (documento_id, n));
CREATE INDEX IF NOT EXISTS documento_trozo_busca ON documento_trozo USING gin(busca);
CREATE TABLE IF NOT EXISTS conversacion(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chat_id text NOT NULL REFERENCES chat(id) ON DELETE CASCADE, empresa_id uuid NOT NULL REFERENCES empresa(id), huella text NOT NULL UNIQUE, nombre text NOT NULL DEFAULT '', sitio text NOT NULL DEFAULT '', creada timestamptz NOT NULL DEFAULT now(), ultimo timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS conversacion_empresa ON conversacion(empresa_id, ultimo DESC);
CREATE TABLE IF NOT EXISTS chat_mensaje(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, conversacion_id uuid NOT NULL REFERENCES conversacion(id) ON DELETE CASCADE, de text NOT NULL CHECK (de IN ('visita','empresa')), texto text NOT NULL,
  estado text NOT NULL CHECK (estado IN ('espera','pensando','atendido','por_aprobar','enviado','descartado')), nota text NOT NULL DEFAULT '', quien text, equipo_id uuid REFERENCES equipo(id) ON DELETE SET NULL, creado timestamptz NOT NULL DEFAULT now(), actualizado timestamptz NOT NULL DEFAULT now(),
  -- Ninguna respuesta le llega a un visitante sin el nombre de quien la aprobó.
  CONSTRAINT respuesta_aprobada CHECK (de='visita' OR estado<>'enviado' OR quien IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS chat_mensaje_de ON chat_mensaje(conversacion_id, id);
CREATE INDEX IF NOT EXISTS chat_mensaje_espera ON chat_mensaje(estado) WHERE estado IN ('espera','pensando','por_aprobar');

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
