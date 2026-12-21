# Informe de auditoría QA

## Arquitectura auditada
- Frontend SPA: resumen, agenda, dinero, historial y portales administrativos.
- Backend: autenticación Google, estado, métricas, fórmulas, proyecciones, gastos recurrentes, períodos cerrados y administración.
- Base de datos: PostgreSQL con migraciones, tenants por esquema y protección de períodos cerrados.
- Entorno local: script HTTPS 4173/4175 y PostgreSQL local.

## Fortalezas
- Separación clara de dominio financiero, HTTP, persistencia y vistas.
- Migraciones versionadas y validaciones integrales del estado.
- Protección de revisión y de periodos cerrados.
- Playwright ya estaba presente en el proyecto.

## Riesgos
- **ALTO:** una URL mal configurada podría apuntar a una base no aislada si se omiten las variables locales.
- **MEDIO:** el entorno local tenía credenciales reales en archivos de entorno ignorados por Git; deben rotarse si alguno fue compartido o expuesto.
- **MEDIO:** OAuth real no se puede automatizar sin credenciales y consentimiento controlados.
- **MEDIO:** las pruebas visuales requieren una base comparativa estable.
- **MEDIO:** la carga local no sustituye pruebas de producción.

## Cobertura implementada
Fechas, recurrencias, fórmulas, métricas, persistencia, revisión concurrente, autorización local, navegación SPA y carga HTTP.

## Cobertura insuficiente
Google OAuth completo, cierre administrativo con varios usuarios, escenarios visuales cross-browser y resistencia prolongada requieren configuración adicional.

## Defectos encontrados y corregidos
- **PG-QA-001 — compatibilidad PostgreSQL 16:** `database/schema.sql` incluía `SET transaction_timeout = 0`, creado por `pg_dump` 17 y no reconocido por PostgreSQL 16. El generador ahora elimina esa directiva y el snapshot regenerado pasó 37/37 pruebas de base de datos.
- **Pruebas E2E obsoletas:** seis escenarios tenían expectativas de texto/precondición desactualizadas. Se corrigieron las precondiciones y los valores esperados sin alterar reglas financieras ni aserciones de dominio. El caso de ingreso manual ahora espera el render antes de medir el layout.

## Recomendaciones
1. Ejecutar QA en PostgreSQL dedicado mediante esquema temporal.
2. Mantener secretos fuera de workflows y reportes.
3. Proteger toda operación financiera con revisión esperada.
4. Instrumentar cobertura con umbrales por módulos críticos.
5. Añadir usuarios E2E OAuth aprobados solo en entorno controlado.
