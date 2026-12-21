export function validarBaseDatosQa(urlString) {
  let url;
  try {
    url = new URL(urlString);
  } catch {
    throw new Error("QA requiere una URL válida para una base de datos local desechable.");
  }

  let database;
  try {
    database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  } catch {
    throw new Error("QA requiere un nombre de base de datos válido.");
  }
  const isLocalHost = (value) => {
    const host = value.replace(/^\[|\]$/g, "").toLowerCase();
    return !host || host.startsWith("/") || ["localhost", "127.0.0.1", "::1"].includes(host);
  };
  const hosts = [url.hostname, ...url.searchParams.getAll("host")];
  const unsupportedRouting = url.searchParams.has("hostaddr") || url.searchParams.has("service");
  const hostLocal = !unsupportedRouting && hosts.every(isLocalHost);
  const databaseQa = /(^|[_-])(local|development|dev|test|testing|qa)([_-]|$)/i.test(database);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !hostLocal || !databaseQa) {
    throw new Error(
      "Operación destructiva de QA bloqueada: usa una base PostgreSQL local cuyo nombre identifique un entorno local, QA o test."
    );
  }
  return true;
}

export function validarEntornoQa(databaseUrl, migrationDatabaseUrl = databaseUrl) {
  validarBaseDatosQa(databaseUrl);
  validarBaseDatosQa(migrationDatabaseUrl);
}
