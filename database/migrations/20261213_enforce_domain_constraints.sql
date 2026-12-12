ALTER TABLE application_settings
  ADD CONSTRAINT ck_application_settings_tipo_empresa
    CHECK (tipo_empresa IN ('PN', 'PJ')),
  ADD CONSTRAINT ck_application_settings_selector_opcion
    CHECK (selector_opcion IN ('1d', '7d', '15d', '1m', '3m', '6m', '1y'));

ALTER TABLE periodicidades
  ADD CONSTRAINT ck_periodicidades_module_key
    CHECK (module_key IN ('ingresos', 'gastos', 'apartados', 'resumen', 'obligaciones')),
  ADD CONSTRAINT ck_periodicidades_opcion
    CHECK (opcion IN ('1d', '7d', '15d', '1m', '3m', '6m', '1y')),
  ADD CONSTRAINT ck_periodicidades_estado
    CHECK (estado IN ('activa', 'suspendida', 'finalizada'));

ALTER TABLE servicios
  ADD CONSTRAINT ck_servicios_nombre_con_letras
    CHECK (nombre ~ '[[:alpha:]]'),
  ADD CONSTRAINT ck_servicios_valor_seguro
    CHECK (valor <= 9007199254740991),
  ADD CONSTRAINT ck_servicios_recargo_seguro
    CHECK (recargo_domicilio <= 9007199254740991);

ALTER TABLE pacientes
  ADD CONSTRAINT ck_pacientes_nombre
    CHECK (nombre ~ '[[:alpha:]]' AND nombre !~ '[[:digit:]]'),
  ADD CONSTRAINT ck_pacientes_telefono
    CHECK (
      telefono IN ('', 'Sin registrar') OR (
        telefono ~ '^\+?[0-9 ().-]+$'
        AND position('+' in substring(telefono from 2)) = 0
        AND length(regexp_replace(telefono, '[ ().+-]', '', 'g')) BETWEEN 7 AND 15
      )
    );

ALTER TABLE citas
  ADD CONSTRAINT ck_citas_estado
    CHECK (estado IN ('programada', 'confirmada', 'realizada', 'cancelada', 'no_asistio')),
  ADD CONSTRAINT ck_citas_valor_seguro
    CHECK (valor <= 9007199254740991);

UPDATE cobros AS devolucion
SET cobro_origen_id = origen.id
FROM cobros AS origen
WHERE devolucion.es_devolucion
  AND devolucion.cobro_origen_id IS NULL
  AND NOT origen.es_devolucion
  AND devolucion.nota = 'Devolución de ' || origen.id;

ALTER TABLE cobros
  ADD CONSTRAINT ck_cobros_monto_seguro
    CHECK (monto BETWEEN -9007199254740991 AND 9007199254740991),
  ADD CONSTRAINT ck_cobros_origen_por_tipo
    CHECK (
      (es_devolucion AND cobro_origen_id IS NOT NULL)
      OR (NOT es_devolucion AND cobro_origen_id IS NULL)
    );

ALTER TABLE asignaciones_cobro
  ADD CONSTRAINT ck_asignaciones_cobro_monto_seguro
    CHECK (monto BETWEEN -9007199254740991 AND 9007199254740991);

