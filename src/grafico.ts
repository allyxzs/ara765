import { relatorioDemo } from "./demo.ts";
import { LIMITE_DIAS } from "./runbook.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Gráfico determinístico: idade de cada passo (dias desde a última
// execução) contra o limite de 90 dias. Nunca executado = barra cheia.
export function graficoSVG(): string {
  const { analise } = relatorioDemo();
  const maxDias = 180;
  const x0 = 210, largura = 420, y0 = 84, alturaBarra = 30, passoY = 46;
  const xLimite = x0 + Math.round((LIMITE_DIAS / maxDias) * largura);
  const barras = analise.passos.map((p, i) => {
    const y = y0 + i * passoY;
    const idade = p.idadeDias === null ? maxDias : Math.min(p.idadeDias, maxDias);
    const w = Math.max(4, Math.round((idade / maxDias) * largura));
    const cor = p.riscoAlto ? "#b3261e" : p.vencido ? "#d97706" : "#14509e";
    const rotulo = p.idadeDias === null ? "nunca executado" : `${p.idadeDias} dias`;
    return [
      `<text x="${x0 - 10}" y="${y + 20}" text-anchor="end" font-size="13" fill="#1c2733">${esc(p.id)}</text>`,
      `<rect x="${x0}" y="${y}" width="${w}" height="${alturaBarra}" fill="${cor}"/>`,
      p.idadeDias === null
        ? `<text x="${x0 + 8}" y="${y + 20}" font-size="13" font-weight="bold" fill="#ffffff">nunca executado</text>`
        : `<text x="${x0 + w + 8}" y="${y + 20}" font-size="13" fill="#1c2733">${rotulo}</text>`,
    ].join("\n");
  }).join("\n");
  const altura = y0 + analise.passos.length * passoY + 44;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="${altura}" viewBox="0 0 760 ${altura}" font-family="Verdana, Geneva, sans-serif">
<rect width="760" height="${altura}" fill="#ffffff"/>
<rect width="760" height="14" fill="#b3261e"/>
<rect y="14" width="760" height="8" fill="#14509e"/>
<text x="380" y="52" text-anchor="middle" font-size="19" font-weight="bold" fill="#1c2733">Idade de cada passo × limite de ${LIMITE_DIAS} dias</text>
<text x="380" y="72" text-anchor="middle" font-size="12" fill="#5a6b7a">${esc(analise.nome)} · referência ${analise.referencia} · nota ${analise.nota}/100 (${esc(analise.veredito)})</text>
${barras}
<line x1="${xLimite}" y1="${y0 - 8}" x2="${xLimite}" y2="${y0 + analise.passos.length * passoY - 12}" stroke="#b3261e" stroke-width="2" stroke-dasharray="6 4"/>
<text x="${xLimite}" y="${y0 + analise.passos.length * passoY + 12}" text-anchor="middle" font-size="12" font-weight="bold" fill="#b3261e">limite ${LIMITE_DIAS} dias</text>
</svg>
`;
}
