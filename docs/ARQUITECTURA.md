# Arquitectura técnica

## Vista generalr

```text
Navegador/PWA
  -> Nginx :8080 o proxy HTTPS local :4173
  -> Node.js HTTP :4175
  -> PostgreSQL :5432 interno
```

PostgreSQL no se publica al host en producción. El Compose de desarrollo fija el puerto publicado a `127.0.0.1`.

## Servicios

| Servicio              | Implementación      | Propósito                                                       | Puerto                                   |
| --------------------- | -------------------- | ---------------------------------------------------------------- | ---------------------------------------- |
| `frontend`          | Nginx/SPA/PWA        | Plantillas, CSS, JavaScript y proxy `/api`                     | `8080` interno                         |
| `backend`           | Node.js ES modules   | OAuth, sesiones, autorización, validación y reglas financieras | `4175` interno                         |
| `postgres`          | PostgreSQL 17 Alpine | Estado, usuarios, sesiones y auditoría                          | `5432` interno                         |
| `local-https-proxy` | Nginx unprivileged   | TLS local opcional                                               | `8443` interno / `4173` configurable |

## Base de datos

- No se usa ORM.
- El esquema compartido usa `public` salvo pruebas o configuración `PG_SCHEMA`.
- Los usuarios multiusuario usan esquemas `fisioclara_usuario_<id>_<hash>`.
- El backend usa `DATABASE_URL` con un rol sin privilegios DDL.
- Las migraciones usan `DATABASE_MIGRATIONS_URL`, que conserva privilegios administrativos separados.
- Las migraciones se ejecutan bajo bloqueo transaccional PostgreSQL.

## Flujo de datos

1. El navegador obtiene el estado remoto y mantiene una copia local.
2. Las mutaciones se sincronizan con `PUT /api/state`, incluyendo revisión optimista.
3. El backend valida estructura y relaciones antes de escribir PostgreSQL.
4. Las operaciones que cierran períodos protegen registros históricos.
5. Las métricas se calculan por rango en el servidor.
6. El frontend representa plantillas con escape HTML predeterminado.

## Seguridad

- Autenticación Google con PKCE, nonce, state y verificación de emisor.
- Sesiones aleatorias almacenadas como hash; cada pestaña usa su propia cookie `HttpOnly`, `SameSite=Lax` y `Secure` según entorno.
- CSRF en mutaciones con `X-CSRF-Token`.
- Identificador de pestaña vinculado a la sesión; las pestañas solo se notifican un reemplazo de sesión si corresponde a la misma cuenta.
- Authorization por rol para administración.
- Isolation por esquema y revisión optimista.
- Límites de tasa en API y OAuth.
- Cabezal CSP, HSTS, Permissions-Policy y cabeceras anti-sniffing.
