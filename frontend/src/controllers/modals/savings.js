import { formatearCOP, normalizarTextoClave } from "../../core/formatters.js";
import { agregarDiasISO, formatearFechaCorto } from "../../core/periods.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { PERIODO_FRECUENCIA_POR_OPCION, PERIODO_OPCIONES } from "../../config/constants.js";
import { esValidoISOFecha } from "../../domain/dates.js";
import { leerEnteroSeguro, leerNumeroFinito } from "../../domain/validation.js";
import { asegurarPeriodoAbierto, obtenerContextoPeriodo } from "../../core/financial-periods.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

/**
 * Abre el modal para crear o configurar un apartado de ahorro o la regla de diezmo.
 * @param {string|null} apIdentificador Identificador del apartado a editar o `null` para crear uno nuevo.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirApartadoModal(
  apIdentificador,
  { onRender: alRepresentar = () => {}, periodContext = null } = {}
) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = apIdentificador ? estado.apartados.find((a) => a.id === apIdentificador) : null;
  const esDiezmo = Boolean(existente && existente.id === "apa_diezmo");
  const periodoActual = obtenerContextoPeriodo(estado, periodContext);
  const periodoOpcion = PERIODO_OPCIONES.find(({ id }) => id === periodoActual.opcion);
  const periodoFrecuencia = PERIODO_FRECUENCIA_POR_OPCION[periodoActual.opcion];
  const etiquetaPeriodoActual = `${periodoOpcion?.label || "Período"} · ${formatearFechaCorto(periodoActual.inicio)}–${formatearFechaCorto(periodoActual.fin)}`;
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-apartado", {
      title: existente ? "Editar apartado" : "Crear apartado",
      isNew: !existente,
      name: existente ? existente.nombre : "",
      value: existente ? existente.valor : 5,
      destination: existente ? existente.destino || "" : "Bolsillo personal",
      tithePeriod: etiquetaPeriodoActual,
      submitLabel: existente ? "Guardar cambios" : "Crear apartado",
      canDelete: Boolean(existente && !esDiezmo),
      isTithe: esDiezmo
    }),
    (panel, cerrar) => {
      const tipoEl = panel.querySelector("#apTipo");
      const valorEl = panel.querySelector("#apVal");
      const baseEl = panel.querySelector("#apBase");
      const baseGrupo = panel.querySelector("#apBaseGroup");
      const diezmoEstadoEl = panel.querySelector("#apTitheStatus");

      if (existente) {
        tipoEl.value = existente.tipo || "porcentaje";
        if (baseEl) baseEl.value = existente.base || "c";
        if (diezmoEstadoEl) diezmoEstadoEl.value = existente.estado || "activa";
      }

      const sincronizacionBaseVisibility = () => {
        baseGrupo?.classList.toggle("hidden", tipoEl.value === "fijo");
        valorEl.max = tipoEl.value === "porcentaje" ? "100" : "";
        valorEl.min = tipoEl.value === "porcentaje" ? "0" : "1";
        valorEl.step = tipoEl.value === "porcentaje" ? "any" : "1000";
      };
      sincronizacionBaseVisibility();
      tipoEl.addEventListener("change", sincronizacionBaseVisibility);

      panel.querySelector("#btnSaveAp").addEventListener("click", () => {
        const nombre = panel.querySelector("#apNom").value.trim();
        const tipo = tipoEl.value;
        const valor = tipo === "porcentaje"
          ? leerNumeroFinito(valorEl.value)
          : leerEnteroSeguro(valorEl.value);
        const base = baseEl?.value || existente?.base || "c";
        const destinoEl = panel.querySelector("#apDestino");
        const destino = destinoEl?.value.trim() || "Bolsillo personal";
        const frecuencia = esDiezmo ? periodoFrecuencia : existente?.frecuencia;

        if (!nombre) {
          mostrarToast("Escribe un nombre para el apartado");
          return;
        }
        if (valor === null || valor <= 0) {
          mostrarToast("Ingresa un valor mayor a 0");
          return;
        }
        if (!["porcentaje", "fijo"].includes(tipo) || (tipo === "porcentaje" && valor > 100)) {
          mostrarToast("El porcentaje debe ser mayor a 0 y no superar el 100%");
          return;
        }

        const nombreNormalizado = normalizarTextoClave(nombre);
        const duplicado = estado.apartados.some(
          (apartado) =>
            apartado.id !== existente?.id && normalizarTextoClave(apartado.nombre) === nombreNormalizado
        );
        if (duplicado) {
          mostrarToast("Ya existe un apartado con ese nombre");
          return;
        }

        if (esDiezmo && !frecuencia) {
          mostrarToast("No se pudo identificar el período financiero seleccionado");
          return;
        }

        if (existente) {
          if (esDiezmo && !asegurarPeriodoAbierto(estado, periodoActual)) {
            mostrarToast("No se puede cambiar el diezmo de un período cerrado");
            return;
          }
          existente.nombre = nombre;
          existente.tipo = tipo;
          existente.valor = valor;
          existente.base = base;
          if (!esDiezmo) existente.destino = destino;
          if (esDiezmo) {
            existente.frecuencia = frecuencia;
            existente.estado = diezmoEstadoEl?.value || "activa";
            existente.configuraciones = Array.isArray(existente.configuraciones) ? existente.configuraciones : [];
            const fechaAnterior = agregarDiasISO(periodoActual.inicio, -1);
            const configuracionAnterior = existente.configuraciones
              .filter((configuracion) => configuracion.fechaEfectiva <= fechaAnterior)
              .sort((a, b) => a.fechaEfectiva.localeCompare(b.fechaEfectiva))
              .at(-1) || (existente.configuraciones.length ? null : existente);
            if (
              configuracionAnterior &&
              !existente.configuraciones.some(
                (configuracion) => configuracion.fechaEfectiva === fechaAnterior
              )
            ) {
              existente.configuraciones.push({
                id: almacen.genId("titcfg"),
                fechaEfectiva: fechaAnterior,
                tipo: configuracionAnterior.tipo || existente.tipo,
                valor: configuracionAnterior.valor ?? existente.valor,
                frecuencia: configuracionAnterior.frecuencia || existente.frecuencia || "Mensual",
                estado: configuracionAnterior.estado || existente.estado || "activa",
                ...(configuracionAnterior.fechaInicio || existente.fechaInicio
                  ? { fechaInicio: configuracionAnterior.fechaInicio || existente.fechaInicio }
                  : {}),
                ...(configuracionAnterior.primeraAplicacion || existente.primeraAplicacion
                  ? { primeraAplicacion: configuracionAnterior.primeraAplicacion || existente.primeraAplicacion }
                  : {}),
                ...(configuracionAnterior.fechaFin || existente.fechaFin
                  ? { fechaFin: configuracionAnterior.fechaFin || existente.fechaFin }
                  : {})
              });
            }
            existente.configuraciones.push({
              id: almacen.genId("titcfg_new"),
              fechaEfectiva: periodoActual.inicio,
              tipo,
              valor,
              frecuencia,
              estado: existente.estado
            });
          }
          almacen.addAudit("Editar apartado", nombre, "—", tipo === "porcentaje" ? `${valor}%` : formatearCOP(valor));
          almacen.saveState();
          cerrar();
          mostrarToast("Apartado actualizado");
          alRepresentar();
          return;
        }

        estado.apartados.push({
          id: almacen.genId("apa"),
          nombre,
          tipo,
          valor,
          base,
          destino,
          entregas: []
        });
        almacen.addAudit("Crear apartado", nombre, "—", tipo === "porcentaje" ? `${valor}%` : formatearCOP(valor));
        almacen.saveState();
        cerrar();
        mostrarToast("Apartado creado");
        alRepresentar();
      });

      panel.querySelector("#btnDelAp")?.addEventListener("click", (e) => {
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.apartados = estado.apartados.filter((a) => a.id !== existente.id);
        almacen.addAudit("Eliminar apartado", existente.nombre, "Activo", "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Apartado eliminado");
        alRepresentar();
      });
    }
  );
}

/**
 * Abre el modal para registrar un aporte manual hacia un apartado existente.
 * @param {string} apIdentificador Identificador del apartado destino.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirAporteApartadoModal(apIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const apartado = estado.apartados.find((elemento) => elemento.id === apIdentificador);
  if (!apartado) return;

  abrirPanel(
    representarPlantilla("modal-aporte-apartado", {
      name: apartado.nombre,
      defaultDate: estado.meta.hoyISO
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnGuardarAporte").addEventListener("click", () => {
        const fecha = panel.querySelector("#aporteFecha").value;
        const monto = leerEnteroSeguro(panel.querySelector("#aporteMonto").value);
        if (!esValidoISOFecha(fecha) || monto === null || monto <= 0) {
          mostrarToast("Indica una fecha válida y un monto mayor a $0");
          return;
        }

        apartado.entregas = Array.isArray(apartado.entregas) ? apartado.entregas : [];
        const duplicated = apartado.entregas.some((entrega) =>
          entrega.fecha === fecha && Math.round(Number(entrega.monto) || 0) === monto
        );
        if (duplicated) {
          mostrarToast("Ese aporte ya fue registrado");
          return;
        }
        const periodosCoincidentes = (estado.periodosFinancieros || []).filter(
          (periodo) =>
            periodo.estado === "cerrado" &&
            fecha >= periodo.inicio &&
            fecha <= periodo.fin
        );
        apartado.entregas.push({
          id: almacen.genId("ent"),
          fecha,
          monto,
          ...(periodosCoincidentes.length === 1
            ? { periodoId: periodosCoincidentes[0].id }
            : {}),
          nombreRegla: apartado.nombre
        });
        almacen.addAudit("Aporte a apartado", apartado.nombre, "—", formatearCOP(monto));
        almacen.saveState();
        cerrar();
        mostrarToast("Aporte real registrado");
        alRepresentar();
      });
    }
  );
}

