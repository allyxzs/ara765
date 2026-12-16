import { readFileSync } from "node:fs";
import { analisar, executarDryRun, resumoTexto, dryRunTexto } from "./runbook.ts";
import { demoTexto, relatorioDemo } from "./demo.ts";
import { graficoSVG } from "./grafico.ts";
import { servir, PORTA } from "./servidor.ts";

export const VERSAO = "1.0.0";

const USO = `ARA 765 — Runbooks Vivos (cartão de segurança de cabine)
Procedimentos de emergência testados: prontidão, vencimentos e dry-run. Nada sai da máquina.

Uso:
  ara765 demo                        runbook fictício determinístico (análise + dry-run)
  ara765 validar [arquivo.json]      valida o runbook (sem arquivo: lê da stdin)
  ara765 validar arquivo.json --json relatório em JSON
  ara765 executar [arquivo.json]     dry-run passo a passo (não executa nada)
  ara765 grafico                     SVG idade dos passos × limite 90d (stdout)
  ara765 serve                       cartão de segurança em http://127.0.0.1:${PORTA}
  ara765 --version | --help
`;

function lerRunbook(args: string[]): unknown {
  const arquivo = args.find((a) => !a.startsWith("--"));
  const texto = arquivo ? readFileSync(arquivo, "utf8") : readFileSync(0, "utf8");
  const dados = JSON.parse(texto) as Record<string, unknown>;
  return (dados && typeof dados === "object" && "runbook" in dados) ? dados.runbook : dados;
}

const [comando, ...resto] = process.argv.slice(2);
try {
  switch (comando) {
    case undefined:
    case "--help":
    case "-h":
      process.stdout.write(USO);
      break;
    case "--version":
    case "-v":
      console.log("ara765", VERSAO);
      break;
    case "demo":
      if (resto.includes("--json")) console.log(JSON.stringify(relatorioDemo(), null, 2));
      else process.stdout.write(demoTexto());
      break;
    case "validar": {
      const analise = analisar(lerRunbook(resto));
      if (resto.includes("--json")) console.log(JSON.stringify(analise, null, 2));
      else process.stdout.write(resumoTexto(analise));
      break;
    }
    case "executar": {
      const dry = executarDryRun(lerRunbook(resto));
      if (resto.includes("--json")) console.log(JSON.stringify(dry, null, 2));
      else process.stdout.write(dryRunTexto(dry));
      break;
    }
    case "grafico":
      process.stdout.write(graficoSVG());
      break;
    case "serve":
      servir();
      break;
    default:
      console.error("comando desconhecido:", comando);
      process.stdout.write(USO);
      process.exit(1);
  }
} catch (e) {
  console.error("erro:", e instanceof Error ? e.message : String(e));
  process.exit(1);
}
