# Informe final - Fase 5

## Resumen

El proyecto quedó construido y verificado desde un entorno Docker aislado y temporal. Todas las suites principales pasaron al final:

- Backend: 51/51.
- Base de datos: 24/24.
- Frontend unitario: 88/88.
- E2E Playwright: 17/17.
- Build frontend: aprobado.
- Esquema PostgreSQL: coincide con el dump reproducible.
- Auditorías npm backend, frontend y database: cero vulnerabilidades reportadas.

## Corregido

| ID | Corrección |
|---|---|
| FC-01 | Rol PostgreSQL de runtime separado del administrador de migraciones; sin superusuario ni privilegios DDL. |
| FC-02 | PostgreSQL no se publica en producción; desarrollo limitado a loopback. |
| FC-03 | Publicación exige `IMAGE_TAG` fijo y rechaza `latest`. |
| FC-05 | Añadidas CSP, HSTS, Permissions-Policy y cabeceras existentes. |
| FC-06 | Añadidos límites de tasa para API y OAuth. |
| Esquema | `schema.sql` ahora se genera con `pg_dump` PostgreSQL 17 y se verifica en pull requests. |
| Docker inicial | Corregida la carga inicial de esquema, registro de migraciones y catálogo de períodos. |
| E2E | Refrescada la revisión optimista antes de guardar el benchmark financiero. |

## Pendiente

| Elemento | Estado | Acción |
|---|---|---|
| FC-04: artefactos históricos de PostgreSQL | PENDIENTE | Inspección interna autorizada del contenido y, si contiene datos reales, purga del historial y revisión de acceso al repositorio. |
| FC-07: secreto de clave de acceso | PENDIENTE OPERATIVO | Configurar y rotar secretos fuera del repositorio en producción. |
| TLS externo real | PENDIENTE OPERATIVO | Terminar HTTPS en el dominio público con un proveedor TLS conocido. |
| TLS local | NO DESPLEGADO | El proxy local está disponible, pero no reemplaza TLS público. |
| Backups y restauración | PENDIENTE OPERATIVO | Automatizar backups cifrados y practicar restauración. |
| Registros y monitoreo | PENDIENTE OPERATIVO | Centralizar logs, alertas y métricas de PostgreSQL, backend y proxy. |
| Protección DDoS/WAF | PENDIENTE OPERATIVO | Configurar límites externos según la infraestructura elegida. |
| Auditoría de permisos reales | PENDIENTE OPERATIVO | Confirmar que el rol runtime no tiene privilegios DDL y que el rol migraciones está restringido. |

## NO VERIFICADO

- Contenido y sensibilidad de archivos históricos PostgreSQL.
- Firewall real y direccionamiento público del despliegue.
- Certificados reales, dominio, redirección HTTPS y HSTS servido por el proxy externo.
- Digests o firmas de imágenes en el registro Docker.
- Secretos activos y rotaciones: no se muestran ni se verifican sus valores.
- Cobertura de vulnerabilidades de imágenes base más allá de npm.
- Monitoreo, retención y alertas reales.
- Pruebas de penetración contra un despliegue público.

## Riesgos restantes

1. Sin HTTPS real no se debe considerar seguro desplegar producción.
2. La política de secretos depende de la plataforma elegida y aún no está configurada.
3. El historial Git puede contener artefactos sensibles no inspeccionados.
4. Sin backups probados existe riesgo de pérdida de datos.
5. Sin alertas no se detectarán fallos de autenticación, base de datos o abuso.
6. Las etiquetas ahora son obligatorias, pero no hay firma ni procedencia verificadas.

## Tareas antes de desplegar

1. Generar secretos fuertes y únicos para PostgreSQL runtime y migraciones.
2. Rotar cualquier credencial que haya existido en código, historial o imágenes.
3. Configurar HTTPS con dominio público y redirección HTTP→HTTPS.
4. Confirmar firewall y retirar cualquier publicación innecesaria.
5. Crear backups cifrados automatizados y una restauración documentada.
6. Configurar retención, rotación y alertas de logs.
7. Configurar métricas de salud, latencia, errores, sesiones y PostgreSQL.
8. Establecer política de actualización y firma de imágenes.
9. Ejecutar una revisión de permisos PostgreSQL en staging.
10. Ejecutar pruebas E2E y esquema en el pipeline antes de producción.
11. Definir responsable y procedimiento de respuesta a incidentes.