ALTER TABLE categorias_gastos
  ADD CONSTRAINT ck_categorias_gastos_nombre_con_letras
    CHECK (nombre ~ '[[:alpha:]]'),
  ADD CONSTRAINT ck_categorias_gastos_frecuencia
    CHECK (frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual', 'Ocasional')),
  ADD CONSTRAINT ck_categorias_gastos_tipo
    CHECK (tipo IN ('Trabajo', 'Personal', 'Sin clasificar'));

ALTER TABLE gastos_recurrentes
  ADD CONSTRAINT ck_gastos_recurrentes_nombre_con_letras
    CHECK (nombre ~ '[[:alpha:]]'),
  ADD CONSTRAINT ck_gastos_recurrentes_frecuencia
    CHECK (frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')),
  ADD CONSTRAINT ck_gastos_recurrentes_valor_seguro
    CHECK (valor_establecido <= 9007199254740991),
  ADD CONSTRAINT ck_gastos_recurrentes_fechas
    CHECK (
      (primera_ocurrencia IS NULL OR primera_ocurrencia >= fecha_inicio)
      AND (fecha_fin IS NULL OR fecha_fin >= COALESCE(primera_ocurrencia, fecha_inicio))
    );

ALTER TABLE historial_gastos_recurrentes
  ADD CONSTRAINT ck_historial_gastos_frecuencia
    CHECK (
      frecuencia_anterior IS NULL OR
      frecuencia_anterior IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')
    ),
  ADD CONSTRAINT ck_historial_gastos_estado
    CHECK (estado_anterior IS NULL OR estado_anterior IN ('activa', 'suspendida', 'finalizada')),
  ADD CONSTRAINT ck_historial_gastos_valor_seguro
    CHECK (valor_anterior IS NULL OR valor_anterior <= 9007199254740991),
  ADD CONSTRAINT ck_historial_gastos_fechas
    CHECK (
      (primera_ocurrencia_anterior IS NULL OR fecha_inicio_anterior IS NULL OR
        primera_ocurrencia_anterior >= fecha_inicio_anterior)
      AND (fecha_fin_anterior IS NULL OR
        fecha_fin_anterior >= COALESCE(primera_ocurrencia_anterior, fecha_inicio_anterior))
    );

ALTER TABLE otros_gastos
  ADD CONSTRAINT ck_otros_gastos_frecuencia
    CHECK (frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual', 'Ocasional')),
  ADD CONSTRAINT ck_otros_gastos_valor_seguro
    CHECK (valor <= 9007199254740991),
  ADD CONSTRAINT ck_otros_gastos_fecha_pendiente
    CHECK (estado_pago <> 'pendiente' OR fecha_pago IS NULL);

ALTER TABLE apartados
  ADD CONSTRAINT ck_apartados_nombre_con_letras
    CHECK (nombre ~ '[[:alpha:]]'),
  ADD CONSTRAINT ck_apartados_base
    CHECK (base IN ('a', 'b', 'c', 'd')),
  ADD CONSTRAINT ck_apartados_frecuencia
    CHECK (frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')),
  ADD CONSTRAINT ck_apartados_valor_tipo_seguro
    CHECK (
      (tipo = 'porcentaje' AND valor <= 100)
      OR (tipo = 'fijo' AND valor = trunc(valor) AND valor <= 9007199254740991)
    ),
  ADD CONSTRAINT ck_apartados_fechas
    CHECK (
      (primera_aplicacion IS NULL OR fecha_inicio IS NULL OR primera_aplicacion >= fecha_inicio)
      AND (fecha_fin IS NULL OR fecha_fin >= COALESCE(primera_aplicacion, fecha_inicio))
    );

ALTER TABLE configuraciones_apartado
  ADD CONSTRAINT ck_configuraciones_apartado_obligatorias
    CHECK (fecha_efectiva IS NOT NULL AND tipo IS NOT NULL AND valor IS NOT NULL),
  ADD CONSTRAINT ck_configuraciones_apartado_base
    CHECK (base IS NULL OR base IN ('a', 'b', 'c', 'd')),
  ADD CONSTRAINT ck_configuraciones_apartado_frecuencia
    CHECK (
      frecuencia IS NULL OR
      frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')
    ),
  ADD CONSTRAINT ck_configuraciones_apartado_estado
    CHECK (estado IS NULL OR estado IN ('activa', 'suspendida', 'finalizada')),
  ADD CONSTRAINT ck_configuraciones_apartado_valor_seguro
    CHECK (
      valor IS NULL OR
      tipo IS NOT NULL AND (
        (tipo = 'porcentaje' AND valor <= 100) OR
        (tipo = 'fijo' AND valor = trunc(valor) AND valor <= 9007199254740991)
      )
    ),
  ADD CONSTRAINT ck_configuraciones_apartado_fechas
    CHECK (
      (primera_aplicacion IS NULL OR fecha_inicio IS NULL OR primera_aplicacion >= fecha_inicio)
      AND (fecha_fin IS NULL OR fecha_fin >= COALESCE(primera_aplicacion, fecha_inicio))
    );

ALTER TABLE deducciones_apartado
  ADD CONSTRAINT ck_deducciones_apartado_estado
    CHECK (estado IS NULL OR estado IN ('definitivo', 'pendiente', 'cerrado')),
  ADD CONSTRAINT ck_deducciones_apartado_frecuencia
    CHECK (
      frecuencia IS NULL OR
      frecuencia IN ('Diario', 'Semanal', 'Quincenal', 'Mensual', 'Trimestral', 'Semestral', 'Anual')
    ),
  ADD CONSTRAINT ck_deducciones_apartado_tipo
    CHECK (tipo IS NULL OR tipo IN ('porcentaje', 'fijo')),
  ADD CONSTRAINT ck_deducciones_apartado_valor_configurado_seguro
    CHECK (valor_configurado IS NULL OR valor_configurado BETWEEN 0 AND 9007199254740991),
  ADD CONSTRAINT ck_deducciones_apartado_montos_seguros
    CHECK (
      (ingresos IS NULL OR ingresos BETWEEN -9007199254740991 AND 9007199254740991)
      AND (gastos IS NULL OR gastos BETWEEN -9007199254740991 AND 9007199254740991)
      AND (ganancia_neta IS NULL OR ganancia_neta BETWEEN -9007199254740991 AND 9007199254740991)
      AND monto <= 9007199254740991
      AND (ganancia_real IS NULL OR ganancia_real BETWEEN -9007199254740991 AND 9007199254740991)
    );

ALTER TABLE entregas_apartado
  ADD CONSTRAINT ck_entregas_apartado_monto_seguro
    CHECK (monto <= 9007199254740991);

ALTER TABLE sesiones_autenticacion
  ADD CONSTRAINT ck_sesiones_autenticacion_csrf
    CHECK (csrf_token ~ '^[A-Za-z0-9_-]{43}$'),
  ADD CONSTRAINT ck_sesiones_autenticacion_correo
    CHECK (correo ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  ADD CONSTRAINT ck_sesiones_autenticacion_expiracion
    CHECK (expira_en > creado_en);

ALTER TABLE auditoria
  ADD CONSTRAINT ck_auditoria_fecha_hora
    CHECK (
      fecha_hora ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} ([01][0-9]|2[0-3]):[0-5][0-9]$'
      AND to_char(to_date(left(fecha_hora, 10), 'YYYY-MM-DD'), 'YYYY-MM-DD') = left(fecha_hora, 10)
    );
