import { formatearCOP } from "../../core/formatters.js";
import { obtenerAlmacen } from "../../core/store.js";
import { representarPlantilla } from "../../core/templates.js";
import { obtenerServicioPrecio, conciliarCitaSeries } from "../../domain/appointments.js";
import { esNombrePersonaValido, esTelefonoValido } from "../../domain/validation.js";
import { abrirPanel } from "../../ui/modal.js";
import { mostrarToast } from "../../ui/toast.js";

/**
 * Abre el modal para crear o editar una persona/paciente y sus servicios asignados.
 * @param {string|null} personaIdentificador ID del paciente a editar o `null` para uno nuevo.
 * @param {Function|null} [alGuardadoRetrollamada] Callback opcional `(persona) => void` tras guardar.
 * @param {{onRender?: Function, stack?: boolean}} [opciones]
 * @returns {void}
 */
export function abrirPersonaModal(personaIdentificador, alGuardadoRetrollamada, { onRender: alRepresentar = () => {}, stack = false } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const existente = personaIdentificador ? estado.pacientes.find((persona) => persona.id === personaIdentificador) : null;
  const asignadoServicioIds = new Set(existente?.servicioIds || []);

  const servicios = estado.servicios.map((servicio) => ({
    id: servicio.id,
    checked: asignadoServicioIds.has(servicio.id),
    name: servicio.nombre,
    priceFormatted: formatearCOP(obtenerServicioPrecio(servicio)),
    duration: servicio.duracionMin
  }));

  let confirmarDel = false;

  abrirPanel(
    representarPlantilla("modal-person", {
      title: existente ? "Editar paciente" : "Nuevo paciente",
      name: existente ? existente.nombre : "",
      initials: existente ? existente.iniciales : "",
      hasServices: servicios.length > 0,
      services: servicios,
      phone: existente ? existente.telefono : "",
      payer: existente ? existente.pagador : "El mismo paciente",
      address: existente ? existente.direccion : "",
      note: existente ? existente.nota : "",
      isEdit: Boolean(existente),
      isActive: existente ? existente.activo : true,
      appointmentCount: existente ? estado.citas.filter((cita) => cita.pacienteId === existente.id).length : 0,
      submitLabel: existente ? "Guardar cambios" : "Guardar paciente"
    }),
    (panel, cerrar) => {
      let esActivo = existente ? existente.activo : true;
      panel.querySelector("#npActivo")?.addEventListener("click", (evento) => {
        esActivo = !esActivo;
        evento.target.classList.toggle("on", esActivo);
        evento.target.setAttribute("aria-checked", esActivo ? "true" : "false");
      });

      panel.querySelector("#btnSavePac").addEventListener("click", () => {
        const nombre = panel.querySelector("#npNom").value.trim();
        if (!esNombrePersonaValido(nombre)) {
          mostrarToast("Escribe un nombre válido sin números");
          return;
        }
        const telefono = panel.querySelector("#npTel").value.trim();
        if (!esTelefonoValido(telefono)) {
          mostrarToast("Escribe un teléfono válido o déjalo vacío");
          return;
        }
        const servicioIds = [...panel.querySelectorAll("[data-person-service]:checked")]
          .map((entrada) => entrada.getAttribute("data-person-service"))
          .filter((servicioIdentificador) => estado.servicios.some((servicio) => servicio.id === servicioIdentificador));
        if (estado.servicios.length > 0 && !servicioIds.length) {
          mostrarToast("Asigna al menos un servicio a este paciente");
          return;
        }
        const payload = {
          nombre: nombre,
          iniciales: panel.querySelector("#npIni").value.trim() || nombre.slice(0, 2).toUpperCase(),
          telefono: telefono || "Sin registrar",
          pagador: panel.querySelector("#npPag").value.trim() || "El mismo paciente",
          servicioIds: servicioIds,
          direccion: panel.querySelector("#npDir").value.trim() || "Domicilio",
          nota: panel.querySelector("#npNota").value.trim(),
          activo: esActivo
        };
        let guardadoPersona = existente;
        if (existente) {
          Object.assign(existente, payload);
          almacen.addAudit("Persona editada", nombre, "—", "Actualizada");
        } else {
          guardadoPersona = {
            id: almacen.genId("pac"),
            fechaAutorizacion: estado.meta.hoyISO,
            ...payload
          };
          estado.pacientes.push(guardadoPersona);
          almacen.addAudit("Persona creada", nombre, "—", "Activa");
        }
        almacen.saveState();
        cerrar();
        mostrarToast("Paciente guardado");
        if (alGuardadoRetrollamada) alGuardadoRetrollamada(guardadoPersona);
        else alRepresentar();
      });

      panel.querySelector("#btnDeletePac")?.addEventListener("click", (evento) => {
        if (!confirmarDel) {
          confirmarDel = true;
          const citasAsociadas = estado.citas.filter((cita) => cita.pacienteId === existente.id).length;
          evento.target.textContent = citasAsociadas > 0
            ? `Confirmar: eliminar paciente y ${citasAsociadas} citas`
            : "Confirmar: eliminar paciente";
          return;
        }
        estado.pacientes = estado.pacientes.filter((persona) => persona.id !== existente.id);
        estado.citas = estado.citas.filter((cita) => cita.pacienteId !== existente.id);
        conciliarCitaSeries(estado);
        almacen.addAudit("Persona eliminada", existente.nombre, "Activa", "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Se eliminaron el paciente y sus citas.");
        alRepresentar();
      });
    },
    { stack }
  );
}

/**
 * Abre un modal de confirmación para eliminar una persona junto con sus citas asociadas.
 * @param {string} personaIdentificador ID de la persona.
 * @param {{onRender?: Function}} [opciones]
 * @returns {void}
 */
export function abrirConfirmarEliminarPersonaModal(personaIdentificador, { onRender: alRepresentar = () => {} } = {}) {
  const almacen = obtenerAlmacen();
  const estado = almacen.getState();
  const persona = estado.pacientes.find((elemento) => elemento.id === personaIdentificador);
  if (!persona) return;
  const citaCantidad = estado.citas.filter((cita) => cita.pacienteId === persona.id).length;

  abrirPanel(
    representarPlantilla("modal-person-delete-confirm", {
      name: persona.nombre,
      appointmentCount: citaCantidad
    }),
    (panel, cerrar) => {
      panel.querySelector("#btnConfDelPac").addEventListener("click", () => {
        estado.pacientes = estado.pacientes.filter((elemento) => elemento.id !== persona.id);
        estado.citas = estado.citas.filter((cita) => cita.pacienteId !== persona.id);
        conciliarCitaSeries(estado);
        almacen.addAudit("Persona eliminada", persona.nombre, `${citaCantidad} citas`, "Eliminada");
        almacen.saveState();
        cerrar();
        mostrarToast("Se eliminaron el paciente y sus citas.");
        alRepresentar();
      });
    }
  );
}
