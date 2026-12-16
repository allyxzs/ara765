import { createServer, type Server } from "node:http";
import { analisar, executarDryRun } from "./runbook.ts";
import { relatorioDemo } from "./demo.ts";
import { paginaHTML } from "./pagina.ts";

export const PORTA = 7650;

function json(res: import("node:http").ServerResponse, valor: unknown, status = 200): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(valor, null, 2));
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(paginaHTML());
    } else if (url.pathname === "/api/health") {
      json(res, { ok: true, agente: "ara765", porta: PORTA });
    } else if (url.pathname === "/api/demo") {
      json(res, relatorioDemo());
    } else if (url.pathname === "/api/validar" && req.method === "POST") {
      let corpo = "";
      req.on("data", (c) => { corpo += c; if (corpo.length > 2_000_000) req.destroy(); });
      req.on("end", () => {
        try {
          const dados = JSON.parse(corpo) as Record<string, unknown>;
          // Aceita {"runbook": {...}} e o objeto do runbook direto.
          const runbook = (dados && typeof dados === "object" && "runbook" in dados)
            ? dados.runbook : dados;
          json(res, { analise: analisar(runbook), execucao: executarDryRun(runbook) });
        } catch {
          json(res, { erro: 'JSON inválido: envie {"runbook": {...}} ou o runbook direto' }, 400);
        }
      });
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("não encontrado");
    }
  });
}

export function servir(): void {
  criarServidor().listen(PORTA, "127.0.0.1", () =>
    console.log(`ARA 765 Runbooks Vivos em http://127.0.0.1:${PORTA} (só localhost)`));
}
