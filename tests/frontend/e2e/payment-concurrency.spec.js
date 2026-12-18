import { expect, prueba } from "./playwright-api.js";

prueba("optimistic revisions reject a concurrent stale payment without duplicating writes", async ({ request }) => {
  const reset = await request.post("/api/state/reset");
  expect(reset.ok()).toBeTruthy();

  const inicialRespuesta = await request.get("/api/state");
  expect(inicialRespuesta.ok()).toBeTruthy();
  const inicial = await inicialRespuesta.json();
  const guardarCobro = (id, pagador) => request.put("/api/state", {
    data: {
      state: {
        ...structuredClone(inicial.state),
        cobros: [
          ...structuredClone(inicial.state.cobros),
          {
            id,
            citaId: null,
            fecha: inicial.state.meta.hoyISO,
            monto: 50000,
            medio: "Nequi",
            pagador,
            nota: "Prueba de concurrencia",
            esDevolucion: false
          }
        ]
      },
      expectedRevision: inicial.revision
    }
  });

  const respuestas = await Promise.all([
    guardarCobro("qa-concurrent-payment-1", "Cliente Uno"),
    guardarCobro("qa-concurrent-payment-2", "Cliente Dos")
  ]);
  expect(respuestas.map((respuesta) => respuesta.status()).sort()).toEqual([200, 409]);

  const persistidoRespuesta = await request.get("/api/state");
  expect(persistidoRespuesta.ok()).toBeTruthy();
  const persistido = await persistidoRespuesta.json();
  const cobrosQA = persistido.state.cobros.filter((pago) =>
    pago.id.startsWith("qa-concurrent-payment-")
  );
  expect(cobrosQA).toHaveLength(1);
  expect(cobrosQA[0].monto).toBe(50000);
});
