export function enviarJson(res, estadoCodigo, cuerpo) {
  const payload = JSON.stringify(cuerpo);
  res.writeHead(estadoCodigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(payload);
}
