--
-- PostgreSQL database dump
--


-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: enforce_series_cita_weekdays(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION enforce_series_cita_weekdays() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  target_series_id TEXT;
  previous_series_id TEXT;
BEGIN
  IF TG_TABLE_NAME = 'series_citas' THEN
    target_series_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
    previous_series_id := CASE WHEN TG_OP = 'UPDATE' THEN OLD.id ELSE NULL END;
  ELSE
    target_series_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.serie_id ELSE NEW.serie_id END;
    previous_series_id := CASE WHEN TG_OP = 'UPDATE' THEN OLD.serie_id ELSE NULL END;
  END IF;

  FOREACH target_series_id IN ARRAY ARRAY[target_series_id, previous_series_id]
  LOOP
    IF target_series_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM series_citas WHERE id = target_series_id)
       AND NOT EXISTS (SELECT 1 FROM serie_cita_dias WHERE serie_id = target_series_id) THEN
      RAISE EXCEPTION 'Toda serie de citas debe tener al menos un día de la semana.';
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;


--
-- Name: prevent_appointments_in_closed_periods(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION prevent_appointments_in_closed_periods() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  appointment_previously_stored BOOLEAN := FALSE;
BEGIN
  IF to_regclass('pg_temp.citas_estado_previo') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM pg_temp.citas_estado_previo
      WHERE id = NEW.id
        AND fecha = NEW.fecha
    ) INTO appointment_previously_stored;
  END IF;

  IF appointment_previously_stored THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM periodos_financieros
    WHERE estado = 'cerrado'
      AND NEW.fecha BETWEEN fecha_inicio AND fecha_fin
  ) THEN
    RAISE EXCEPTION 'No se pueden guardar citas nuevas dentro de un período cerrado.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_citas_closed_period';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: prevent_early_financial_period_closures(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION prevent_early_financial_period_closures() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.estado <> 'cerrado' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.estado = 'cerrado' THEN
    RETURN NEW;
  END IF;

  IF NEW.fecha_fin > (NOW() AT TIME ZONE 'America/Bogota')::date THEN
    RAISE EXCEPTION 'No se puede cerrar un período financiero antes de que termine.'
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_periodos_financieros_close_after_end';
  END IF;

  RETURN NEW;
END;
$$;


--
-- Name: prevent_empty_financial_period_closure(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION prevent_empty_financial_period_closure() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.estado = OLD.estado THEN
    RETURN NULL;
  END IF;

  IF NEW.estado <> 'cerrado' THEN
    RETURN NULL;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM cobros
    WHERE periodo_id = NEW.id
       OR (
         periodo_id IS NULL
         AND fecha BETWEEN NEW.fecha_inicio AND NEW.fecha_fin
       )
  ) OR EXISTS (
    SELECT 1
    FROM otros_gastos
    WHERE periodo_id = NEW.id
       OR (
         periodo_id IS NULL
         AND (
           CASE
             WHEN estado_pago = 'pendiente' THEN fecha_ocurrencia
             ELSE COALESCE(fecha_pago, fecha_ocurrencia)
           END
         ) BETWEEN NEW.fecha_inicio AND NEW.fecha_fin
       )
  ) THEN
    RETURN NULL;
  END IF;

  RAISE EXCEPTION 'No se puede cerrar un período sin ingresos ni gastos. Registra al menos un ingreso o un gasto.'
    USING ERRCODE = '23514',
          CONSTRAINT = 'ck_periodos_financieros_nonempty_close';
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: apartados; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE apartados (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    tipo text NOT NULL,
    valor numeric NOT NULL,
    base text NOT NULL,
    destino text NOT NULL,
    frecuencia text NOT NULL,
    fecha_inicio date,
    primera_aplicacion date,
    fecha_fin date,
    estado text NOT NULL,
    CONSTRAINT apartados_check CHECK (((tipo <> 'porcentaje'::text) OR (valor <= (100)::numeric))),
    CONSTRAINT apartados_estado_check CHECK ((estado = ANY (ARRAY['activa'::text, 'suspendida'::text, 'finalizada'::text]))),
    CONSTRAINT apartados_tipo_check CHECK ((tipo = ANY (ARRAY['porcentaje'::text, 'fijo'::text]))),
    CONSTRAINT apartados_valor_check CHECK ((valor > (0)::numeric)),
    CONSTRAINT ck_apartados_base CHECK ((base = ANY (ARRAY['a'::text, 'b'::text, 'c'::text, 'd'::text]))),
    CONSTRAINT ck_apartados_fechas CHECK ((((primera_aplicacion IS NULL) OR (fecha_inicio IS NULL) OR (primera_aplicacion >= fecha_inicio)) AND ((fecha_fin IS NULL) OR (fecha_fin >= COALESCE(primera_aplicacion, fecha_inicio))))),
    CONSTRAINT ck_apartados_frecuencia CHECK ((frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text]))),
    CONSTRAINT ck_apartados_nombre_con_letras CHECK ((nombre ~ '[[:alpha:]]'::text)),
    CONSTRAINT ck_apartados_valor_tipo_seguro CHECK ((((tipo = 'porcentaje'::text) AND (valor <= (100)::numeric)) OR ((tipo = 'fijo'::text) AND (valor = trunc(valor)) AND (valor <= ('9007199254740991'::bigint)::numeric))))
);


