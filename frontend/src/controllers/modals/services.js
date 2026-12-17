import { formatearCOP } from "../../core/formatters.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { leerEnteroSeguro } from "../../domain/validation.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

/**
 * Abre el modal para crear o editar un servicio ofrecido en la clínica o a domicilio.
 * @param {string|null} servicioIdentificador Identificador del servicio o `null` para crear uno nuevo.
 * @param {object} [opciones] Opciones del modal (`onRender`).
 * @returns {void}
 */
export function abrirServicioModal(servicioIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = servicioIdentificador ? estado.servicios.find((s) => s.id === servicioIdentificador) : null;
  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-service", {
      title: existente ? "Editar servicio" : "Nuevo servicio",
      name: existente ? existente.nombre : "",
      price: existente ? existente.valor : 110000,
      surcharge: existente ? existente.recargoDomicilio || 0 : 0,
      duration: existente ? existente.duracionMin : 60,
      place: existente ? existente.lugar : "Domicilio",
      isEditing: Boolean(existente),
      canDelete: Boolean(existente)
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnSaveSrv").addEventListener("click", () => {
        const nombre = panel.querySelector("#srvNom").value.trim();
        const duracionMinimo = leerEnteroSeguro(panel.querySelector("#srvDur").value);
        const valor = leerEnteroSeguro(panel.querySelector("#srvVal").value);
        const rawRecargo = panel.querySelector("#srvDom").value;
        const recargoDomicilio = rawRecargo.trim() ? leerEnteroSeguro(rawRecargo) : 0;
        if (!nombre || !/\p{L}/u.test(nombre)) {
          mostrarToast("Escribe el nombre del servicio");
          return;
        }
        if (!Number.isInteger(duracionMinimo) || duracionMinimo < 1 || duracionMinimo > 1439) {
          mostrarToast("La duración debe estar entre 1 y 1.439 minutos");
          return;
        }
        if (valor === null || valor <= 0 || recargoDomicilio === null || recargoDomicilio < 0) {
          mostrarToast("El valor debe ser mayor a $0 y el recargo no puede ser negativo");
          return;
        }
        const payload = {
          nombre,
          duracionMin: duracionMinimo,
          valor,
          recargoDomicilio,
          lugar: panel.querySelector("#srvLug").value.trim() || "Domicilio"
        };
        if (existente) {
          const prev = `${existente.nombre} (${formatearCOP(existente.valor)})`;
          Object.assign(existente, payload);
          almacen.addAudit("Servicio editado", nombre, prev, formatearCOP(valor));
        } else {
          estado.servicios.push({ id: almacen.genId("srv"), ...payload });
          almacen.addAudit("Servicio creado", nombre, "—", formatearCOP(valor));
        }
        almacen.saveState();
        cerrar();
        mostrarToast("Servicio guardado");
        alRepresentar();
      });

      panel.querySelector("#btnDelSrv")?.addEventListener("click", (e) => {
        if (!confirmarDel) {
          confirmarDel = true;
          e.target.textContent = "Confirmar eliminación";
          return;
        }
        estado.servicios = estado.servicios.filter((s) => s.id !== existente.id);
        estado.pacientes.forEach((persona) => {
          persona.servicioIds = (persona.servicioIds || []).filter((identificador) => identificador !== existente.id);
        });
        almacen.addAudit("Servicio eliminado", existente.nombre, formatearCOP(existente.valor), "Eliminado");
        almacen.saveState();
        cerrar();
        mostrarToast("Servicio eliminado");
        alRepresentar();
      });
    }
  );
}
