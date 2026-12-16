// ARA 765 — Runbooks Vivos: núcleo puro (só stdlib, zero dependências).
// Valida um runbook de emergência e calcula prontidão: idade da validação,
// passos vencidos (>90 dias ou nunca executados), verificações faltando,
// risco alto (crítico sem verificação), ids duplicados e nota 0–100.

export const LIMITE_DIAS = 90;

export interface Passo {
  id: string;
  titulo: string;
  comando?: string;
  verificacao?: string;
  esperado?: string;
  critico: boolean;
  duracaoMin: number;
  ultimaExecucao?: string;
  resultado?: string;
}

export interface Runbook {
  nome: string;
  servico: string;
  ultimaValidacao: string;
  referencia: string;
  passos: Passo[];
}

export interface PassoAnalisado {
  id: string;
  titulo: string;
  critico: boolean;
  duracaoMin: number;
  idadeDias: number | null; // null = nunca executado
  vencido: boolean;
  nuncaExecutado: boolean;
  semVerificacao: boolean;
  semEsperado: boolean;
  riscoAlto: boolean;
  problemas: string[];
}

export interface Deducao { motivo: string; pontos: number }

export type Veredito = "pronto para emergência" | "vencido" | "arriscado";

export interface Analise {
  nome: string;
  servico: string;
  referencia: string;
  idadeValidacaoDias: number | null;
  validacaoVencida: boolean;
  totalPassos: number;
  vencidos: string[];
  nuncaExecutados: string[];
  semVerificacao: string[];
  semEsperado: string[];
  riscoAlto: string[];
  idsDuplicados: string[];
  tempoTotalMin: number;
  nota: number;
  deducoes: Deducao[];
  veredito: Veredito;
  errosEstrutura: string[];
  passos: PassoAnalisado[];
}

export interface EtapaDryRun {
  ordem: number;
  id: string;
  titulo: string;
  comando: string | null;
  verificacao: string | null;
  esperado: string | null;
  duracaoMin: number;
  status: "ok" | "atencao" | "travaria";
  motivos: string[];
}

export interface DryRun {
  nome: string;
  etapas: EtapaDryRun[];
  travariaEm: string | null;
  tempoTotalMin: number;
  resumo: string;
}

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/;

/** Dias desde a época para uma data ISO (AAAA-MM-DD ou datetime), ou null. */
export function diasISO(valor: unknown): number | null {
  if (typeof valor !== "string") return null;
  const m = RE_DATA.exec(valor.trim());
  if (!m) return null;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(ano, mes - 1, dia);
  const d = new Date(ms);
  if (d.getUTCFullYear() !== ano || d.getUTCMonth() !== mes - 1 || d.getUTCDate() !== dia) return null;
  return Math.floor(ms / 86_400_000);
}

