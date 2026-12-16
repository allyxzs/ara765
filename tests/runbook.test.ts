import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analisar, executarDryRun, diasISO } from "../src/runbook.ts";
import { RUNBOOK_DEMO, relatorioDemo } from "../src/demo.ts";
import { graficoSVG } from "../src/grafico.ts";

const base = {
  nome: "Teste", servico: "api", ultimaValidacao: "2026-12-01", referencia: "2026-12-15",
  passos: [{
    id: "a", titulo: "Passo A", verificacao: "checar", esperado: "ok",
    critico: true, duracaoMin: 5, ultimaExecucao: "2026-12-10", resultado: "ok",
  }],
};

test("diasISO valida datas reais", () => {
  assert.equal(diasISO("2026-02-30"), null);
  assert.equal(diasISO("15/12/2026"), null);
  assert.equal(diasISO("2026-12-15T10:00:00Z")! - diasISO("2026-12-01")!, 14);
});

test("runbook saudável: nota 100, pronto para emergência", () => {
  const a = analisar(base);
  assert.equal(a.nota, 100);
  assert.equal(a.veredito, "pronto para emergência");
  assert.equal(a.idadeValidacaoDias, 14);
  assert.equal(a.tempoTotalMin, 5);
  assert.deepEqual(a.deducoes, []);
});

test("passo vencido (>90d) e nunca executado contam como vencidos", () => {
  const a = analisar({ ...base, passos: [
    { ...base.passos[0], id: "velho", ultimaExecucao: "2026-08-01" },
    { id: "novo", titulo: "Nunca", verificacao: "v", esperado: "e", critico: false, duracaoMin: 3 },
  ] });
  assert.deepEqual(a.vencidos, ["velho", "novo"]);
  assert.deepEqual(a.nuncaExecutados, ["novo"]);
  assert.equal(a.passos[0].idadeDias, 136);
  assert.equal(a.veredito, "vencido");
  assert.equal(a.nota, 100 - 8 - 8);
});

test("crítico sem verificação é risco alto e veredito arriscado", () => {
  const a = analisar({ ...base, passos: [{ ...base.passos[0], verificacao: undefined }] });
  assert.deepEqual(a.riscoAlto, ["a"]);
  assert.deepEqual(a.semVerificacao, ["a"]);
  assert.equal(a.veredito, "arriscado");
  assert.equal(a.nota, 100 - 6 - 12);
});

test("sem esperado, ids duplicados e falha anterior deduzem com motivo", () => {
  const a = analisar({ ...base, passos: [
    { ...base.passos[0], esperado: undefined, resultado: "falhou" },
    { ...base.passos[0] },
  ] });
  assert.deepEqual(a.idsDuplicados, ["a"]);
  assert.deepEqual(a.semEsperado, ["a"]);
  assert.equal(a.nota, 100 - 4 - 10 - 10);
  assert.ok(a.deducoes.every((d) => d.motivo.length > 0 && d.pontos > 0));
});

test("validação vencida deduz e estrutura quebrada é reportada", () => {
  const a = analisar({ nome: "", servico: "x", ultimaValidacao: "2026-01-01", referencia: "2026-12-15", passos: [] });
  assert.equal(a.validacaoVencida, true);
  assert.ok(a.errosEstrutura.some((e) => e.includes("nome")));
  assert.ok(a.errosEstrutura.some((e) => e.includes("sem passos")));
  assert.equal(a.nota, 100 - 50 - 25);
});

test("dry-run mostra onde travaria e não trava em runbook saudável", () => {
  const ok = executarDryRun(base);
  assert.equal(ok.travariaEm, null);
  assert.equal(ok.etapas[0].status, "ok");
  const demo = executarDryRun(RUNBOOK_DEMO);
  // isolar-primario é crítico vencido: primeira trava, antes do promover-replica.
  assert.equal(demo.travariaEm, "isolar-primario");
  assert.equal(demo.etapas[2].status, "travaria"); // crítico, nunca executado, sem verificação
  assert.match(demo.etapas[2].motivos.join(" "), /sem verificação/);
  assert.equal(demo.tempoTotalMin, 48);
});

test("demo: números conferidos e exemplo idêntico ao embutido", () => {
  const { analise } = relatorioDemo();
  assert.equal(analise.idadeValidacaoDias, 117);
  assert.equal(analise.nota, 39);
  assert.equal(analise.veredito, "arriscado");
  assert.deepEqual(analise.vencidos, ["isolar-primario", "promover-replica", "comunicar-status"]);
  assert.deepEqual(analise.riscoAlto, ["promover-replica"]);
  const exemplo = JSON.parse(readFileSync(new URL("../exemplo/runbook.json", import.meta.url), "utf8"));
  assert.deepEqual(exemplo, JSON.parse(JSON.stringify(RUNBOOK_DEMO)));
});

test("grafico determinístico e igual ao asset", () => {
  const svg = graficoSVG();
  assert.equal(svg, graficoSVG());
  assert.match(svg, /limite 90 dias/);
  assert.match(svg, /nunca executado/);
  const asset = readFileSync(new URL("../assets/grafico.svg", import.meta.url), "utf8");
  assert.equal(svg, asset);
});
