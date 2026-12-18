# Informe final de QA de FisioClara

## Resumen ejecutivo

La aplicación pasó la ejecución de build, suites frontend/backend/PostgreSQL y Playwright sobre un entorno local aislado. Se añadieron y aprobaron cinco escaneos Axe, escenarios simulados de recuperación de red y cancelación/estado OAuth, y regresiones E2E de pagos concurrentes. En una revisión posterior se encontró un defecto medio en la recuperación de conflictos para arreglos sin `id`; se corrigió y se añadieron pruebas para servicios de pacientes y ocurrencias recurrentes. No quedan defectos confirmados pendientes en el alcance revisado.

Esto **no** equivale a certificar toda la aplicación para producción: OAuth real, accesibilidad completa, pruebas de carga y varios escenarios de recuperación/concurrencia no se ejecutaron.

## Métricas verificables

| Métrica | Resultado |
|---|---:|
| Rutas/superficies inventariadas | 6/6 |
| Rutas en smoke responsive | 6/6 (100% de las rutas inventariadas) |
| Combinaciones ruta × viewport aprobadas | 42/42 |
| Dominios funcionales de alto nivel inventariados | 10/10; todos tienen escenarios diseñados |
| Grupos de casos diseñados en `TEST_CASES.md` | 28 |
| Grupos aprobados completamente | 21/28 (75% de los grupos diseñados) |
| Grupos con ejecución parcial | 7/28 (25%) |
| Grupos no ejecutados | 0/28 |
| Ejecución de los grupos con alguna prueba | 21 aprobados, 7 parciales; 0 fallidos al cierre |
| Últimas pruebas registradas por suite | 242 aprobadas: 113 frontend + 78 backend + 28 DB + 23 E2E, todas después del fix |
| Escaneos Axe automatizados | 5/5 aprobados (Resumen, Agenda, Dinero, Historial y modales seleccionados) |
| Bundle de producción local | JS 542.408 B / 115.566 B gzip; CSS 120.610 B / 21.358 B gzip |
| Defectos confirmados | Crítico 0 · Alto 0 · Medio 1 (corregido) · Bajo 2 (corregidos) |
| Problemas/regresiones pendientes confirmados | 0 |
| Cobertura de código | No medida; herramienta no configurada en esta pasada |

Los porcentajes se calculan sobre los grupos explícitos del catálogo, no sobre todas las combinaciones posibles de datos y acciones. «Ruta cubierta» significa smoke HTTP/overflow, no flujo funcional autenticado completo.

## Defectos corregidos

- **QA-001, Bajo:** altura táctil del botón de cerrar sesión móvil. Corregido mediante selector responsive de especificidad efectiva y verificado por Playwright.
- **QA-002, Bajo:** contraste del badge de comparación financiera (4,22:1). Un selector de subtítulo demasiado amplio anulaba el color de texto del badge; se limitó al primer bloque del encabezado y los cinco escaneos Axe pasaron.
- **QA-003, Medio:** la recuperación de revisiones obsoletas no podía combinar arreglos de IDs de servicio ni ocurrencias recurrentes sin `id`. Se corrigió para fusionar servicios como conjunto y ocurrencias por fecha; dos pruebas de concurrencia cubren ambos casos.
- **QA-TEST-001/002:** selectores/layout E2E obsoletos. Alineados con el markup vigente; no se contaron como defectos del producto.

## Seguridad

La revisión estática de autenticación, autorización/CSRF, sesión, separación por tenant, escape de templates y exposición de datos no identificó vulnerabilidades dentro del alcance leído. La revisión no fue un pentest, no usó ataques contra producción y no cubrió OAuth externo ni configuración productiva en ejecución.

## Riesgos residuales y limitaciones

- OAuth real y expiración/renovación con el proveedor no se ejecutaron; pruebas simuladas sí verifican estado inválido, cancelación, PKCE, identidad y nonce.
- Recuperación ante pérdida de red se probó en unitarias simulando indisponibilidad inicial y caída temporal; no se midieron timeouts ni reconexión en dispositivos/redes reales.
- La concurrencia de pagos con revisión obsoleta tiene prueba E2E en PostgreSQL; concurrencia de citas no se probó.
- Axe automatizado pasó en cinco superficies y modales seleccionados; lector de pantalla, revisión manual y conformidad WCAG completa siguen pendientes.
- Se midió el tamaño local de los bundles de producción; no se midieron carga, Core Web Vitals ni rendimiento en dispositivo móvil real.
- Varias corridas intermedias E2E mostraron fallas intermitentes de estado; las pruebas aisladas y la suite completa final pasaron. Conviene mantener una corrida repetida en CI para distinguir flakiness de regresiones de sincronización.
- El smoke de seis rutas no inspecciona el contenido de cuentas autenticadas a todos los anchos.

## Recomendación

**Apto para continuar a staging; no declarar certificado para producción exclusivamente con esta ejecución.** Antes del despliegue productivo, completar una pasada con OAuth configurado en staging, pruebas manuales de accesibilidad/lector de pantalla, recuperación en redes reales y métricas de rendimiento en móvil. Mantener las suites PostgreSQL aisladas y la repetición E2E en CI.
