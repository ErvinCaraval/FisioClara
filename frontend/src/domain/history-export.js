const ENCODER = new TextEncoder();
const CRC32_TABLE = new Uint32Array(256);

for (let index = 0; index < CRC32_TABLE.length; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  CRC32_TABLE[index] = value >>> 0;
}

function escaparXML(valor) {
  const validoXML = [...String(valor ?? "")]
    .filter((caracter) => {
      const codigo = caracter.codePointAt(0);
      return codigo === 0x09 || codigo === 0x0a || codigo === 0x0d ||
        (codigo >= 0x20 && codigo <= 0xd7ff) ||
        (codigo >= 0xe000 && codigo <= 0xfffd) ||
        (codigo >= 0x10000 && codigo <= 0x10ffff);
    })
    .join("");
  return validoXML
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function columnaExcel(numero) {
  let columna = "";
  let valor = numero;
  while (valor > 0) {
    const resto = (valor - 1) % 26;
    columna = String.fromCharCode(65 + resto) + columna;
    valor = Math.floor((valor - 1) / 26);
  }
  return columna;
}

function crearCelda(valor, fila, columna, estilosNumericos = new Set()) {
  if (valor === null || valor === undefined || valor === "") return "";
  const referencia = `${columnaExcel(columna + 1)}${fila}`;
  if (typeof valor === "number" && Number.isFinite(valor)) {
    const estilo = estilosNumericos.has(columna) ? ' s="3"' : "";
    return `<c r="${referencia}"${estilo}><v>${valor}</v></c>`;
  }
  return `<c r="${referencia}" t="inlineStr"><is><t xml:space="preserve">${escaparXML(valor)}</t></is></c>`;
}

function crearHojaXML({ filas, anchos, columnasMoneda = [] }) {
  const moneda = new Set(columnasMoneda);
  const filasXML = filas.map((fila, indice) => {
    const numeroFila = indice + 1;
    const estiloFila = indice === 0 ? 2 : indice === 3 ? 1 : 0;
    const celdas = fila.map((valor, columna) => {
      const celda = crearCelda(valor, numeroFila, columna, moneda);
      if (!celda || estiloFila === 0) return celda;
      return celda.replace("<c ", `<c s="${estiloFila}" `).replace(/ s="3"/, "");
    }).join("");
    return `<row r="${numeroFila}">${celdas}</row>`;
  }).join("");
  const columnasXML = anchos.map((ancho, indice) =>
    `<col min="${indice + 1}" max="${indice + 1}" width="${ancho}" customWidth="1"/>`
  ).join("");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${columnasXML}</cols>
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <sheetData>${filasXML}</sheetData>
  <autoFilter ref="A4:${columnaExcel(filas[3]?.length || 1)}${filas.length}"/>
</worksheet>`;
}

function crearFilasResumen(periodos) {
  return [
    ["Historial financiero · FisioClara"],
    ["Períodos incluidos", periodos.length],
    [],
    [
      "Período",
      "Inicio",
      "Fin",
      "Fecha de cierre",
      "Movimientos",
      "Ingresos brutos (COP)",
      "Devoluciones (COP)",
      "Ingresos netos (COP)",
      "Gastos pagados (COP)",
      "Gastos pendientes (COP)",
      "Saldo antes del diezmo (COP)",
      "Diezmo registrado (COP)",
      "Diezmo entregado (COP)",
      "Diezmo pendiente (COP)",
      "Aportes a reglas automáticas (COP)",
      "Disponible después del diezmo y aportes (COP)",
      "Saldo después del diezmo (COP)"
    ],
    ...periodos.map((periodo) => [
      periodo.label,
      periodo.start,
      periodo.end,
      periodo.closedOn,
      periodo.movementCount,
      periodo.grossIncomeAmount,
      periodo.refundAmount,
      periodo.incomeAmount,
      periodo.expenseAmount,
      periodo.pendingExpenseAmount,
      periodo.netAmount,
      periodo.titheAmount,
      periodo.titheDeliveredAmount,
      periodo.tithePendingAmount,
      periodo.ruleContributionAmount,
      periodo.availableAfterSavingsAmount,
      periodo.netAfterTitheAmount
    ])
  ];
}

function crearFilasMovimientos(periodos) {
  const filas = [
    ["Movimientos archivados · FisioClara"],
    ["Períodos incluidos", periodos.length],
    [],
    ["Período", "Inicio", "Fin", "Fecha", "Tipo", "Movimiento", "Detalle", "Estado", "Monto (COP)", "ID"]
  ];
  for (const periodo of periodos) {
    for (const movimiento of periodo.exportMovements) {
      filas.push([
        periodo.label,
        periodo.start,
        periodo.end,
        movimiento.dateISO,
        movimiento.type,
        movimiento.title,
        movimiento.detail,
        movimiento.status,
        movimiento.amountNumber,
        movimiento.id
      ]);
    }
  }
  return filas;
}

function crearEstilosXML() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;[Red]-#,##0"/></numFmts>
  <fonts count="3">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Calibri"/></font>
    <font><b/><color rgb="FF17324D"/><sz val="16"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF176B72"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left/><right/><top/><bottom style="thin"><color rgb="FFD7E1E8"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function calcularCRC32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function crearZIP(archivos) {
  const entradasLocales = [];
  const entradasCentrales = [];
  let offset = 0;

  for (const [ruta, contenido] of archivos) {
    const nombre = ENCODER.encode(ruta);
    const bytes = typeof contenido === "string" ? ENCODER.encode(contenido) : contenido;
    const crc = calcularCRC32(bytes);
    const local = new Uint8Array(30 + nombre.length + bytes.length);
    const vistaLocal = new DataView(local.buffer);
    vistaLocal.setUint32(0, 0x04034b50, true);
    vistaLocal.setUint16(4, 20, true);
    vistaLocal.setUint16(6, 0x0800, true);
    vistaLocal.setUint16(8, 0, true);
    vistaLocal.setUint16(10, 0, true);
    vistaLocal.setUint16(12, 0x0021, true);
    vistaLocal.setUint32(14, crc, true);
    vistaLocal.setUint32(18, bytes.length, true);
    vistaLocal.setUint32(22, bytes.length, true);
    vistaLocal.setUint16(26, nombre.length, true);
    vistaLocal.setUint16(28, 0, true);
    local.set(nombre, 30);
    local.set(bytes, 30 + nombre.length);
    entradasLocales.push(local);

    const central = new Uint8Array(46 + nombre.length);
    const vistaCentral = new DataView(central.buffer);
    vistaCentral.setUint32(0, 0x02014b50, true);
    vistaCentral.setUint16(4, 20, true);
    vistaCentral.setUint16(6, 20, true);
    vistaCentral.setUint16(8, 0x0800, true);
    vistaCentral.setUint16(10, 0, true);
    vistaCentral.setUint16(12, 0, true);
    vistaCentral.setUint16(14, 0x0021, true);
    vistaCentral.setUint32(16, crc, true);
    vistaCentral.setUint32(20, bytes.length, true);
    vistaCentral.setUint32(24, bytes.length, true);
    vistaCentral.setUint16(28, nombre.length, true);
    vistaCentral.setUint16(30, 0, true);
    vistaCentral.setUint16(32, 0, true);
    vistaCentral.setUint16(34, 0, true);
    vistaCentral.setUint16(36, 0, true);
    vistaCentral.setUint32(38, 0, true);
    vistaCentral.setUint32(42, offset, true);
    central.set(nombre, 46);
    entradasCentrales.push(central);
    offset += local.length;
  }

  const tamanoCentral = entradasCentrales.reduce((total, entrada) => total + entrada.length, 0);
  const cierre = new Uint8Array(22);
  const vistaCierre = new DataView(cierre.buffer);
  vistaCierre.setUint32(0, 0x06054b50, true);
  vistaCierre.setUint16(4, 0, true);
  vistaCierre.setUint16(6, 0, true);
  vistaCierre.setUint16(8, entradasCentrales.length, true);
  vistaCierre.setUint16(10, entradasCentrales.length, true);
  vistaCierre.setUint32(12, tamanoCentral, true);
  vistaCierre.setUint32(16, offset, true);
  vistaCierre.setUint16(20, 0, true);

  const total = offset + tamanoCentral + cierre.length;
  const resultado = new Uint8Array(total);
  let cursor = 0;
  for (const entrada of entradasLocales) {
    resultado.set(entrada, cursor);
    cursor += entrada.length;
  }
  for (const entrada of entradasCentrales) {
    resultado.set(entrada, cursor);
    cursor += entrada.length;
  }
  resultado.set(cierre, cursor);
  return resultado;
}

/**
 * Construye un libro Excel (`.xlsx`) en memoria con el resumen de períodos cerrados y el detalle de movimientos.
 * @param {object[]} periodos Colección de períodos cerrados del historial.
 * @returns {Uint8Array} Archivo XLSX binario listo para descarga.
 */
export function construirHistorialXLSX(periodos) {
  const hojas = [
    {
      nombre: "Resumen de períodos",
      filas: crearFilasResumen(periodos),
      anchos: [32, 13, 13, 16, 13, 20, 19, 20, 20, 22, 24, 21, 21, 20, 24, 31, 25],
      columnasMoneda: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    },
    {
      nombre: "Movimientos",
      filas: crearFilasMovimientos(periodos),
      anchos: [32, 13, 13, 13, 18, 24, 48, 18, 18, 24],
      columnasMoneda: [8]
    }
  ];
  const libro = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${hojas.map((hoja, indice) => `<sheet name="${escaparXML(hoja.nombre)}" sheetId="${indice + 1}" r:id="rId${indice + 1}"/>`).join("")}</sheets>
</workbook>`;
  const relaciones = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${hojas.map((_, indice) => `<Relationship Id="rId${indice + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${indice + 1}.xml"/>`).join("")}
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  const archivos = [
    ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${hojas.map((_, indice) => `<Override PartName="/xl/worksheets/sheet${indice + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`],
    ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`],
    ["xl/workbook.xml", libro],
    ["xl/_rels/workbook.xml.rels", relaciones],
    ["xl/styles.xml", crearEstilosXML()],
    ...hojas.map((hoja, indice) => [
      `xl/worksheets/sheet${indice + 1}.xml`,
      crearHojaXML(hoja)
    ])
  ];

  return crearZIP(archivos);
}
