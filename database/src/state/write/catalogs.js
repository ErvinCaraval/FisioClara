import { alternativoIdentificador, optionalFecha } from "../mapping.js";

/**
 * Persiste categorías de gastos, servicios y pacientes con sus servicios asignados.
 * @param {import("pg").PoolClient} cliente Cliente PostgreSQL transaccional.
 * @param {Object} estado Estado de aplicación.
 * @returns {Promise<{categoryIdFor: Function, serviceIds: Set<string>}>} Resolutor de categorías y conjunto de servicios.
 */
export async function escribirCatalogs(cliente, estado) {
  const categoriaMapear = new Map();
  const categoriaIds = new Set();
  for (const [indice, categoria] of (estado.categoriasGastos || []).entries()) {
    const identificador = alternativoIdentificador(categoria, "categoria", indice);
    categoriaIds.add(identificador);
    await cliente.query(
      `INSERT INTO categorias_gastos
         (id, sort_order, nombre, frecuencia, tipo, es_personalizada)
       VALUES ($1, $2, $3, $4, $5, FALSE)`,
      [identificador, indice, categoria.nombre, categoria.frecuencia || "Ocasional", categoria.tipo || "Sin clasificar"]
    );
    if (!categoriaMapear.has(categoria.nombre)) categoriaMapear.set(categoria.nombre, identificador);
  }
  let derivadoCategoriaIndice = 0;
  async function categoriaIdentificadorFor(nombre, tipo = "Sin clasificar") {
    const etiqueta = nombre || "Sin categoría";
    if (categoriaMapear.has(etiqueta)) return categoriaMapear.get(etiqueta);
    const categoriaTipo = ["Trabajo", "Personal", "Sin clasificar"].includes(tipo)
      ? tipo
      : "Sin clasificar";
    let identificador;
    do {
      identificador = `custom_category_${++derivadoCategoriaIndice}`;
    } while (categoriaIds.has(identificador));
    categoriaIds.add(identificador);
    await cliente.query(
      `INSERT INTO categorias_gastos
         (id, sort_order, nombre, frecuencia, tipo, es_personalizada)
       VALUES ($1, $2, $3, 'Ocasional', $4, TRUE)`,
      [identificador, (estado.categoriasGastos || []).length + derivadoCategoriaIndice - 1, etiqueta, categoriaTipo]
    );
    categoriaMapear.set(etiqueta, identificador);
    return identificador;
  }

  for (const [indice, servicio] of (estado.servicios || []).entries()) {
    await cliente.query(
      `INSERT INTO servicios
         (id, sort_order, nombre, duracion_min, valor, recargo_domicilio, lugar)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        alternativoIdentificador(servicio, "servicio", indice), indice, servicio.nombre,
        Math.round(Number(servicio.duracionMin) || 60),
        Math.round(Number(servicio.valor) || 0),
        Math.round(Number(servicio.recargoDomicilio) || 0),
        servicio.lugar || "Domicilio"
      ]
    );
  }

  for (const [indice, paciente] of (estado.pacientes || []).entries()) {
    const pacienteIdentificador = alternativoIdentificador(paciente, "paciente", indice);
    await cliente.query(
      `INSERT INTO pacientes
         (id, sort_order, nombre, iniciales, telefono, pagador, direccion, nota, activo, fecha_autorizacion)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        pacienteIdentificador, indice, paciente.nombre,
        paciente.iniciales || paciente.nombre.slice(0, 2).toUpperCase(),
        paciente.telefono || "", paciente.pagador || "El mismo paciente",
        paciente.direccion || "Domicilio", paciente.nota || "",
        paciente.activo !== false, optionalFecha(paciente.fechaAutorizacion)
      ]
    );
    for (const [servicioOrden, servicioIdentificador] of (paciente.servicioIds || []).entries()) {
      await cliente.query(
        "INSERT INTO paciente_servicios (paciente_id, servicio_id, sort_order) VALUES ($1, $2, $3)",
        [pacienteIdentificador, servicioIdentificador, servicioOrden]
      );
    }
  }

  const servicioIds = new Set((estado.servicios || []).map((servicio) => servicio.id));
  return { categoryIdFor: categoriaIdentificadorFor, serviceIds: servicioIds };
}
