const MENSAJE_ERROR_INTERNO = "Error interno del servidor.";

export function crearErrorPublico(error) {
  const statusCode = Number.isInteger(error?.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
    ? error.statusCode
    : 500;
  const mensaje = statusCode >= 500
    ? MENSAJE_ERROR_INTERNO
    : typeof error?.message === "string" && error.message
      ? error.message
      : MENSAJE_ERROR_INTERNO;
  const body = { error: mensaje };
  if (statusCode === 409 && Number.isSafeInteger(error?.currentRevision)) {
    body.currentRevision = error.currentRevision;
  }
  return { statusCode, body };
}
