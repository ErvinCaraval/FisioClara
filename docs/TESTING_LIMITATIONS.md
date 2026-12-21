# Limitaciones de testing

## Límites conocidos
- OAuth con Google: requiere credenciales, correo aprobado y consentimiento controlado.
- Pruebas visuales multi-navegador: requieren baselines aprobadas y navegadores instalados.
- Seguridad externa: no se realizan ataques contra servicios externos ni producción.
- Resistencia prolongada: requiere orquestación de carga y duración sostenida.
- La cobertura Node instrumentada solo informa módulos cargados por las pruebas unitarias; no demuestra cobertura completa de frontend, backend, base de datos ni interfaz.
- No se afirma cobertura funcional del 100%: todavía hay flujos y combinaciones que requieren inventario y pruebas adicionales.
- OAuth real, proveedores externos, secretos reales y consentimiento humano siguen fuera de la automatización local.
- Antes de compartir o publicar el entorno, rota el `GOOGLE_CLIENT_SECRET` si alguna copia de `.env` fue expuesta o pegada fuera del equipo.
- Firefox, WebKit y dispositivos móviles tienen matriz automatizada, pero Safari real, iOS real y hardware Android no quedan sustituidos por emulación.

## Seguridad del entorno
Los comandos QA verifican `DATABASE_URL` y `DATABASE_MIGRATIONS_URL` antes de usar PostgreSQL: rechazan hosts remotos, ruteo por `hostaddr`/`service` y nombres de base sin marcador local, desarrollo, test o QA. La suite usa esquemas aleatorios y los elimina al finalizar.

La ejecución completa final pasó las suites QA independientes y las suites heredadas: backend 112/112, frontend 139/139, base de datos 37/37 y E2E 29/29. Las unidades QA aprobaron 57/57, integración 7/7 y seguridad 2/2. La matriz Playwright pasó 60/60: Chromium, Firefox, WebKit, móvil Chromium y móvil WebKit tuvieron 12/12. `qa:all` terminó con código 0. Estos resultados no sustituyen OAuth con credenciales reales, dispositivos físicos ni pruebas de carga prolongada. No se afirma cobertura funcional del 100%.

La matriz se ejecuta ahora por procesos Playwright separados. Esta separación reduce bloqueos gráficos de WebKitGTK y permite reintentos independientes sin contaminar los proyectos siguientes.
