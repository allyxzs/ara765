import { analisar, executarDryRun, resumoTexto, dryRunTexto, type Runbook } from "./runbook.ts";

// Demo determinística offline: runbook fictício fixo, referência fixa.
// exemplo/runbook.json é idêntico a este objeto (teste confere).
export const RUNBOOK_DEMO: Runbook = {
  nome: "Banco primário fora do ar",
  servico: "banco-de-dados",
  ultimaValidacao: "2026-08-20",
  referencia: "2026-12-15",
  passos: [
    {
      id: "confirmar-alerta", titulo: "Confirmar que o primário caiu de verdade",
      comando: "pg_isready -h db-primario -p 5432",
      verificacao: "pg_isready responde 'no response' 3 vezes seguidas",
      esperado: "primário inacessível e réplica saudável",
      critico: true, duracaoMin: 5, ultimaExecucao: "2026-12-01", resultado: "ok",
    },
    {
      id: "isolar-primario", titulo: "Isolar o primário para evitar split-brain",
      comando: "systemctl stop postgresql  # no primário, via console",
      verificacao: "processo parado e porta 5432 fechada no primário",
      esperado: "nenhuma escrita aceita no primário antigo",
      critico: true, duracaoMin: 10, ultimaExecucao: "2026-07-10", resultado: "ok",
    },
    {
      id: "promover-replica", titulo: "Promover a réplica a primário",
      comando: "pg_ctl promote -D /var/lib/postgresql/data",
      esperado: "réplica aceita escrita como novo primário",
      critico: true, duracaoMin: 15,
    },
    {
      id: "redirecionar-app", titulo: "Apontar a aplicação para o novo primário",
      comando: "atualizar DATABASE_URL e reiniciar os serviços",
      verificacao: "health check da aplicação verde",
      critico: false, duracaoMin: 8, ultimaExecucao: "2026-11-20", resultado: "ok",
    },
    {
      id: "validar-escrita", titulo: "Validar leitura e escrita ponta a ponta",
      comando: "psql -c \"insert into healthcheck default values returning id\"",
      verificacao: "insert retorna id e select enxerga a linha",
      esperado: "escrita confirmada no novo primário",
      critico: true, duracaoMin: 6, ultimaExecucao: "2026-12-10", resultado: "ok",
    },
    {
      id: "comunicar-status", titulo: "Comunicar status e abrir o post-mortem",
      verificacao: "aviso publicado no canal de incidentes",
      esperado: "equipe ciente e post-mortem agendado",
      critico: false, duracaoMin: 4, ultimaExecucao: "2026-09-01", resultado: "ok",
    },
  ],
};

export function relatorioDemo() {
  return {
    runbook: RUNBOOK_DEMO,
    analise: analisar(RUNBOOK_DEMO),
    execucao: executarDryRun(RUNBOOK_DEMO),
  };
}

export function demoTexto(): string {
  const r = relatorioDemo();
  return resumoTexto(r.analise) + "\n" + dryRunTexto(r.execucao);
}