--
-- Name: app_schema_migrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE app_schema_migrations (
    version text NOT NULL,
    applied_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_state_meta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE app_state_meta (
    id smallint NOT NULL,
    revision integer NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    demo_data_version integer DEFAULT 6 NOT NULL,
    state_schema_version integer DEFAULT 14 NOT NULL,
    CONSTRAINT app_state_meta_id_check CHECK ((id = 1)),
    CONSTRAINT app_state_meta_revision_check CHECK ((revision > 0))
);


--
-- Name: application_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE application_settings (
    id smallint NOT NULL,
    tipo_empresa text NOT NULL,
    selector_opcion text NOT NULL,
    selector_fecha_referencia date NOT NULL,
    period_customization_lock text,
    CONSTRAINT application_settings_id_check CHECK ((id = 1)),
    CONSTRAINT ck_application_settings_tipo_empresa CHECK ((tipo_empresa = ANY (ARRAY['PN'::text, 'PJ'::text])))
);


--
-- Name: asignaciones_cobro; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE asignaciones_cobro (
    cobro_id text NOT NULL,
    cita_id text,
    cita_id_snapshot text NOT NULL,
    CONSTRAINT ck_asignaciones_cobro_snapshot CHECK (((cita_id IS NULL) OR (cita_id = cita_id_snapshot)))
);


--
-- Name: auditoria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE auditoria (
    id text NOT NULL,
    sort_order integer NOT NULL,
    fecha_hora text NOT NULL,
    usuario text NOT NULL,
    accion text NOT NULL,
    detalle text NOT NULL,
    anterior text NOT NULL,
    nuevo text NOT NULL,
    CONSTRAINT ck_auditoria_fecha_hora CHECK (((fecha_hora ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} ([01][0-9]|2[0-3]):[0-5][0-9]$'::text) AND (to_char((to_date("left"(fecha_hora, 10), 'YYYY-MM-DD'::text))::timestamp with time zone, 'YYYY-MM-DD'::text) = "left"(fecha_hora, 10))))
);


--
-- Name: auditoria_accesos_admin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE auditoria_accesos_admin (
    id bigint NOT NULL,
    admin_usuario_id integer NOT NULL,
    usuario_objetivo_id integer NOT NULL,
    accion text NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT auditoria_accesos_admin_accion_check CHECK ((accion = ANY (ARRAY['consultar_datos'::text, 'aprobar_usuario'::text, 'bloquear_usuario'::text, 'reactivar_usuario'::text, 'promover_administrador'::text, 'revocar_administrador'::text])))
);


--
-- Name: auditoria_accesos_admin_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE auditoria_accesos_admin ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME auditoria_accesos_admin_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: categorias_gastos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE categorias_gastos (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    frecuencia text NOT NULL,
    tipo text NOT NULL,
    es_personalizada boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_categorias_gastos_frecuencia CHECK ((frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text, 'Ocasional'::text]))),
    CONSTRAINT ck_categorias_gastos_nombre_con_letras CHECK ((nombre ~ '[[:alpha:]]'::text)),
    CONSTRAINT ck_categorias_gastos_tipo CHECK ((tipo = ANY (ARRAY['Trabajo'::text, 'Personal'::text, 'Sin clasificar'::text])))
);


--
-- Name: cita_servicios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE cita_servicios (
    cita_id text NOT NULL,
    servicio_id text,
    servicio_id_snapshot text NOT NULL,
    sort_order integer NOT NULL,
    CONSTRAINT ck_cita_servicios_snapshot CHECK (((servicio_id IS NULL) OR (servicio_id = servicio_id_snapshot)))
);


--
-- Name: citas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE citas (
    id text NOT NULL,
    sort_order integer NOT NULL,
    paciente_id text NOT NULL,
    serie_id text,
    fecha date NOT NULL,
    inicio time without time zone NOT NULL,
    fin time without time zone,
    lugar text NOT NULL,
    valor bigint NOT NULL,
    estado text NOT NULL,
    nota text NOT NULL,
    CONSTRAINT citas_check CHECK (((fin IS NULL) OR (fin > inicio))),
    CONSTRAINT citas_valor_check CHECK ((valor >= 0)),
    CONSTRAINT ck_citas_estado CHECK ((estado = ANY (ARRAY['programada'::text, 'confirmada'::text, 'realizada'::text, 'cancelada'::text, 'no_asistio'::text]))),
    CONSTRAINT ck_citas_valor_seguro CHECK ((valor <= '9007199254740991'::bigint))
);


--
-- Name: cobros; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE cobros (
    id text NOT NULL,
    sort_order integer NOT NULL,
    periodo_id text,
    cobro_origen_id text,
    fecha date NOT NULL,
    monto bigint NOT NULL,
    medio text NOT NULL,
    pagador text NOT NULL,
    nota text NOT NULL,
    origen text,
    fuente_ingreso_id text,
    concepto text DEFAULT ''::text NOT NULL,
    CONSTRAINT ck_cobros_manual_fuente CHECK (((origen <> 'manual'::text) OR (fuente_ingreso_id IS NOT NULL))),
    CONSTRAINT ck_cobros_monto_seguro CHECK (((monto >= '-9007199254740991'::bigint) AND (monto <= '9007199254740991'::bigint))),
    CONSTRAINT ck_cobros_origen CHECK (((origen IS NULL) OR (origen = ANY (ARRAY['cita'::text, 'manual'::text])))),
    CONSTRAINT ck_cobros_refund_direction CHECK ((((monto < 0) AND (cobro_origen_id IS NOT NULL)) OR ((monto > 0) AND (cobro_origen_id IS NULL))))
);


--
-- Name: configuraciones_apartado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE configuraciones_apartado (
    id text NOT NULL,
    apartado_id text NOT NULL,
    sort_order integer NOT NULL,
    fecha_efectiva date,
    tipo text,
    valor numeric,
    frecuencia text,
    estado text,
    fecha_inicio date,
    primera_aplicacion date,
    fecha_fin date,
    base text,
    destino text,
    CONSTRAINT ck_configuraciones_apartado_base CHECK (((base IS NULL) OR (base = ANY (ARRAY['a'::text, 'b'::text, 'c'::text, 'd'::text])))),
    CONSTRAINT ck_configuraciones_apartado_estado CHECK (((estado IS NULL) OR (estado = ANY (ARRAY['activa'::text, 'suspendida'::text, 'finalizada'::text])))),
    CONSTRAINT ck_configuraciones_apartado_fechas CHECK ((((primera_aplicacion IS NULL) OR (fecha_inicio IS NULL) OR (primera_aplicacion >= fecha_inicio)) AND ((fecha_fin IS NULL) OR (fecha_fin >= COALESCE(primera_aplicacion, fecha_inicio))))),
    CONSTRAINT ck_configuraciones_apartado_frecuencia CHECK (((frecuencia IS NULL) OR (frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text])))),
    CONSTRAINT ck_configuraciones_apartado_obligatorias CHECK (((fecha_efectiva IS NOT NULL) AND (tipo IS NOT NULL) AND (valor IS NOT NULL))),
    CONSTRAINT ck_configuraciones_apartado_valor_seguro CHECK (((valor IS NULL) OR ((tipo IS NOT NULL) AND (((tipo = 'porcentaje'::text) AND (valor <= (100)::numeric)) OR ((tipo = 'fijo'::text) AND (valor = trunc(valor)) AND (valor <= ('9007199254740991'::bigint)::numeric)))))),
    CONSTRAINT configuraciones_apartado_check CHECK (((tipo <> 'porcentaje'::text) OR (valor <= (100)::numeric))),
    CONSTRAINT configuraciones_apartado_tipo_check CHECK (((tipo IS NULL) OR (tipo = ANY (ARRAY['porcentaje'::text, 'fijo'::text])))),
    CONSTRAINT configuraciones_apartado_valor_check CHECK (((valor IS NULL) OR (valor > (0)::numeric)))
);


--
-- Name: deducciones_apartado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE deducciones_apartado (
    id text NOT NULL,
    apartado_id text NOT NULL,
    sort_order integer NOT NULL,
    estado text,
    frecuencia text,
    inicio date NOT NULL,
    fin date NOT NULL,
    fecha_calculo date,
    porcentaje numeric,
    tipo text,
    valor_configurado numeric,
    ingresos bigint,
    gastos bigint,
    ganancia_neta bigint,
    monto bigint NOT NULL,
    ganancia_real bigint,
    configuracion_version_id text,
    configuracion_es_base boolean DEFAULT false NOT NULL,
    movimientos_cobros integer,
    movimientos_gastos integer,
    CONSTRAINT ck_deducciones_apartado_estado CHECK (((estado IS NULL) OR (estado = ANY (ARRAY['definitivo'::text, 'pendiente'::text, 'cerrado'::text])))),
    CONSTRAINT ck_deducciones_apartado_frecuencia CHECK (((frecuencia IS NULL) OR (frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text])))),
    CONSTRAINT ck_deducciones_apartado_monto_calculado CHECK (((tipo IS NULL) OR ((tipo = 'porcentaje'::text) AND ((porcentaje IS NULL) OR (ganancia_neta IS NULL) OR ((monto)::numeric = round(((GREATEST((ganancia_neta)::numeric, (0)::numeric) * porcentaje) / (100)::numeric))))) OR ((tipo = 'fijo'::text) AND ((valor_configurado IS NULL) OR ((monto)::numeric = round(valor_configurado)))))),
    CONSTRAINT ck_deducciones_apartado_montos_seguros CHECK ((((ingresos IS NULL) OR ((ingresos >= '-9007199254740991'::bigint) AND (ingresos <= '9007199254740991'::bigint))) AND ((gastos IS NULL) OR ((gastos >= '-9007199254740991'::bigint) AND (gastos <= '9007199254740991'::bigint))) AND ((ganancia_neta IS NULL) OR ((ganancia_neta >= '-9007199254740991'::bigint) AND (ganancia_neta <= '9007199254740991'::bigint))) AND (monto <= '9007199254740991'::bigint) AND ((ganancia_real IS NULL) OR ((ganancia_real >= '-9007199254740991'::bigint) AND (ganancia_real <= '9007199254740991'::bigint))))),
    CONSTRAINT ck_deducciones_apartado_tipo CHECK (((tipo IS NULL) OR (tipo = ANY (ARRAY['porcentaje'::text, 'fijo'::text])))),
    CONSTRAINT ck_deducciones_apartado_valor_configurado_seguro CHECK (((valor_configurado IS NULL) OR ((valor_configurado >= (0)::numeric) AND (valor_configurado <= ('9007199254740991'::bigint)::numeric)))),
    CONSTRAINT ck_deducciones_configuracion_source CHECK (((NOT configuracion_es_base) OR (configuracion_version_id IS NULL))),
    CONSTRAINT deducciones_apartado_check CHECK ((inicio <= fin)),
    CONSTRAINT deducciones_apartado_monto_check CHECK ((monto >= 0)),
    CONSTRAINT deducciones_apartado_porcentaje_check CHECK (((porcentaje IS NULL) OR ((porcentaje >= (0)::numeric) AND (porcentaje <= (100)::numeric))))
);


