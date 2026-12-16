# ARA 765 — Runbooks Vivos

![demo](assets/demo.gif)

<img src="assets/logo.svg" width="96" alt="logo ARA 765">

**Procedimentos de emergência testados: o cartão de segurança que avisa, antes do incidente, qual passo do runbook já venceu — e onde a equipe travaria.**

O ARA 765 lê um runbook em JSON (`nome`, `servico`, `ultimaValidacao`, `referencia` e `passos` com `id`, `titulo`, `comando`, `verificacao`, `esperado`, `critico`, `duracaoMin`, `ultimaExecucao`, `resultado`) e calcula, 100% local e sem dependências: a **idade da última validação**, os **passos vencidos** (última execução há mais de 90 dias ou nunca executados), passos **sem verificação** ou **sem resultado esperado**, **risco alto** (passo crítico sem verificação — sem como confirmar o efeito no meio do incidente), **ids duplicados**, o **tempo total estimado** e uma **nota de prontidão de 0 a 100 com cada dedução explicada**, fechando no veredito: **pronto para emergência**, **vencido** ou **arriscado**. O comando `executar` faz um **dry-run passo a passo** (não executa nada): mostra verificação + esperado de cada passo e marca onde a equipe travaria.

![print do cartão de segurança](assets/print.png)

## Exemplo real (demo)

`./bin/ara765 demo` analisa o runbook fictício "Banco primário fora do ar" (referência fixa 2026-12-15; o mesmo JSON está em `exemplo/runbook.json`). Saída real:

```text
Runbook: Banco primário fora do ar (serviço: banco-de-dados) — referência 2026-12-15
Última validação: há 117 dias (VENCIDA, limite 90)
Passos: 6 · tempo total estimado: 48 min
Nota de prontidão: 39/100 — veredito: ARRISCADO
  confirmar-alerta — Confirmar que o primário caiu de verdade (5 min; CRÍTICO): ok
  isolar-primario — Isolar o primário para evitar split-brain (10 min; CRÍTICO · VENCIDO): vencido: última execução há 158 dias (68 além do limite)
  promover-replica — Promover a réplica a primário (15 min; CRÍTICO · VENCIDO · RISCO ALTO): nunca executado; sem verificação; RISCO ALTO: passo crítico sem verificação
  redirecionar-app — Apontar a aplicação para o novo primário (8 min): sem resultado esperado
  validar-escrita — Validar leitura e escrita ponta a ponta (6 min; CRÍTICO): ok
  comunicar-status — Comunicar status e abrir o post-mortem (4 min; VENCIDO): vencido: última execução há 105 dias (15 além do limite)
Deduções da nota:
  -15 validação há 117 dias (>90)
  -8 passo 'isolar-primario' vencido (há 158 dias)
  -8 passo 'promover-replica' nunca executado
  -6 passo 'promover-replica' sem verificação
  -12 passo crítico 'promover-replica' sem verificação (risco alto)
  -4 passo 'redirecionar-app' sem resultado esperado
  -8 passo 'comunicar-status' vencido (há 105 dias)

Dry-run (nada é executado): Banco primário fora do ar — tempo total estimado 48 min
  1. [OK] confirmar-alerta — Confirmar que o primário caiu de verdade (5 min)
     comando: pg_isready -h db-primario -p 5432
     verificação: pg_isready responde 'no response' 3 vezes seguidas · esperado: primário inacessível e réplica saudável
     verificação e esperado definidos, execução recente
  2. [TRAVARIA] isolar-primario — Isolar o primário para evitar split-brain (10 min)
     comando: systemctl stop postgresql  # no primário, via console
     verificação: processo parado e porta 5432 fechada no primário · esperado: nenhuma escrita aceita no primário antigo
     crítico vencido (há 158 dias)
  3. [TRAVARIA] promover-replica — Promover a réplica a primário (15 min)
     comando: pg_ctl promote -D /var/lib/postgresql/data
     verificação: (nenhuma) · esperado: réplica aceita escrita como novo primário
     crítico nunca executado; crítico sem verificação — sem como confirmar o efeito
  4. [ATENÇÃO] redirecionar-app — Apontar a aplicação para o novo primário (8 min)
     comando: atualizar DATABASE_URL e reiniciar os serviços
     verificação: health check da aplicação verde · esperado: (não definido)
     sem resultado esperado
  5. [OK] validar-escrita — Validar leitura e escrita ponta a ponta (6 min)
     comando: psql -c "insert into healthcheck default values returning id"
     verificação: insert retorna id e select enxerga a linha · esperado: escrita confirmada no novo primário
     verificação e esperado definidos, execução recente
  6. [ATENÇÃO] comunicar-status — Comunicar status e abrir o post-mortem (4 min)
     verificação: aviso publicado no canal de incidentes · esperado: equipe ciente e post-mortem agendado
     vencido (há 105 dias)
Resumo: travaria no passo 2 ('isolar-primario'): crítico vencido (há 158 dias)
```

![gráfico idade dos passos × limite de 90 dias](assets/grafico.svg)

## Como rodar (CLI)

Requer Node 22+ (type stripping nativo; zero dependências, sem build).

```bash
./bin/ara765 demo                              # análise + dry-run determinísticos
./bin/ara765 validar exemplo/runbook.json      # valida o seu runbook
./bin/ara765 validar exemplo/runbook.json --json
cat meu-runbook.json | ./bin/ara765 validar    # sem arquivo: lê da stdin
./bin/ara765 executar exemplo/runbook.json     # dry-run passo a passo
./bin/ara765 grafico > assets/grafico.svg      # gráfico determinístico
./bin/ara765 serve                             # cartão de segurança web local
./bin/ara765 --version
```

Sem o campo `referencia`, a data de hoje é usada como referência; com ele, o relatório é determinístico e reproduzível (ideal para CI e para o post-mortem).

## Interface web

`./bin/ara765 serve` abre o **cartão de segurança de cabine** em <http://127.0.0.1:7650>: cartão branco plastificado com faixas vermelho/azul, borda perfurada, painéis pictograma numerados dos passos da demo com selos CRÍTICO/VENCIDO/RISCO ALTO, carimbo do veredito e um campo para colar o JSON do seu runbook e validar na hora.

API JSON (só localhost):

- `GET /api/health` → `{"ok":true,"agente":"ara765","porta":7650}`
- `GET /api/demo` → runbook, análise e dry-run da demo
- `POST /api/validar` com `{"runbook": {...}}` ou o objeto do runbook direto → `{"analise": ..., "execucao": ...}`

## Testes

```bash
make test    # node --test tests/*.test.ts (núcleo, nota, dry-run, servidor)
make check   # testes + gráfico byte a byte + demo + validar/executar no exemplo
```

## Privacidade

Tudo roda localmente: sem rede externa, sem CDN, sem telemetria e sem pacotes de terceiros. O servidor escuta só em `127.0.0.1:7650`, o dry-run não executa comando nenhum e o seu runbook nunca sai da sua máquina.

## Licença

MIT © 2026 allyxzs. Família ARA 7xx — Engenharia & Qualidade.
