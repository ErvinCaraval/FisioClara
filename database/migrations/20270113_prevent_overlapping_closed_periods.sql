DO $$
DECLARE
  periodo_primer_conflicto TEXT;
  periodo_segundo_conflicto TEXT;
BEGIN
  SELECT primero.id, segundo.id
  INTO periodo_primer_conflicto, periodo_segundo_conflicto
  FROM periodos_financieros AS primero
  JOIN periodos_financieros AS segundo
    ON primero.id < segundo.id
   AND daterange(primero.fecha_inicio, primero.fecha_fin, '[]')
       && daterange(segundo.fecha_inicio, segundo.fecha_fin, '[]')
  WHERE primero.estado = 'cerrado'
    AND segundo.estado = 'cerrado'
  LIMIT 1;

  IF periodo_primer_conflicto IS NOT NULL THEN
    RAISE EXCEPTION
      'No se puede impedir nuevos cierres: los períodos cerrados % y % ya se superponen.',
      periodo_primer_conflicto,
      periodo_segundo_conflicto
      USING ERRCODE = '23514',
            CONSTRAINT = 'ck_periodos_financieros_no_overlap_closed';
  END IF;
END;
$$;

ALTER TABLE periodos_financieros
  ADD CONSTRAINT ex_periodos_financieros_no_overlap_closed
  EXCLUDE USING gist (
    daterange(fecha_inicio, fecha_fin, '[]') WITH &&
  )
  WHERE (estado = 'cerrado');