--
-- Name: enlaces_configuracion_admin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE enlaces_configuracion_admin (
    id smallint NOT NULL,
    token_hash text NOT NULL,
    expira_en timestamp with time zone NOT NULL,
    consumido_en timestamp with time zone,
    consumido_por_usuario_id bigint,
    CONSTRAINT enlaces_configuracion_admin_id_check CHECK ((id = 1)),
    CONSTRAINT enlaces_configuracion_admin_token_hash_check CHECK ((token_hash ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: entregas_apartado; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE entregas_apartado (
    id text NOT NULL,
    apartado_id text NOT NULL,
    sort_order integer NOT NULL,
    fecha date NOT NULL,
    monto bigint NOT NULL,
    periodo_id text,
    nombre_regla_snapshot text NOT NULL,
    CONSTRAINT ck_entregas_apartado_monto_seguro CHECK ((monto <= '9007199254740991'::bigint)),
    CONSTRAINT entregas_apartado_monto_check CHECK ((monto > 0))
);


--
-- Name: formulas_gasto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE formulas_gasto (
    gasto_id text NOT NULL,
    version smallint NOT NULL,
    expresion text NOT NULL,
    CONSTRAINT formulas_gasto_expresion_check CHECK ((length(btrim(expresion)) > 0)),
    CONSTRAINT formulas_gasto_version_check CHECK ((version = 1))
);


--
-- Name: fuentes_ingresos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE fuentes_ingresos (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    color text NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone NOT NULL,
    CONSTRAINT fuentes_ingresos_color_check CHECK ((color ~ '^#[0-9A-Fa-f]{6}$'::text))
);


--
-- Name: gastos_recurrentes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE gastos_recurrentes (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    descripcion text DEFAULT ''::text NOT NULL,
    categoria_id text NOT NULL,
    frecuencia text NOT NULL,
    intervalo smallint DEFAULT 1 NOT NULL,
    valor_establecido bigint NOT NULL,
    tipo_importe text DEFAULT 'fijo'::text NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_fin date,
    estado text DEFAULT 'activa'::text NOT NULL,
    periodo_id text,
    CONSTRAINT gastos_recurrentes_check CHECK (((fecha_fin IS NULL) OR (fecha_fin >= fecha_inicio))),
    CONSTRAINT gastos_recurrentes_estado_check CHECK ((estado = ANY (ARRAY['activa'::text, 'suspendida'::text, 'finalizada'::text]))),
    CONSTRAINT gastos_recurrentes_frecuencia_check CHECK ((frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text]))),
    CONSTRAINT gastos_recurrentes_intervalo_check CHECK (((intervalo >= 1) AND (intervalo <= 365))),
    CONSTRAINT gastos_recurrentes_nombre_check CHECK ((length(btrim(nombre)) > 0)),
    CONSTRAINT gastos_recurrentes_tipo_importe_check CHECK ((tipo_importe = ANY (ARRAY['fijo'::text, 'variable'::text]))),
    CONSTRAINT gastos_recurrentes_valor_establecido_check CHECK ((valor_establecido > 0))
);


--
-- Name: gastos_recurrentes_ocurrencias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE gastos_recurrentes_ocurrencias (
    gasto_recurrente_id text NOT NULL,
    fecha date NOT NULL,
    gasto_id text,
    omitida boolean DEFAULT false NOT NULL,
    CONSTRAINT gastos_recurrentes_ocurrencias_check CHECK (((NOT omitida) OR (gasto_id IS NULL)))
);


--
-- Name: google_calendar_connections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE google_calendar_connections (
    id smallint NOT NULL,
    google_email text NOT NULL,
    encrypted_refresh_token text NOT NULL,
    scope text NOT NULL,
    connected_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT google_calendar_connections_id_check CHECK ((id = 1))
);


--
-- Name: google_calendar_sync_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE google_calendar_sync_queue (
    appointment_id text NOT NULL,
    google_event_id text NOT NULL,
    operation text NOT NULL,
    payload jsonb,
    status text DEFAULT 'pending'::text NOT NULL,
    generation integer DEFAULT 1 NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    locked_until timestamp with time zone,
    last_error text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT google_calendar_sync_queue_attempt_count_check CHECK ((attempt_count >= 0)),
    CONSTRAINT google_calendar_sync_queue_check CHECK ((((operation = 'upsert'::text) AND (jsonb_typeof(payload) = 'object'::text)) OR ((operation = 'delete'::text) AND (payload IS NULL)))),
    CONSTRAINT google_calendar_sync_queue_generation_check CHECK ((generation > 0)),
    CONSTRAINT google_calendar_sync_queue_google_event_id_check CHECK ((google_event_id ~ '^[0-9a-f]{32}$'::text)),
    CONSTRAINT google_calendar_sync_queue_operation_check CHECK ((operation = ANY (ARRAY['upsert'::text, 'delete'::text]))),
    CONSTRAINT google_calendar_sync_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'failed'::text, 'synced'::text])))
);


--
-- Name: onboarding_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE onboarding_progress (
    user_id integer NOT NULL,
    role text NOT NULL,
    progress jsonb NOT NULL,
    revision integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT onboarding_progress_revision_check CHECK ((revision > 0)),
    CONSTRAINT onboarding_progress_role_check CHECK ((role = ANY (ARRAY['usuario'::text, 'admin'::text, 'super_admin'::text])))
);


--
-- Name: opciones_periodo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE opciones_periodo (
    codigo text NOT NULL,
    etiqueta text NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT opciones_periodo_orden_check CHECK ((orden > 0))
);


--
-- Name: otros_gastos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE otros_gastos (
    id text NOT NULL,
    sort_order integer NOT NULL,
    periodo_id text,
    categoria_id text NOT NULL,
    frecuencia text NOT NULL,
    fecha_ocurrencia date NOT NULL,
    fecha_pago date,
    estado_pago text NOT NULL,
    valor bigint NOT NULL,
    nota text NOT NULL,
    CONSTRAINT ck_otros_gastos_fecha_pendiente CHECK (((estado_pago <> 'pendiente'::text) OR (fecha_pago IS NULL))),
    CONSTRAINT ck_otros_gastos_frecuencia CHECK ((frecuencia = ANY (ARRAY['Diario'::text, 'Semanal'::text, 'Quincenal'::text, 'Mensual'::text, 'Trimestral'::text, 'Semestral'::text, 'Anual'::text, 'Ocasional'::text]))),
    CONSTRAINT ck_otros_gastos_valor_seguro CHECK ((valor <= '9007199254740991'::bigint)),
    CONSTRAINT otros_gastos_check CHECK (((estado_pago <> 'pagado'::text) OR (fecha_pago IS NOT NULL))),
    CONSTRAINT otros_gastos_estado_pago_check CHECK ((estado_pago = ANY (ARRAY['pagado'::text, 'pendiente'::text]))),
    CONSTRAINT otros_gastos_valor_check CHECK ((valor > 0))
);


--
-- Name: paciente_servicios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE paciente_servicios (
    paciente_id text NOT NULL,
    servicio_id text NOT NULL,
    sort_order integer NOT NULL
);


