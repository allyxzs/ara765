import { test } from "node:test";
import assert from "node:assert/strict";
import { criarServidor } from "../src/servidor.ts";
import { RUNBOOK_DEMO } from "../src/demo.ts";

test("health, demo, validar (embrulhado e direto) e página-cartão", async () => {
  const srv = criarServidor();
  await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
  const porta = (srv.address() as { port: number }).port;
  try {
    const health = await (await fetch(`http://127.0.0.1:${porta}/api/health`)).json() as any;
    assert.deepEqual(health, { ok: true, agente: "ara765", porta: 7650 });

    const demo = await (await fetch(`http://127.0.0.1:${porta}/api/demo`)).json() as any;
    assert.equal(demo.analise.nota, 39);
    assert.equal(demo.execucao.travariaEm, "isolar-primario");

    for (const corpo of [{ runbook: RUNBOOK_DEMO }, RUNBOOK_DEMO]) {
      const r = await (await fetch(`http://127.0.0.1:${porta}/api/validar`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
      })).json() as any;
      assert.equal(r.analise.veredito, "arriscado");
      assert.deepEqual(r.analise.riscoAlto, ["promover-replica"]);
    }

    const invalido = await fetch(`http://127.0.0.1:${porta}/api/validar`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{ops",
    });
    assert.equal(invalido.status, 400);

    const pagina = await (await fetch(`http://127.0.0.1:${porta}/`)).text();
    assert.match(pagina, /EM CASO DE INCIDENTE/);
    assert.match(pagina, /RISCO ALTO/);
    assert.match(pagina, /\/api\/validar/);
  } finally {
    srv.close();
  }
});
