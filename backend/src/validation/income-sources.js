import {
  verificar,
  verificarSoloKeys,
  verificarTexto,
  verificarBooleano
} from "./primitives.js";

export function validarFuentesIngresos(payload) {
  const identificadores = new Set();
  const nombres = new Set();

  for (const fuente of payload.fuentesIngresos || []) {
    verificarSoloKeys(
      fuente,
      new Set(["id", "nombre", "descripcion", "color", "activa", "creadoEn"]),
      "fuentes de ingresos"
    );
    verificarTexto(fuente.id, "El id de la fuente de ingresos", { requerido: true });
    verificar(!identificadores.has(fuente.id), `Hay ids duplicados en fuentesIngresos: ${fuente.id}.`);
    identificadores.add(fuente.id);

    verificarTexto(fuente.nombre, `Nombre de la fuente ${fuente.id}`, { requerido: true });
    verificar(fuente.nombre.trim().length <= 80, `El nombre de la fuente ${fuente.id} supera 80 caracteres.`);
    const nombreNormalizado = fuente.nombre.normalize("NFKC").trim().toLocaleLowerCase("es-CO");
    verificar(!nombres.has(nombreNormalizado), `Ya existe una fuente de ingresos llamada "${fuente.nombre.trim()}".`);
    nombres.add(nombreNormalizado);

    if (fuente.descripcion !== undefined) {
      verificarTexto(fuente.descripcion, `Descripción de la fuente ${fuente.id}`);
      verificar(fuente.descripcion.length <= 500, `La descripción de la fuente ${fuente.id} supera 500 caracteres.`);
    }
    verificar(
      typeof fuente.color === "string" && /^#[\da-fA-F]{6}$/.test(fuente.color),
      `El color de la fuente ${fuente.id} debe ser un hexadecimal válido.`
    );
    verificarBooleano(fuente.activa, `El estado de la fuente ${fuente.id}`);
    verificar(
      typeof fuente.creadoEn === "string" && Number.isFinite(Date.parse(fuente.creadoEn)),
      `La fecha de creación de la fuente ${fuente.id} no es válida.`
    );
  }
}