--
-- Name: pacientes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE pacientes (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    iniciales text NOT NULL,
    telefono text NOT NULL,
    pagador text NOT NULL,
    direccion text NOT NULL,
    nota text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    fecha_autorizacion date,
    CONSTRAINT ck_pacientes_nombre CHECK (((nombre ~ '[[:alpha:]]'::text) AND (nombre !~ '[[:digit:]]'::text))),
    CONSTRAINT ck_pacientes_telefono CHECK (((telefono = ANY (ARRAY[''::text, 'Sin registrar'::text])) OR ((telefono ~ '^\+?[0-9 ().-]+$'::text) AND (POSITION(('+'::text) IN (SUBSTRING(telefono FROM 2))) = 0) AND ((length(regexp_replace(telefono, '[ ().+-]'::text, ''::text, 'g'::text)) >= 7) AND (length(regexp_replace(telefono, '[ ().+-]'::text, ''::text, 'g'::text)) <= 15)))))
);


--
-- Name: period_customization_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE period_customization_snapshots (
    id smallint NOT NULL,
    period_option text NOT NULL,
    selector_fecha_referencia date NOT NULL,
    period_mode text NOT NULL,
    period_interval smallint NOT NULL,
    period_anchor_date date,
    period_custom_start date,
    period_custom_end date,
    has_period_option_adjustment boolean DEFAULT false NOT NULL,
    CONSTRAINT period_customization_snapshots_check CHECK ((((period_mode = 'calendario'::text) AND (period_anchor_date IS NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'anclado'::text) AND (period_anchor_date IS NOT NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'rango'::text) AND (period_custom_start IS NOT NULL) AND (period_custom_end IS NOT NULL) AND (period_custom_start <= period_custom_end)))),
    CONSTRAINT period_customization_snapshots_id_check CHECK ((id = 1)),
    CONSTRAINT period_customization_snapshots_period_interval_check CHECK (((period_interval >= 1) AND (period_interval <= 32767))),
    CONSTRAINT period_customization_snapshots_period_mode_check CHECK ((period_mode = ANY (ARRAY['calendario'::text, 'anclado'::text, 'rango'::text])))
);


--
-- Name: periodicidad_period_configurations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE periodicidad_period_configurations (
    module_key text NOT NULL,
    period_option text NOT NULL,
    period_mode text NOT NULL,
    period_interval smallint NOT NULL,
    period_anchor_date date,
    period_custom_start date,
    period_custom_end date,
    CONSTRAINT periodicidad_period_configurations_check CHECK ((((period_mode = 'calendario'::text) AND (period_anchor_date IS NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'anclado'::text) AND (period_anchor_date IS NOT NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'rango'::text) AND (period_custom_start IS NOT NULL) AND (period_custom_end IS NOT NULL) AND (period_custom_start <= period_custom_end)))),
    CONSTRAINT periodicidad_period_configurations_period_interval_check CHECK (((period_interval >= 1) AND (period_interval <= 32767))),
    CONSTRAINT periodicidad_period_configurations_period_mode_check CHECK ((period_mode = ANY (ARRAY['calendario'::text, 'anclado'::text, 'rango'::text])))
);


--
-- Name: periodicidades; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE periodicidades (
    module_key text NOT NULL,
    nombre text NOT NULL,
    opcion text NOT NULL,
    estado text NOT NULL,
    es_legal_mixta boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_periodicidades_estado CHECK ((estado = ANY (ARRAY['activa'::text, 'suspendida'::text, 'finalizada'::text]))),
    CONSTRAINT ck_periodicidades_module_key CHECK ((module_key = ANY (ARRAY['ingresos'::text, 'gastos'::text, 'apartados'::text, 'resumen'::text, 'obligaciones'::text])))
);


--
-- Name: periodos_financieros; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE periodos_financieros (
    id text NOT NULL,
    opcion text NOT NULL,
    etiqueta text NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_fin date NOT NULL,
    estado text NOT NULL,
    cerrado_en timestamp with time zone,
    CONSTRAINT periodos_financieros_check CHECK ((fecha_inicio <= fecha_fin)),
    CONSTRAINT periodos_financieros_check1 CHECK ((((estado = 'abierto'::text) AND (cerrado_en IS NULL)) OR ((estado = 'cerrado'::text) AND (cerrado_en IS NOT NULL)))),
    CONSTRAINT periodos_financieros_estado_check CHECK ((estado = ANY (ARRAY['abierto'::text, 'cerrado'::text])))
);


--
-- Name: selector_period_configurations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE selector_period_configurations (
    period_option text NOT NULL,
    period_mode text NOT NULL,
    period_interval smallint NOT NULL,
    period_anchor_date date,
    period_custom_start date,
    period_custom_end date,
    CONSTRAINT selector_period_configurations_check CHECK ((((period_mode = 'calendario'::text) AND (period_anchor_date IS NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'anclado'::text) AND (period_anchor_date IS NOT NULL) AND (period_custom_start IS NULL) AND (period_custom_end IS NULL)) OR ((period_mode = 'rango'::text) AND (period_custom_start IS NOT NULL) AND (period_custom_end IS NOT NULL) AND (period_custom_start <= period_custom_end)))),
    CONSTRAINT selector_period_configurations_period_interval_check CHECK (((period_interval >= 1) AND (period_interval <= 32767))),
    CONSTRAINT selector_period_configurations_period_mode_check CHECK ((period_mode = ANY (ARRAY['calendario'::text, 'anclado'::text, 'rango'::text])))
);


--
-- Name: serie_cita_dias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE serie_cita_dias (
    serie_id text NOT NULL,
    dia_semana smallint NOT NULL,
    CONSTRAINT serie_cita_dias_dia_semana_check CHECK (((dia_semana >= 0) AND (dia_semana <= 6)))
);


--
-- Name: series_citas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE series_citas (
    id text NOT NULL,
    fecha_inicio date NOT NULL,
    frecuencia_semanas smallint NOT NULL,
    fin_tipo text NOT NULL,
    fin_cantidad smallint,
    fin_fecha date,
    CONSTRAINT ck_series_citas_finalizacion CHECK ((((fin_tipo = 'cantidad'::text) AND ((fin_cantidad >= 2) AND (fin_cantidad <= 365)) AND (fin_fecha IS NULL)) OR ((fin_tipo = 'fecha'::text) AND (fin_cantidad IS NULL) AND (fin_fecha >= fecha_inicio)))),
    CONSTRAINT ck_series_citas_frecuencia CHECK (((frecuencia_semanas >= 1) AND (frecuencia_semanas <= 4))),
    CONSTRAINT series_citas_fin_tipo_check CHECK ((fin_tipo = ANY (ARRAY['cantidad'::text, 'fecha'::text])))
);


--
-- Name: servicios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE servicios (
    id text NOT NULL,
    sort_order integer NOT NULL,
    nombre text NOT NULL,
    duracion_min integer NOT NULL,
    valor bigint NOT NULL,
    recargo_domicilio bigint DEFAULT 0 NOT NULL,
    lugar text NOT NULL,
    CONSTRAINT ck_servicios_nombre_con_letras CHECK ((nombre ~ '[[:alpha:]]'::text)),
    CONSTRAINT ck_servicios_recargo_seguro CHECK ((recargo_domicilio <= '9007199254740991'::bigint)),
    CONSTRAINT ck_servicios_valor_seguro CHECK ((valor <= '9007199254740991'::bigint)),
    CONSTRAINT servicios_duracion_min_check CHECK (((duracion_min > 0) AND (duracion_min < 1440))),
    CONSTRAINT servicios_recargo_domicilio_check CHECK ((recargo_domicilio >= 0)),
    CONSTRAINT servicios_valor_check CHECK ((valor > 0))
);


