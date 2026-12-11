DROP TABLE IF EXISTS aportes_meta_ahorro;
DROP TABLE IF EXISTS metas_ahorro;
DROP TABLE IF EXISTS gastos;

UPDATE periodicidades
SET nombre = 'Gastos'
WHERE module_key = 'gastos' AND nombre = 'Viajes';
