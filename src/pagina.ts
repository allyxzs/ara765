import { relatorioDemo } from "./demo.ts";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Cartão de segurança de cabine: cartão branco plastificado, faixas
// vermelho/azul, painéis pictograma numerados, borda perfurada nas
// laterais, carimbo do veredito. Nada de esqueleto genérico.
export function paginaHTML(): string {
  const { runbook, analise, execucao } = relatorioDemo();
  const paineis = runbook.passos.map((p, i) => {
    const a = analise.passos[i];
    const selos = [
      p.critico ? `<span class="selo critico">CRÍTICO</span>` : "",
      a.vencido ? `<span class="selo vencido">${a.nuncaExecutado ? "NUNCA EXECUTADO" : "VENCIDO"}</span>` : "",
      a.riscoAlto ? `<span class="selo risco">RISCO ALTO</span>` : "",
    ].join(" ");
    return `<article class="painel${a.riscoAlto ? " alerta" : ""}">
<div class="numero">${i + 1}</div>
<h3>${esc(p.titulo)}</h3>
<p class="selos">${selos}</p>
${p.comando ? `<p class="comando"><code>${esc(p.comando)}</code></p>` : ""}
<p class="verif"><b>Confira:</b> ${p.verificacao ? esc(p.verificacao) : "<em>sem verificação!</em>"}</p>
<p class="verif"><b>Esperado:</b> ${p.esperado ? esc(p.esperado) : "<em>não definido</em>"}</p>
<p class="rodape-painel">${p.duracaoMin} min · ${a.idadeDias === null ? "nunca executado" : `última execução há ${a.idadeDias} dias`}</p>
</article>`;
  }).join("\n");
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>ARA 765 — Runbooks Vivos</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#31465c;font-family:Verdana,Geneva,sans-serif;color:#1c2733;padding:26px 12px 44px}
.cartao{max-width:980px;margin:0 auto;background:#fdfdf8;border-radius:18px;overflow:hidden;
 box-shadow:0 14px 40px rgba(0,0,0,.45);border:2px solid #d8d8ce;position:relative}
.cartao::before,.cartao::after{content:"";position:absolute;top:0;bottom:0;width:18px;
 background-image:radial-gradient(circle at 9px 12px,#31465c 4.5px,transparent 5px);
 background-size:18px 30px;background-repeat:repeat-y;z-index:2}
.cartao::before{left:0}.cartao::after{right:0}
.faixa-vermelha{background:#b3261e;color:#fff;text-align:center;padding:14px 30px 10px}
.faixa-vermelha h1{margin:0;font-size:30px;letter-spacing:3px}
.faixa-azul{background:#14509e;color:#fff;text-align:center;padding:7px 30px;font-size:14px;letter-spacing:1px}
.conteudo{padding:20px 42px 30px}
.resumo{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;
 border:2px solid #14509e;border-radius:10px;padding:12px 18px;background:#eef4fb}
.resumo b.nota{font-size:34px;color:#b3261e}
.carimbo{display:inline-block;border:4px double #b3261e;color:#b3261e;font-weight:bold;
 padding:6px 16px;transform:rotate(-4deg);letter-spacing:2px;border-radius:6px;background:#fff8}
.paineis{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin:20px 0}
.painel{border:2.5px solid #1c2733;border-radius:12px;padding:14px 16px 10px;position:relative;background:#fff}
.painel.alerta{border-color:#b3261e;background:#fff4f2}
.numero{position:absolute;top:-14px;left:-10px;width:38px;height:38px;border-radius:50%;
 background:#14509e;color:#fff;font-size:20px;font-weight:bold;display:flex;align-items:center;justify-content:center;
 border:3px solid #fdfdf8}
.painel h3{margin:6px 0 8px 30px;font-size:16px;line-height:1.35}
.selos{margin:0 0 8px;min-height:20px}
.selo{font-size:11px;font-weight:bold;color:#fff;padding:2px 8px;border-radius:3px;letter-spacing:1px}
.critico{background:#14509e}.vencido{background:#d97706}.risco{background:#b3261e}
.comando{background:#1c2733;border-radius:6px;padding:8px 10px;overflow-x:auto}
.comando code{color:#ffd479;font-size:12.5px;white-space:nowrap}
.verif{font-size:13.5px;margin:6px 0}
.rodape-painel{font-size:12px;color:#5a6b7a;border-top:1px dashed #b9c4ce;padding-top:7px;margin:10px 0 2px}
h2{letter-spacing:1px;color:#14509e}
textarea{width:100%;min-height:160px;font-family:'Courier New',monospace;font-size:13px;
 border:2px solid #14509e;border-radius:8px;padding:10px;background:#fff}
button{background:#b3261e;color:#fff;border:0;padding:12px 26px;font-size:16px;font-weight:bold;
 border-radius:8px;cursor:pointer;letter-spacing:1px}
pre{background:#1c2733;color:#e8f0f2;padding:14px;border-radius:8px;overflow-x:auto;font-size:13px;white-space:pre-wrap}
footer{text-align:center;color:#cfe0ef;font-size:13px;margin-top:18px}
</style></head><body>
<div class="cartao">
<header class="faixa-vermelha"><h1>⚠ EM CASO DE INCIDENTE</h1></header>
<div class="faixa-azul">ARA 765 · RUNBOOKS VIVOS — ${esc(runbook.nome.toUpperCase())} · SERVIÇO: ${esc(runbook.servico.toUpperCase())}</div>
<div class="conteudo">
<section class="resumo">
<div>Nota de prontidão<br><b class="nota">${analise.nota}/100</b></div>
<div>Validação há ${analise.idadeValidacaoDias} dias (limite 90)<br>
${analise.totalPassos} passos · tempo total estimado ${analise.tempoTotalMin} min<br>
Dry-run: ${esc(execucao.resumo)}</div>
<span class="carimbo">${esc(analise.veredito.toUpperCase())}</span>
</section>
<div class="paineis">
${paineis}
</div>
<h2>Teste o seu runbook</h2>
<p>Cole o JSON do seu runbook (nome, servico, ultimaValidacao, referencia, passos) e confira a prontidão antes do próximo incidente — tudo local, nada sai da máquina.</p>
<textarea id="json" placeholder='{"nome":"...","servico":"...","ultimaValidacao":"2026-12-01","referencia":"2026-12-15","passos":[...]}'></textarea>
<p><button id="btn">VALIDAR RUNBOOK</button></p>
<pre id="saida">O relatório de prontidão aparece aqui.</pre>
</div>
</div>
<footer>ARA 765 · porta 7650 · só 127.0.0.1 · guarde este cartão no bolso da poltrona</footer>
<script>
document.getElementById('btn').onclick=async()=>{
 const saida=document.getElementById('saida');
 let dados;
 try{ dados=JSON.parse(document.getElementById('json').value); }
 catch(e){ saida.textContent='JSON inválido: '+e.message; return; }
 const r=await fetch('/api/validar',{method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({runbook:dados})});
 const d=await r.json();
 if(!r.ok){ saida.textContent='Erro: '+JSON.stringify(d); return; }
 const a=d.analise;
 saida.textContent='Nota '+a.nota+'/100 — '+a.veredito.toUpperCase()+'\\n'
  +'Validação há '+a.idadeValidacaoDias+' dias · '+a.totalPassos+' passos · '+a.tempoTotalMin+' min\\n'
  +(a.deducoes.length?'Deduções:\\n'+a.deducoes.map(x=>'  -'+x.pontos+' '+x.motivo).join('\\n')+'\\n':'Sem deduções.\\n')
  +'Dry-run: '+d.execucao.resumo;
};
</script></body></html>`;
}
