# Onboarding de FisioClara

## Arquitectura

El módulo se carga de forma diferida desde `main.js` y `admin.js`. Solo se inicia con una sesión configurada y un `userId` válido.

- `index.js`: punto de entrada y composición de dependencias.
- `config/tours.js`: recorridos declarativos, versionados por rol.
- `config/help-catalog.js`: vistas, subsecciones, modales, selectores, contenido contextual y recorridos asociados.
- `core/help-context.js`: resuelve el contexto visible y el selector apropiado para escritorio o móvil.
- `config/contextual-guides.js`: ayudas puntuales y llamadas a acción en empty states.
- `config/checklist.js`: primeros pasos calculados desde configuración real o recorridos practicados.
- `core/progress-store.js`: fuente remota por usuario y rol con caché local offline.
- `core/onboarding-service.js`: único servicio central para iniciar, pausar, omitir, reiniciar y consultar tours.
- `core/target-resolver.js`: espera objetivos visibles, navega a rutas, abre disclosures requeridos y permite cancelar esperas obsoletas.
- `core/focus-manager.js`: foco inicial, trampa de teclado y devolución del foco.
- `ui/*`: bienvenida, spotlight, panel de ayuda, guías contextuales y checklist.
- `onboarding.css`: estilos que reutilizan los tokens existentes.

No se agregó ninguna dependencia nueva.

## Crear un tour nuevo

Agrega una entrada al rol correspondiente en `config/tours.js`. Cada paso puede indicar ruta, subpestaña, selector, posición y si es opcional.
Asigna `group` para que aparezca ordenado dentro del centro de ayuda. Para controles que solo existen si hay datos previos, usa un `timeout` corto y un paso de ejemplo como alternativa; el recorrido no debe crear registros reales para hacerlos aparecer.

```js
{
  id: "mi-tour",
  version: 1,
  title: "Mi recorrido",
  group: "Dinero",
  route: "dinero",
  steps: [
    {
      route: "dinero",
      subtab: "ingresos",
      selector: "#btnAddManualIncome",
      title: "Registra ingresos",
      description: "Crea un ingreso manual desde esta acción.",
      action: "Registrar ingreso",
      placement: "bottom"
    }
  ]
}
```

El centro de ayuda lee automáticamente `obtenerTours(role)`: `group` determina la sección y el orden del arreglo determina el orden de las guías dentro de ella. Reserva el checklist para los primeros pasos necesarios; las funciones opcionales, como conectar Google Calendar, pueden aparecer como una guía de su sección sin convertirse en requisito.

Para volver a mostrar un tour a usuarios que ya lo vieron, incrementa `version`. El almacenamiento compara la versión guardada con la configuración actual.

Los recorridos pueden abrir formularios no destructivos para enseñar sus campos, pero nunca deben activar Guardar, Aplicar, Eliminar, Restablecer ni Aceptar en una confirmación. Los botones de eliminación con doble clic solo se resaltan y explican: automatizar el primer clic permitiría que volver atrás y avanzar ejecutase el segundo. Si una acción abre una confirmación de práctica sin iniciar una mutación, la guía debe cerrarla mediante Cancelar antes de navegar a otra sección.

## Reiniciar progreso en desarrollo

El servidor guarda el progreso en `onboarding_progress`, separado por `user_id` y `role`.
El navegador conserva una copia local con la clave:

```text
fisioclara_onboarding_v1:<userId>:<role>
```

Para reiniciar solo la caché local:

```js
Object.keys(localStorage)
  .filter((key) => key.startsWith("fisioclara_onboarding_v1"))
  .forEach((key) => localStorage.removeItem(key));
location.reload();
```

Para reiniciar progreso remoto y local, usa `service.resetProgress()` desde el servicio que devuelve `iniciarOnboarding`.

## Decisiones de diseño

- El backend usa `GET`, `PUT` y `DELETE /api/onboarding/progress`.
- PostgreSQL guarda `progress` como JSONB con revisión optimista, separado por usuario y rol.
- `localStorage` es una caché offline, no la fuente principal.
- Si el servidor no responde, el onboarding continúa con la caché y reintenta al siguiente cambio.
- Los conflictos de revisión se resuelven fusionando tours, guías y checklist por fecha.
- La clave local incluye `userId` y `role`, evitando que una cuenta reutilice el progreso de otra.
- Los componentes están escritos con DOM nativo para respetar el stack actual.
- El módulo se carga con `import()` diferido y el bundler propio fue adaptado para resolver imports dinámicos.
- El spotlight escucha scroll, resize y cambios de tamaño del target.
- Mientras busca un objetivo, el recorrido conserva controles para volver o salir. Si el objetivo desaparece o no está disponible, oculta el spotlight y permite avanzar, volver o salir; no completa pasos omitidos de forma automática. Los errores al navegar o resolver objetivos se registran y se presentan sin bloquear el recorrido.
- Los cambios de selector, identificadores de vistas y referencias a recorridos del catálogo se verifican en `tests/frontend/onboarding-config.test.js`. Al agregar una vista o un tour, actualiza el catálogo y su prueba en el mismo cambio; la interfaz no actualiza la ayuda por sí sola.
- En móvil el tooltip es compacto, se ancla arriba o abajo según la posición del objetivo y respeta las safe areas; escritorio conserva el posicionamiento actual.
- Los recorridos son de solo lectura: el overlay bloquea los controles de la aplicación y muestra ejemplos sin guardar datos.
- El checklist distingue entre pasos «Practicados» y pasos ya «Configurados» en los datos reales.
- Los errores de onboarding se registran en consola y no bloquean la aplicación.
- Los textos visibles están en español y usan los tokens existentes.