--
-- Name: sesiones_autenticacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE sesiones_autenticacion (
    token_hash text NOT NULL,
    csrf_token text NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    expira_en timestamp with time zone NOT NULL,
    tab_id_hash text,
    usuario_id integer NOT NULL,
    CONSTRAINT ck_sesiones_autenticacion_csrf CHECK ((csrf_token ~ '^[A-Za-z0-9_-]{43}$'::text)),
    CONSTRAINT ck_sesiones_autenticacion_expiracion CHECK ((expira_en > creado_en)),
    CONSTRAINT ck_sesiones_autenticacion_tab_id_hash CHECK (((tab_id_hash IS NULL) OR (tab_id_hash ~ '^[a-f0-9]{64}$'::text))),
    CONSTRAINT sesiones_autenticacion_token_hash_check CHECK ((token_hash ~ '^[a-f0-9]{64}$'::text))
);


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE usuarios (
    id integer NOT NULL,
    correo_google text NOT NULL,
    nombre text NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    google_sub text,
    rol text DEFAULT 'usuario'::text NOT NULL,
    estado_acceso text DEFAULT 'activo'::text NOT NULL,
    CONSTRAINT usuarios_correo_google_check CHECK ((correo_google ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'::text)),
    CONSTRAINT usuarios_estado_acceso_check CHECK ((estado_acceso = ANY (ARRAY['pendiente'::text, 'activo'::text, 'bloqueado'::text]))),
    CONSTRAINT usuarios_nombre_check CHECK ((btrim(nombre) <> ''::text)),
    CONSTRAINT usuarios_rol_check CHECK ((rol = ANY (ARRAY['usuario'::text, 'admin'::text, 'super_admin'::text])))
);


--
-- Name: usuarios_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE usuarios ALTER COLUMN id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME usuarios_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: variables_formula_gasto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE variables_formula_gasto (
    gasto_id text NOT NULL,
    nombre text NOT NULL,
    valor numeric NOT NULL,
    CONSTRAINT variables_formula_gasto_nombre_check CHECK ((nombre ~ '^[A-Za-z_][A-Za-z0-9_]*$'::text)),
    CONSTRAINT variables_formula_gasto_valor_check CHECK ((valor >= (0)::numeric))
);


--
-- Name: apartados apartados_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY apartados
    ADD CONSTRAINT apartados_pkey PRIMARY KEY (id);


--
-- Name: apartados apartados_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY apartados
    ADD CONSTRAINT apartados_sort_order_key UNIQUE (sort_order);


--
-- Name: app_schema_migrations app_schema_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY app_schema_migrations
    ADD CONSTRAINT app_schema_migrations_pkey PRIMARY KEY (version);


--
-- Name: app_state_meta app_state_meta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY app_state_meta
    ADD CONSTRAINT app_state_meta_pkey PRIMARY KEY (id);


--
-- Name: application_settings application_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY application_settings
    ADD CONSTRAINT application_settings_pkey PRIMARY KEY (id);


--
-- Name: asignaciones_cobro asignaciones_cobro_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY asignaciones_cobro
    ADD CONSTRAINT asignaciones_cobro_pkey PRIMARY KEY (cobro_id);


--
-- Name: auditoria_accesos_admin auditoria_accesos_admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY auditoria_accesos_admin
    ADD CONSTRAINT auditoria_accesos_admin_pkey PRIMARY KEY (id);


--
-- Name: auditoria auditoria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id);


--
-- Name: auditoria auditoria_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY auditoria
    ADD CONSTRAINT auditoria_sort_order_key UNIQUE (sort_order);


--
-- Name: categorias_gastos categorias_gastos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY categorias_gastos
    ADD CONSTRAINT categorias_gastos_pkey PRIMARY KEY (id);


--
-- Name: categorias_gastos categorias_gastos_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY categorias_gastos
    ADD CONSTRAINT categorias_gastos_sort_order_key UNIQUE (sort_order);


--
-- Name: cita_servicios cita_servicios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cita_servicios
    ADD CONSTRAINT cita_servicios_pkey PRIMARY KEY (cita_id, sort_order);


--
-- Name: citas citas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY citas
    ADD CONSTRAINT citas_pkey PRIMARY KEY (id);


--
-- Name: citas citas_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY citas
    ADD CONSTRAINT citas_sort_order_key UNIQUE (sort_order);


--
-- Name: cobros cobros_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cobros
    ADD CONSTRAINT cobros_pkey PRIMARY KEY (id);


--
-- Name: cobros cobros_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cobros
    ADD CONSTRAINT cobros_sort_order_key UNIQUE (sort_order);


--
-- Name: configuraciones_apartado configuraciones_apartado_apartado_id_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY configuraciones_apartado
    ADD CONSTRAINT configuraciones_apartado_apartado_id_sort_order_key UNIQUE (apartado_id, sort_order);


--
-- Name: configuraciones_apartado configuraciones_apartado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY configuraciones_apartado
    ADD CONSTRAINT configuraciones_apartado_pkey PRIMARY KEY (id);


--
-- Name: deducciones_apartado deducciones_apartado_apartado_id_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY deducciones_apartado
    ADD CONSTRAINT deducciones_apartado_apartado_id_sort_order_key UNIQUE (apartado_id, sort_order);


--
-- Name: deducciones_apartado deducciones_apartado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY deducciones_apartado
    ADD CONSTRAINT deducciones_apartado_pkey PRIMARY KEY (id);


--
-- Name: enlaces_configuracion_admin enlaces_configuracion_admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY enlaces_configuracion_admin
    ADD CONSTRAINT enlaces_configuracion_admin_pkey PRIMARY KEY (id);


--
-- Name: entregas_apartado entregas_apartado_apartado_id_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY entregas_apartado
    ADD CONSTRAINT entregas_apartado_apartado_id_sort_order_key UNIQUE (apartado_id, sort_order);


--
-- Name: entregas_apartado entregas_apartado_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY entregas_apartado
    ADD CONSTRAINT entregas_apartado_pkey PRIMARY KEY (id);


--
-- Name: periodos_financieros ex_periodos_financieros_no_overlap_closed; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodos_financieros
    ADD CONSTRAINT ex_periodos_financieros_no_overlap_closed EXCLUDE USING gist (daterange(fecha_inicio, fecha_fin, '[]'::text) WITH &&) WHERE ((estado = 'cerrado'::text));


--
-- Name: formulas_gasto formulas_gasto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY formulas_gasto
    ADD CONSTRAINT formulas_gasto_pkey PRIMARY KEY (gasto_id);


--
-- Name: fuentes_ingresos fuentes_ingresos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY fuentes_ingresos
    ADD CONSTRAINT fuentes_ingresos_pkey PRIMARY KEY (id);


--
-- Name: fuentes_ingresos fuentes_ingresos_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY fuentes_ingresos
    ADD CONSTRAINT fuentes_ingresos_sort_order_key UNIQUE (sort_order);


--
-- Name: gastos_recurrentes_ocurrencias gastos_recurrentes_ocurrencias_gasto_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes_ocurrencias
    ADD CONSTRAINT gastos_recurrentes_ocurrencias_gasto_id_key UNIQUE (gasto_id);


--
-- Name: gastos_recurrentes_ocurrencias gastos_recurrentes_ocurrencias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes_ocurrencias
    ADD CONSTRAINT gastos_recurrentes_ocurrencias_pkey PRIMARY KEY (gasto_recurrente_id, fecha);


--
-- Name: gastos_recurrentes gastos_recurrentes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes
    ADD CONSTRAINT gastos_recurrentes_pkey PRIMARY KEY (id);


--
-- Name: gastos_recurrentes gastos_recurrentes_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes
    ADD CONSTRAINT gastos_recurrentes_sort_order_key UNIQUE (sort_order);


--
-- Name: google_calendar_connections google_calendar_connections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY google_calendar_connections
    ADD CONSTRAINT google_calendar_connections_pkey PRIMARY KEY (id);


--
-- Name: google_calendar_sync_queue google_calendar_sync_queue_google_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY google_calendar_sync_queue
    ADD CONSTRAINT google_calendar_sync_queue_google_event_id_key UNIQUE (google_event_id);


--
-- Name: google_calendar_sync_queue google_calendar_sync_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY google_calendar_sync_queue
    ADD CONSTRAINT google_calendar_sync_queue_pkey PRIMARY KEY (appointment_id);


--
-- Name: onboarding_progress onboarding_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY onboarding_progress
    ADD CONSTRAINT onboarding_progress_pkey PRIMARY KEY (user_id, role);


--
-- Name: opciones_periodo opciones_periodo_etiqueta_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY opciones_periodo
    ADD CONSTRAINT opciones_periodo_etiqueta_key UNIQUE (etiqueta);


--
-- Name: opciones_periodo opciones_periodo_orden_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY opciones_periodo
    ADD CONSTRAINT opciones_periodo_orden_key UNIQUE (orden);


--
-- Name: opciones_periodo opciones_periodo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY opciones_periodo
    ADD CONSTRAINT opciones_periodo_pkey PRIMARY KEY (codigo);


--
-- Name: otros_gastos otros_gastos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY otros_gastos
    ADD CONSTRAINT otros_gastos_pkey PRIMARY KEY (id);


--
-- Name: otros_gastos otros_gastos_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY otros_gastos
    ADD CONSTRAINT otros_gastos_sort_order_key UNIQUE (sort_order);


--
-- Name: paciente_servicios paciente_servicios_paciente_id_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY paciente_servicios
    ADD CONSTRAINT paciente_servicios_paciente_id_sort_order_key UNIQUE (paciente_id, sort_order);


--
-- Name: paciente_servicios paciente_servicios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY paciente_servicios
    ADD CONSTRAINT paciente_servicios_pkey PRIMARY KEY (paciente_id, servicio_id);


--
-- Name: pacientes pacientes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY pacientes
    ADD CONSTRAINT pacientes_pkey PRIMARY KEY (id);


--
-- Name: pacientes pacientes_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY pacientes
    ADD CONSTRAINT pacientes_sort_order_key UNIQUE (sort_order);


--
-- Name: period_customization_snapshots period_customization_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY period_customization_snapshots
    ADD CONSTRAINT period_customization_snapshots_pkey PRIMARY KEY (id);


--
-- Name: periodicidad_period_configurations periodicidad_period_configurations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidad_period_configurations
    ADD CONSTRAINT periodicidad_period_configurations_pkey PRIMARY KEY (module_key, period_option);


--
-- Name: periodicidades periodicidades_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidades
    ADD CONSTRAINT periodicidades_pkey PRIMARY KEY (module_key);


--
-- Name: periodos_financieros periodos_financieros_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodos_financieros
    ADD CONSTRAINT periodos_financieros_pkey PRIMARY KEY (id);


--
-- Name: selector_period_configurations selector_period_configurations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY selector_period_configurations
    ADD CONSTRAINT selector_period_configurations_pkey PRIMARY KEY (period_option);


--
-- Name: serie_cita_dias serie_cita_dias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY serie_cita_dias
    ADD CONSTRAINT serie_cita_dias_pkey PRIMARY KEY (serie_id, dia_semana);


--
-- Name: series_citas series_citas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY series_citas
    ADD CONSTRAINT series_citas_pkey PRIMARY KEY (id);


--
-- Name: servicios servicios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY servicios
    ADD CONSTRAINT servicios_pkey PRIMARY KEY (id);


--
-- Name: servicios servicios_sort_order_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY servicios
    ADD CONSTRAINT servicios_sort_order_key UNIQUE (sort_order);


--
-- Name: sesiones_autenticacion sesiones_autenticacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY sesiones_autenticacion
    ADD CONSTRAINT sesiones_autenticacion_pkey PRIMARY KEY (token_hash);


--
-- Name: cita_servicios uq_cita_servicios_snapshot; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cita_servicios
    ADD CONSTRAINT uq_cita_servicios_snapshot UNIQUE (cita_id, servicio_id_snapshot);


--
-- Name: configuraciones_apartado uq_configuraciones_apartado_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY configuraciones_apartado
    ADD CONSTRAINT uq_configuraciones_apartado_id UNIQUE (apartado_id, id);


--
-- Name: usuarios usuarios_correo_google_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT usuarios_correo_google_key UNIQUE (correo_google);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- Name: variables_formula_gasto variables_formula_gasto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY variables_formula_gasto
    ADD CONSTRAINT variables_formula_gasto_pkey PRIMARY KEY (gasto_id, nombre);


--
-- Name: idx_asignaciones_cobro_cita; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asignaciones_cobro_cita ON asignaciones_cobro USING btree (cita_id);


--
-- Name: idx_asignaciones_cobro_snapshot; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asignaciones_cobro_snapshot ON asignaciones_cobro USING btree (cita_id_snapshot);


--
-- Name: idx_auditoria_accesos_admin_objetivo_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auditoria_accesos_admin_objetivo_fecha ON auditoria_accesos_admin USING btree (usuario_objetivo_id, creado_en DESC);


--
-- Name: idx_categorias_gastos_nombre; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_categorias_gastos_nombre ON categorias_gastos USING btree (nombre);


--
-- Name: idx_cita_servicios_servicio; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cita_servicios_servicio ON cita_servicios USING btree (servicio_id);


--
-- Name: idx_citas_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_citas_fecha ON citas USING btree (fecha);


--
-- Name: idx_citas_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_citas_paciente ON citas USING btree (paciente_id);


--
-- Name: idx_citas_serie; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_citas_serie ON citas USING btree (serie_id);


--
-- Name: idx_cobros_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cobros_fecha ON cobros USING btree (fecha);


--
-- Name: idx_cobros_fuente_ingreso; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cobros_fuente_ingreso ON cobros USING btree (fuente_ingreso_id);


--
-- Name: idx_cobros_origen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cobros_origen ON cobros USING btree (cobro_origen_id);


--
-- Name: idx_cobros_periodo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cobros_periodo ON cobros USING btree (periodo_id);


--
-- Name: idx_deducciones_configuracion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_deducciones_configuracion ON deducciones_apartado USING btree (apartado_id, configuracion_version_id);


--
-- Name: idx_entregas_apartado_periodo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_entregas_apartado_periodo ON entregas_apartado USING btree (periodo_id);


--
-- Name: idx_gastos_recurrentes_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_gastos_recurrentes_categoria ON gastos_recurrentes USING btree (categoria_id);


--
-- Name: idx_google_calendar_sync_locked; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_google_calendar_sync_locked ON google_calendar_sync_queue USING btree (locked_until) WHERE (status = 'processing'::text);


--
-- Name: idx_google_calendar_sync_ready; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_google_calendar_sync_ready ON google_calendar_sync_queue USING btree (next_attempt_at, updated_at) WHERE (status = ANY (ARRAY['pending'::text, 'failed'::text]));


--
-- Name: idx_onboarding_progress_updated; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_onboarding_progress_updated ON onboarding_progress USING btree (updated_at DESC);


--
-- Name: idx_otros_gastos_categoria; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otros_gastos_categoria ON otros_gastos USING btree (categoria_id);


--
-- Name: idx_otros_gastos_fecha_ocurrencia; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otros_gastos_fecha_ocurrencia ON otros_gastos USING btree (fecha_ocurrencia);


--
-- Name: idx_otros_gastos_fecha_pago; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otros_gastos_fecha_pago ON otros_gastos USING btree (fecha_pago);


--
-- Name: idx_otros_gastos_periodo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_otros_gastos_periodo ON otros_gastos USING btree (periodo_id);


--
-- Name: idx_paciente_servicios_servicio; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_paciente_servicios_servicio ON paciente_servicios USING btree (servicio_id);


--
-- Name: idx_sesiones_autenticacion_expira; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_autenticacion_expira ON sesiones_autenticacion USING btree (expira_en);


--
-- Name: idx_usuarios_estado_acceso; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuarios_estado_acceso ON usuarios USING btree (estado_acceso, id);


--
-- Name: uq_categorias_gastos_nombre_normalizado; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_categorias_gastos_nombre_normalizado ON categorias_gastos USING btree (lower(regexp_replace(NORMALIZE(nombre, NFKC), '^[[:space:]]+|[[:space:]]+$'::text, ''::text, 'g'::text)));


--
-- Name: uq_fuentes_ingresos_nombre_normalizado; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_fuentes_ingresos_nombre_normalizado ON fuentes_ingresos USING btree (lower(regexp_replace(NORMALIZE(nombre, NFKC), '^[[:space:]]+|[[:space:]]+$'::text, ''::text, 'g'::text)));


--
-- Name: uq_sesiones_autenticacion_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_sesiones_autenticacion_usuario ON sesiones_autenticacion USING btree (usuario_id);


--
-- Name: uq_usuarios_correo_google_normalizado; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuarios_correo_google_normalizado ON usuarios USING btree (lower(correo_google));


--
-- Name: uq_usuarios_google_sub; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_usuarios_google_sub ON usuarios USING btree (google_sub) WHERE (google_sub IS NOT NULL);


--
-- Name: citas trg_citas_closed_periods; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_citas_closed_periods BEFORE INSERT OR UPDATE OF fecha ON citas FOR EACH ROW EXECUTE FUNCTION prevent_appointments_in_closed_periods();


--
-- Name: periodos_financieros trg_periodos_financieros_close_after_end; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_periodos_financieros_close_after_end BEFORE INSERT OR UPDATE OF estado ON periodos_financieros FOR EACH ROW EXECUTE FUNCTION prevent_early_financial_period_closures();


--
-- Name: periodos_financieros trg_periodos_financieros_nonempty_close; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_periodos_financieros_nonempty_close AFTER INSERT OR UPDATE ON periodos_financieros DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION prevent_empty_financial_period_closure();


--
-- Name: serie_cita_dias trg_serie_cita_dias_weekdays; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_serie_cita_dias_weekdays AFTER INSERT OR DELETE OR UPDATE ON serie_cita_dias DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_series_cita_weekdays();


--
-- Name: series_citas trg_series_citas_weekdays; Type: TRIGGER; Schema: public; Owner: -
--

CREATE CONSTRAINT TRIGGER trg_series_citas_weekdays AFTER INSERT OR UPDATE ON series_citas DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION enforce_series_cita_weekdays();


--
-- Name: asignaciones_cobro asignaciones_cobro_cita_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY asignaciones_cobro
    ADD CONSTRAINT asignaciones_cobro_cita_id_fkey FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE SET NULL;


--
-- Name: asignaciones_cobro asignaciones_cobro_cobro_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY asignaciones_cobro
    ADD CONSTRAINT asignaciones_cobro_cobro_id_fkey FOREIGN KEY (cobro_id) REFERENCES cobros(id) ON DELETE CASCADE;


--
-- Name: auditoria_accesos_admin auditoria_accesos_admin_admin_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY auditoria_accesos_admin
    ADD CONSTRAINT auditoria_accesos_admin_admin_usuario_id_fkey FOREIGN KEY (admin_usuario_id) REFERENCES usuarios(id) ON DELETE RESTRICT;


--
-- Name: auditoria_accesos_admin auditoria_accesos_admin_usuario_objetivo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY auditoria_accesos_admin
    ADD CONSTRAINT auditoria_accesos_admin_usuario_objetivo_id_fkey FOREIGN KEY (usuario_objetivo_id) REFERENCES usuarios(id) ON DELETE RESTRICT;


--
-- Name: cita_servicios cita_servicios_cita_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cita_servicios
    ADD CONSTRAINT cita_servicios_cita_id_fkey FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE CASCADE;


--
-- Name: cita_servicios cita_servicios_servicio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cita_servicios
    ADD CONSTRAINT cita_servicios_servicio_id_fkey FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE SET NULL;


--
-- Name: citas citas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY citas
    ADD CONSTRAINT citas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE RESTRICT;


--
-- Name: citas citas_serie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY citas
    ADD CONSTRAINT citas_serie_id_fkey FOREIGN KEY (serie_id) REFERENCES series_citas(id) ON DELETE SET NULL;


--
-- Name: cobros cobros_cobro_origen_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cobros
    ADD CONSTRAINT cobros_cobro_origen_id_fkey FOREIGN KEY (cobro_origen_id) REFERENCES cobros(id) ON DELETE RESTRICT;


--
-- Name: cobros cobros_periodo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cobros
    ADD CONSTRAINT cobros_periodo_id_fkey FOREIGN KEY (periodo_id) REFERENCES periodos_financieros(id) ON DELETE RESTRICT;


--
-- Name: configuraciones_apartado configuraciones_apartado_apartado_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY configuraciones_apartado
    ADD CONSTRAINT configuraciones_apartado_apartado_id_fkey FOREIGN KEY (apartado_id) REFERENCES apartados(id) ON DELETE CASCADE;


--
-- Name: deducciones_apartado deducciones_apartado_apartado_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY deducciones_apartado
    ADD CONSTRAINT deducciones_apartado_apartado_id_fkey FOREIGN KEY (apartado_id) REFERENCES apartados(id) ON DELETE CASCADE;


--
-- Name: entregas_apartado entregas_apartado_apartado_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY entregas_apartado
    ADD CONSTRAINT entregas_apartado_apartado_id_fkey FOREIGN KEY (apartado_id) REFERENCES apartados(id) ON DELETE CASCADE;


--
-- Name: entregas_apartado entregas_apartado_periodo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY entregas_apartado
    ADD CONSTRAINT entregas_apartado_periodo_id_fkey FOREIGN KEY (periodo_id) REFERENCES periodos_financieros(id) ON DELETE SET NULL;


--
-- Name: application_settings fk_application_settings_active_period_configuration; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY application_settings
    ADD CONSTRAINT fk_application_settings_active_period_configuration FOREIGN KEY (selector_opcion) REFERENCES selector_period_configurations(period_option) DEFERRABLE INITIALLY DEFERRED;


--
-- Name: application_settings fk_application_settings_opcion_periodo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY application_settings
    ADD CONSTRAINT fk_application_settings_opcion_periodo FOREIGN KEY (selector_opcion) REFERENCES opciones_periodo(codigo) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: cobros fk_cobros_fuente_ingreso; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY cobros
    ADD CONSTRAINT fk_cobros_fuente_ingreso FOREIGN KEY (fuente_ingreso_id) REFERENCES fuentes_ingresos(id) ON DELETE RESTRICT;


--
-- Name: deducciones_apartado fk_deducciones_configuracion_version; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY deducciones_apartado
    ADD CONSTRAINT fk_deducciones_configuracion_version FOREIGN KEY (apartado_id, configuracion_version_id) REFERENCES configuraciones_apartado(apartado_id, id) DEFERRABLE INITIALLY DEFERRED;


--
-- Name: enlaces_configuracion_admin fk_enlaces_configuracion_admin_usuario_consumidor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY enlaces_configuracion_admin
    ADD CONSTRAINT fk_enlaces_configuracion_admin_usuario_consumidor FOREIGN KEY (consumido_por_usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL;


--
-- Name: periodicidad_period_configurations fk_periodicidad_period_configurations_opcion_periodo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidad_period_configurations
    ADD CONSTRAINT fk_periodicidad_period_configurations_opcion_periodo FOREIGN KEY (period_option) REFERENCES opciones_periodo(codigo) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: periodicidades fk_periodicidades_active_period_configuration; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidades
    ADD CONSTRAINT fk_periodicidades_active_period_configuration FOREIGN KEY (module_key, opcion) REFERENCES periodicidad_period_configurations(module_key, period_option) DEFERRABLE INITIALLY DEFERRED;


--
-- Name: periodicidades fk_periodicidades_opcion_periodo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidades
    ADD CONSTRAINT fk_periodicidades_opcion_periodo FOREIGN KEY (opcion) REFERENCES opciones_periodo(codigo) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: periodos_financieros fk_periodos_financieros_opcion_periodo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodos_financieros
    ADD CONSTRAINT fk_periodos_financieros_opcion_periodo FOREIGN KEY (opcion) REFERENCES opciones_periodo(codigo) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: selector_period_configurations fk_selector_period_configurations_opcion_periodo; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY selector_period_configurations
    ADD CONSTRAINT fk_selector_period_configurations_opcion_periodo FOREIGN KEY (period_option) REFERENCES opciones_periodo(codigo) ON UPDATE RESTRICT ON DELETE RESTRICT;


--
-- Name: sesiones_autenticacion fk_sesiones_autenticacion_usuario; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY sesiones_autenticacion
    ADD CONSTRAINT fk_sesiones_autenticacion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE;


--
-- Name: formulas_gasto formulas_gasto_gasto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY formulas_gasto
    ADD CONSTRAINT formulas_gasto_gasto_id_fkey FOREIGN KEY (gasto_id) REFERENCES otros_gastos(id) ON DELETE CASCADE;


--
-- Name: gastos_recurrentes gastos_recurrentes_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes
    ADD CONSTRAINT gastos_recurrentes_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_gastos(id) ON DELETE RESTRICT;


--
-- Name: gastos_recurrentes_ocurrencias gastos_recurrentes_ocurrencias_gasto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes_ocurrencias
    ADD CONSTRAINT gastos_recurrentes_ocurrencias_gasto_id_fkey FOREIGN KEY (gasto_id) REFERENCES otros_gastos(id) ON DELETE SET NULL;


--
-- Name: gastos_recurrentes_ocurrencias gastos_recurrentes_ocurrencias_gasto_recurrente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes_ocurrencias
    ADD CONSTRAINT gastos_recurrentes_ocurrencias_gasto_recurrente_id_fkey FOREIGN KEY (gasto_recurrente_id) REFERENCES gastos_recurrentes(id) ON DELETE CASCADE;


--
-- Name: gastos_recurrentes gastos_recurrentes_periodo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY gastos_recurrentes
    ADD CONSTRAINT gastos_recurrentes_periodo_id_fkey FOREIGN KEY (periodo_id) REFERENCES periodos_financieros(id) ON DELETE SET NULL;


--
-- Name: onboarding_progress onboarding_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY onboarding_progress
    ADD CONSTRAINT onboarding_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES usuarios(id) ON DELETE CASCADE;


--
-- Name: otros_gastos otros_gastos_categoria_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY otros_gastos
    ADD CONSTRAINT otros_gastos_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES categorias_gastos(id) ON DELETE RESTRICT;


--
-- Name: otros_gastos otros_gastos_periodo_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY otros_gastos
    ADD CONSTRAINT otros_gastos_periodo_id_fkey FOREIGN KEY (periodo_id) REFERENCES periodos_financieros(id) ON DELETE RESTRICT;


--
-- Name: paciente_servicios paciente_servicios_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY paciente_servicios
    ADD CONSTRAINT paciente_servicios_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES pacientes(id) ON DELETE CASCADE;


--
-- Name: paciente_servicios paciente_servicios_servicio_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY paciente_servicios
    ADD CONSTRAINT paciente_servicios_servicio_id_fkey FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE RESTRICT;


--
-- Name: period_customization_snapshots period_customization_snapshots_period_option_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY period_customization_snapshots
    ADD CONSTRAINT period_customization_snapshots_period_option_fkey FOREIGN KEY (period_option) REFERENCES opciones_periodo(codigo);


--
-- Name: periodicidad_period_configurations periodicidad_period_configurations_module_key_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY periodicidad_period_configurations
    ADD CONSTRAINT periodicidad_period_configurations_module_key_fkey FOREIGN KEY (module_key) REFERENCES periodicidades(module_key) ON DELETE CASCADE;


--
-- Name: serie_cita_dias serie_cita_dias_serie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY serie_cita_dias
    ADD CONSTRAINT serie_cita_dias_serie_id_fkey FOREIGN KEY (serie_id) REFERENCES series_citas(id) ON DELETE CASCADE;


--
-- Name: variables_formula_gasto variables_formula_gasto_gasto_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY variables_formula_gasto
    ADD CONSTRAINT variables_formula_gasto_gasto_id_fkey FOREIGN KEY (gasto_id) REFERENCES formulas_gasto(gasto_id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--



INSERT INTO app_schema_migrations (version)
VALUES
  ('20261208_remove_savings_goals_and_trips'),
  ('20261209_remove_predefined_expense_categories'),
  ('20261210_add_appointment_series'),
  ('20261211_normalize_persisted_state'),
  ('20261212_align_state_schema_version'),
  ('20261213_enforce_domain_constraints'),
  ('20261214_normalize_relational_links'),
  ('20261215_enforce_single_auth_session'),
  ('20261216_bind_auth_session_to_tab'),
  ('20261217_add_period_cadence'),
  ('20261218_enforce_tithe_amount_integrity'),
  ('20261219_period_settings_per_frequency'),
  ('20261220_remove_grouped_payments_and_projected_obligations'),
  ('20261221_reintroduce_recurring_expenses'),
  ('20261222_add_financial_period_closures'),
  ('20261223_link_savings_deliveries_to_closed_periods'),
  ('20261224_add_period_option_catalog'),
  ('20261225_link_auth_sessions_to_user'),
  ('20261226_enable_multiuser_google_tenants'),
  ('20261227_add_admin_user_approval'),
  ('20261228_add_admin_access_audit'),
  ('20261229_admin_bootstrap_and_role_management'),
  ('20261230_admin_setup_link_consumer'),
  ('20261231_period_customization_lock'),
  ('20270101_expense_formula_snapshots'),
  ('20270102_allow_anchor_in_exact_periods'),
  ('20270103_prevent_empty_financial_period_closures'),
  ('20270104_prevent_appointments_in_closed_periods'),
  ('20270105_bound_recurring_expenses_to_periods'),
  ('20270106_add_manual_income_sources'),
  ('20270107_normalize_period_configurations'),
  ('20270108_normalize_recurring_expense_occurrences'),
  ('20270109_normalize_payment_relations'),
  ('20270110_normalize_expense_formula_storage'),
  ('20270111_require_income_or_expense_for_period_closure'),
  ('20270112_add_onboarding_progress'),
  ('20270113_prevent_overlapping_closed_periods'),
  ('20270114_persist_period_customization_restore'),
  ('20270115_prevent_early_financial_period_closures'),
  ('20270116_preserve_appointments_with_closed_periods'),
  ('20270117_google_calendar_integration'),
  ('20270118_add_super_admin_role')
ON CONFLICT (version) DO NOTHING;

INSERT INTO opciones_periodo (codigo, etiqueta, orden)
VALUES
  ('1d', 'Diario', 1),
  ('7d', 'Semanal', 2),
  ('15d', 'Quincenal', 3),
  ('1m', 'Mensual', 4),
  ('3m', 'Trimestral', 5),
  ('6m', 'Semestral', 6),
  ('1y', 'Anual', 7)
ON CONFLICT (codigo) DO UPDATE
SET etiqueta = EXCLUDED.etiqueta,
    orden = EXCLUDED.orden;