function texto(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Normaliza a entrada crua e coleta erros de estrutura (sem lançar). */
export function normalizar(bruto: unknown): { runbook: Runbook; erros: string[] } {
  const erros: string[] = [];
  const o = (bruto && typeof bruto === "object" && !Array.isArray(bruto))
    ? bruto as Record<string, unknown> : {};
  if (o !== bruto) erros.push("runbook deve ser um objeto JSON");
  const nome = texto(o.nome);
  const servico = texto(o.servico);
  if (!nome) erros.push("campo 'nome' ausente ou vazio");
  if (!servico) erros.push("campo 'servico' ausente ou vazio");
  const ultimaValidacao = texto(o.ultimaValidacao);
  if (diasISO(ultimaValidacao) === null) erros.push("'ultimaValidacao' deve ser data ISO (AAAA-MM-DD)");
  let referencia = texto(o.referencia);
  if (!referencia) {
    referencia = new Date().toISOString().slice(0, 10); // sem referência: hoje
  } else if (diasISO(referencia) === null) {
    erros.push("'referencia' deve ser data ISO (AAAA-MM-DD)");
  }
  const passosBrutos = Array.isArray(o.passos) ? o.passos : [];
  if (!Array.isArray(o.passos)) erros.push("campo 'passos' deve ser uma lista");
  if (passosBrutos.length === 0) erros.push("runbook sem passos");
  const passos: Passo[] = passosBrutos.map((p, i) => {
    const q = (p && typeof p === "object") ? p as Record<string, unknown> : {};
    const id = texto(q.id) || `passo-${i + 1}`;
    if (!texto(q.id)) erros.push(`passo ${i + 1}: 'id' ausente`);
    if (!texto(q.titulo)) erros.push(`passo '${id}': 'titulo' ausente`);
    const dur = typeof q.duracaoMin === "number" && Number.isFinite(q.duracaoMin) ? q.duracaoMin : NaN;
    if (!(dur >= 0)) erros.push(`passo '${id}': 'duracaoMin' deve ser número ≥ 0`);
    if (q.ultimaExecucao !== undefined && diasISO(q.ultimaExecucao) === null) {
      erros.push(`passo '${id}': 'ultimaExecucao' deve ser data ISO`);
    }
    return {
      id,
      titulo: texto(q.titulo) || id,
      comando: texto(q.comando) || undefined,
      verificacao: texto(q.verificacao) || undefined,
      esperado: texto(q.esperado) || undefined,
      critico: q.critico === true,
      duracaoMin: dur >= 0 ? dur : 0,
      ultimaExecucao: texto(q.ultimaExecucao) || undefined,
      resultado: texto(q.resultado) || undefined,
    };
  });
  return { runbook: { nome, servico, ultimaValidacao, referencia, passos }, erros };
}

export function analisar(bruto: unknown): Analise {
  const { runbook: rb, erros } = normalizar(bruto);
  const refDias = diasISO(rb.referencia);
  const valDias = diasISO(rb.ultimaValidacao);
  const idadeValidacaoDias = refDias !== null && valDias !== null ? refDias - valDias : null;
  const validacaoVencida = idadeValidacaoDias === null || idadeValidacaoDias > LIMITE_DIAS;

  const contagem = new Map<string, number>();
  for (const p of rb.passos) contagem.set(p.id, (contagem.get(p.id) ?? 0) + 1);
  const idsDuplicados = [...contagem.entries()].filter(([, n]) => n > 1).map(([id]) => id);

  const passos: PassoAnalisado[] = rb.passos.map((p) => {
    const execDias = p.ultimaExecucao ? diasISO(p.ultimaExecucao) : null;
    const idadeDias = refDias !== null && execDias !== null ? refDias - execDias : null;
    const nuncaExecutado = idadeDias === null;
    const vencido = nuncaExecutado || idadeDias > LIMITE_DIAS;
    const semVerificacao = !p.verificacao;
    const semEsperado = !p.esperado;
    const riscoAlto = p.critico && semVerificacao;
    const problemas: string[] = [];
    if (nuncaExecutado) problemas.push("nunca executado");
    else if (vencido) problemas.push(`vencido: última execução há ${idadeDias} dias (${idadeDias - LIMITE_DIAS} além do limite)`);
    if (semVerificacao) problemas.push("sem verificação");
    if (semEsperado) problemas.push("sem resultado esperado");
    if (riscoAlto) problemas.push("RISCO ALTO: passo crítico sem verificação");
    if (p.resultado && p.resultado.toLowerCase() === "falhou") problemas.push("última execução falhou");
    return {
      id: p.id, titulo: p.titulo, critico: p.critico, duracaoMin: p.duracaoMin,
      idadeDias, vencido, nuncaExecutado, semVerificacao, semEsperado, riscoAlto, problemas,
    };
  });

  const deducoes: Deducao[] = [];
  const deduz = (motivo: string, pontos: number) => { if (pontos > 0) deducoes.push({ motivo, pontos }); };
  if (rb.passos.length === 0) deduz("runbook sem passos", 50);
  if (idadeValidacaoDias === null) deduz("data da última validação inválida/ausente", 15);
  else if (idadeValidacaoDias > 180) deduz(`validação há ${idadeValidacaoDias} dias (>180)`, 25);
  else if (validacaoVencida) deduz(`validação há ${idadeValidacaoDias} dias (>90)`, 15);
  for (const p of passos) {
    if (p.nuncaExecutado) deduz(`passo '${p.id}' nunca executado`, 8);
    else if (p.vencido) deduz(`passo '${p.id}' vencido (há ${p.idadeDias} dias)`, 8);
    if (p.semVerificacao) deduz(`passo '${p.id}' sem verificação`, 6);
    if (p.riscoAlto) deduz(`passo crítico '${p.id}' sem verificação (risco alto)`, 12);
    if (p.semEsperado) deduz(`passo '${p.id}' sem resultado esperado`, 4);
  }
  for (const [id, n] of contagem) if (n > 1) deduz(`id '${id}' duplicado (${n}×)`, 10 * (n - 1));
  for (const p of rb.passos) {
    if (p.resultado?.toLowerCase() === "falhou") deduz(`passo '${p.id}' falhou na última execução`, 10);
  }
  const nota = Math.max(0, 100 - deducoes.reduce((s, d) => s + d.pontos, 0));
  const riscoAlto = passos.filter((p) => p.riscoAlto).map((p) => p.id);
  const vencidos = passos.filter((p) => p.vencido).map((p) => p.id);
  const veredito: Veredito =
    riscoAlto.length > 0 || nota < 50 ? "arriscado"
    : validacaoVencida || vencidos.length > 0 || nota < 80 ? "vencido"
    : "pronto para emergência";

  return {
    nome: rb.nome, servico: rb.servico, referencia: rb.referencia,
    idadeValidacaoDias, validacaoVencida,
    totalPassos: rb.passos.length,
    vencidos,
    nuncaExecutados: passos.filter((p) => p.nuncaExecutado).map((p) => p.id),
    semVerificacao: passos.filter((p) => p.semVerificacao).map((p) => p.id),
    semEsperado: passos.filter((p) => p.semEsperado).map((p) => p.id),
    riscoAlto, idsDuplicados,
    tempoTotalMin: rb.passos.reduce((s, p) => s + p.duracaoMin, 0),
    nota, deducoes, veredito, errosEstrutura: erros, passos,
  };
}

/** Dry-run: percorre os passos em ordem sem executar nada; mostra onde travaria. */
export function executarDryRun(bruto: unknown): DryRun {
  const { runbook: rb } = normalizar(bruto);
  const analise = analisar(bruto);
  const etapas: EtapaDryRun[] = rb.passos.map((p, i) => {
    const a = analise.passos[i];
    const motivos: string[] = [];
    let status: EtapaDryRun["status"] = "ok";
    if (p.critico && a.vencido) { status = "travaria"; motivos.push(a.nuncaExecutado ? "crítico nunca executado" : `crítico vencido (há ${a.idadeDias} dias)`); }
    if (p.critico && a.semVerificacao) { status = "travaria"; motivos.push("crítico sem verificação — sem como confirmar o efeito"); }
    if (status !== "travaria") {
      if (a.vencido) { status = "atencao"; motivos.push(a.nuncaExecutado ? "nunca executado" : `vencido (há ${a.idadeDias} dias)`); }
      if (a.semVerificacao) { status = "atencao"; motivos.push("sem verificação"); }
      if (a.semEsperado) { status = "atencao"; motivos.push("sem resultado esperado"); }
    }
    if (motivos.length === 0) motivos.push("verificação e esperado definidos, execução recente");
    return {
      ordem: i + 1, id: p.id, titulo: p.titulo,
      comando: p.comando ?? null, verificacao: p.verificacao ?? null,
      esperado: p.esperado ?? null, duracaoMin: p.duracaoMin, status, motivos,
    };
  });
  const primeira = etapas.find((e) => e.status === "travaria");
  return {
    nome: rb.nome, etapas,
    travariaEm: primeira ? primeira.id : null,
    tempoTotalMin: analise.tempoTotalMin,
    resumo: primeira
      ? `travaria no passo ${primeira.ordem} ('${primeira.id}'): ${primeira.motivos.join("; ")}`
      : "dry-run completo sem trava: todos os passos críticos estão verificáveis e recentes",
  };
}

export function resumoTexto(a: Analise): string {
  const linhas = [
    `Runbook: ${a.nome} (serviço: ${a.servico}) — referência ${a.referencia}`,
    `Última validação: ${a.idadeValidacaoDias === null ? "data inválida" : `há ${a.idadeValidacaoDias} dias`}${a.validacaoVencida ? " (VENCIDA, limite 90)" : ""}`,
    `Passos: ${a.totalPassos} · tempo total estimado: ${a.tempoTotalMin} min`,
    `Nota de prontidão: ${a.nota}/100 — veredito: ${a.veredito.toUpperCase()}`,
  ];
  for (const p of a.passos) {
    const selos = [p.critico ? "CRÍTICO" : "", p.vencido ? "VENCIDO" : "", p.riscoAlto ? "RISCO ALTO" : ""].filter(Boolean).join(" · ");
    linhas.push(`  ${p.id} — ${p.titulo} (${p.duracaoMin} min${selos ? `; ${selos}` : ""})${p.problemas.length ? `: ${p.problemas.join("; ")}` : ": ok"}`);
  }
  if (a.idsDuplicados.length) linhas.push(`Ids duplicados: ${a.idsDuplicados.join(", ")}`);
  if (a.deducoes.length) {
    linhas.push("Deduções da nota:");
    for (const d of a.deducoes) linhas.push(`  -${d.pontos} ${d.motivo}`);
  }
  if (a.errosEstrutura.length) linhas.push(`Erros de estrutura: ${a.errosEstrutura.join("; ")}`);
  return linhas.join("\n") + "\n";
}

export function dryRunTexto(d: DryRun): string {
  const linhas = [`Dry-run (nada é executado): ${d.nome} — tempo total estimado ${d.tempoTotalMin} min`];
  for (const e of d.etapas) {
    linhas.push(`  ${e.ordem}. [${{ ok: "OK", atencao: "ATENÇÃO", travaria: "TRAVARIA" }[e.status]}] ${e.id} — ${e.titulo} (${e.duracaoMin} min)`);
    if (e.comando) linhas.push(`     comando: ${e.comando}`);
    linhas.push(`     verificação: ${e.verificacao ?? "(nenhuma)"} · esperado: ${e.esperado ?? "(não definido)"}`);
    linhas.push(`     ${e.motivos.join("; ")}`);
  }
  linhas.push(`Resumo: ${d.resumo}`);
  return linhas.join("\n") + "\n";
}
