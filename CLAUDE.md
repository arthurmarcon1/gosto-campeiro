# Gosto Campeiro · Central de Pedidos

Sistema web para o Gosto Campeiro (frango assado, risoto, costelas e sobremesas em Santiago/RS) centralizar os pedidos, controlar o estoque do produto pronto e fechar o caixa com custo e lucro. **Vendem aos domingos** (cerca de 80 pedidos num domingo cheio) e aceitam encomendas com dias de antecedência. Quase todos os pedidos chegam no WhatsApp do celular da mãe; alguns pelo Instagram ou por ligação no celular do Nilton (o dono). Hoje tudo vai para uma planilha do Excel que não dá conta no pico.

Quem usa: **Rafaela, Nilton e Diovanna**, no celular e no computador, ao mesmo tempo, no meio da correria. **Velocidade para lançar um pedido e clareza no quadro valem mais que qualquer outra coisa.**

O resumo das respostas do Nilton (cardápio com preços, tele, pagamento, prazo) está no topo de `docs/ESPECIFICACAO.md`.

O protótipo funcional está em `prototipo/index.html` (abra no navegador; roda em modo demonstração). Ele é a referência de fluxo, textos e layout. A especificação completa está em `docs/ESPECIFICACAO.md`.

## Stack

> **Next.js 16.4:** leia `AGENTS.md` e os guias em `node_modules/next/dist/docs/` antes de mexer em rotas. Neste projeto: o antigo `middleware.ts` agora é `proxy.ts`; `cacheComponents` está ligado (leitura de cookie/banco em Server Component fica dentro de `<Suspense>`); em `try/catch` de rotas e ações chame `unstable_rethrow(e)` primeiro.

- Next.js (App Router, versão estável atual) + TypeScript strict
- Tailwind CSS
- PostgreSQL puro, acessado **só no servidor** (Server Actions e Route Handlers) com o driver `postgres` (porsager)
  - Desenvolvimento: Postgres no Docker na máquina do Arthur (`docker compose up -d`)
  - Produção: Supabase, plano gratuito, usado **só como banco Postgres** (conexão pela `DATABASE_URL` do pooler). Não usar Supabase Auth, `supabase-js`, API REST nem Realtime: o acesso é por código da loja e a API pública fica bloqueada (`0002_bloquear_api_publica.sql`)
- SQL versionado em `db/migrations/*.sql`, aplicado por um script próprio (`npm run db:migrate`)
- Validação de entrada com `zod`
- Deploy na Vercel
- Testes de lógica com Vitest
- Sem ORM e sem biblioteca de componentes pronta (nada de shadcn/MUI)

## Comandos

```bash
docker compose up -d   # sobe o Postgres local
npm run db:migrate     # aplica db/migrations/*.sql que ainda não rodaram (usa DATABASE_URL)
npm run db:seed        # cardápio real e nomes (db/seed_inicial.sql); em produção, rodar uma vez só
npm run dev
npm run build
npm run lint
npm run typecheck      # tsc --noEmit
npm run test           # vitest
npx tsx scripts/testar-conexao.mts   # confere se a DATABASE_URL conecta (versão, hora, fuso)
npm run teste:concorrencia   # disputa pelo último item (banco local)
npm run simular:domingo -- --dia=2026-11-29 --pedidos=80 --minutos=5   # carga (banco local)
```

## Variáveis de ambiente

```
DATABASE_URL=postgres://gosto:gosto@localhost:5432/gosto   # local; na Vercel, a URL do "Transaction pooler" do Supabase (porta 6543)
LOJA_CODIGO=...        # código da loja que libera o acesso (ver "Acesso")
SESSAO_SEGREDO=...     # texto aleatório de 32+ caracteres para assinar o cookie
CRON_SECRET=...        # protege a rota /api/manter-ativo chamada pelo cron da Vercel
```
Nenhuma delas tem prefixo `NEXT_PUBLIC_`. Nada de banco no navegador.

## Estrutura de pastas

```
app/
  entrar/                  digitar o código da loja (uma vez por aparelho)
  quem-sou/                escolher o nome de quem está usando
  (app)/layout.tsx         cabeçalho, abas, faixa de estoque, botão "+ Novo pedido"
  (app)/pedidos/           quadro de pedidos do dia (rota inicial)
  (app)/encomendas/        próximos domingos: o que já foi encomendado x base de produção
  (app)/estoque/           cardápio, estoque do dia, insumos
  (app)/clientes/
  (app)/fechamento/
  api/                     route handlers (ex.: /api/dia/[dia], /api/versao/[dia])
components/
  ui/                      Button, Input, Segmented, Stepper, Modal, Drawer, Toast, Pill
  pedidos/  estoque/  clientes/  fechamento/
lib/
  db/                      conexão (sql), consultas e chamadas das funções do banco; só importado no servidor
  dominio/                 regras puras e testáveis: dinheiro, telefone, itens, dia, pedidos, mensagens, fechamento, erros
  acesso/                  cookie assinado, checagem do código, usuário atual
  hooks/                   useDia, useDadosDoDia (atualização periódica), ...
db/
  migrations/              0001 a 0005, próximas numeradas
  seed_inicial.sql         cardápio real do Nilton + nomes de quem usa
scripts/                   migrate.ts, seed.ts
docs/                      ESPECIFICACAO.md, PROMPTS.md, DEPLOY.md
vercel.json                cron diário que chama /api/manter-ativo (evita o Supabase gratuito pausar)
prototipo/                 protótipo HTML de referência (não é código de produção)
```

## Regras de negócio que não podem quebrar

1. **Estoque do dia nunca fica negativo.** A checagem é feita no banco, dentro de `criar_pedido`, `editar_pedido` e `reativar_pedido` (travando a linha do estoque). O front também bloqueia o botão +, mas a palavra final é do banco. Nunca crie ou edite pedido com `insert`/`update` direto nas tabelas: sempre `select * from criar_pedido($1::jsonb)` e afins.
2. **"Vendido" é sempre calculado** (views `vendido_dia` e `estoque_restante`), nunca guardado. Pedido cancelado devolve os itens ao estoque automaticamente.
3. **Número do pedido é sequencial por dia** (#1, #2...) e gerado pelo banco (`contador_dia`). Nunca calcule no front.
4. **Preço e total são calculados no banco** a partir do cardápio. O front só manda `produto_id` e `quantidade`. Os itens guardam cópia de nome e preço, então mudar o preço depois não altera pedidos antigos.
5. **Telefone** é guardado só com dígitos, com DDD e sem o 55 do país (ex.: `55999990001` para (55) 99999-0001). Normalize com `lib/dominio/telefone.ts` em todo lugar.
6. **Aviso de duplicado:** ao digitar um telefone que já tem pedido não cancelado no mesmo dia, mostrar aviso com número, quem anotou e itens. É aviso, não bloqueio.
7. Produto sem linha em `estoque_dia` para o dia = "sem controle" (vende à vontade).
8. Produtos vendidos por kg aceitam passo de 0,5.
9. Fuso horário: `America/Sao_Paulo`. O "dia de venda" é a data local, nunca UTC.
10. Cancelar é o caminho normal. Apagar de vez só existe para pedidos já cancelados, com confirmação.
11. **Dia de venda padrão:** hoje, se for domingo; senão, o próximo domingo. Encomenda é só um pedido com `dia` no futuro; remarcar é `editar_pedido` com outro `dia` (o banco confere o estoque do novo dia e dá número novo).
12. **Fiado** é uma forma de pagamento (`pagamento = 'fiado'`, `pago = false` até receber). "Fiado em aberto" soma pedidos de todos os dias, não só do dia atual.
13. **Custo e lucro:** o item do pedido guarda o custo do produto no momento da venda (como faz com o preço). Lucro vem da view `resumo_dia` (vendas de produtos − custo − despesas). Nunca recalcule lucro com o custo atual do cardápio.
14. **Tele** padrão de R$ 10,00 ao escolher entrega (editável).
15. **Lançamento mínimo = nome + 1 item.** Hoje eles anotam só isso na planilha (`docs/referencia/planilha-atual.xlsx`); telefone, entrega, pagamento e horário são opcionais e vêm com padrão (retirada, Pix). Nunca torne obrigatório um campo que a planilha não tinha.
16. **Falta entregar** por produto = soma dos itens de pedidos não cancelados e ainda não finalizados. É o substituto do filtro "VENDA RISOTO / ENTREGA RISOTO" da planilha.

## Acesso (sem e-mail, sem senha individual)

- Um **código da loja** (`LOJA_CODIGO`) é digitado uma vez em cada aparelho, em `/entrar`. Se estiver certo, o servidor grava um cookie httpOnly, assinado com `SESSAO_SEGREDO`, válido por 1 ano. Errou: espera de 1 segundo antes de responder.
- Depois, em `/quem-sou`, a pessoa toca no próprio nome (lista da tabela `usuarios`, com opção "Adicionar meu nome"). O id fica num cookie e vai como `usuario_id` nos pedidos. Dá para trocar pelo cabeçalho.
- O `proxy.ts` manda para `/entrar` quem não tem o cookie válido e para `/quem-sou` quem não escolheu nome.
- Motivo do código: o sistema mostra telefone e endereço de clientes; sem ele, qualquer um com o link veria tudo. Se `LOJA_CODIGO` estiver vazio, o acesso fica livre (só usar em desenvolvimento).
- Todo mundo tem o mesmo poder. Não há papéis.

## Atualização entre aparelhos (sem tempo real pago)

- O banco não empurra mudanças. Cada tela consulta `versao_dia(dia)` a cada 4 s e só busca os dados do dia de novo quando a versão muda.
- **A consulta para quando a aba está escondida** (`document.visibilityState`) **ou quando ninguém mexe na tela há 10 minutos.** Volta na hora ao tocar na tela. Isso é obrigatório: uma tela esquecida aberta consultando sem parar gasta à toa a cota de tráfego do plano gratuito e as execuções de função da Vercel.
- Depois de qualquer gravação, atualizar na hora (sem esperar os 4 s).
- Mostrar discretamente "Atualizado há X s" e um botão "Atualizar".

## Design

Identidade "campeira", utilitária, feita para celular e para ser lida rápido. Referência visual: o protótipo.

- Cores (tokens no Tailwind): `campo` verde `#2F5D3A` (ação principal), `brasa` `#B45309` (pedidos novos, destaque), `ok` `#1F7A47`, `atencao` `#A16207`, `erro` `#B42318`, fundo `#EDF0EA`, superfície branca, texto `#1D231F`. Tema escuro com o mesmo cuidado.
- Fontes: Barlow Condensed (títulos, números de pedido, horários, quantidades) + Figtree (texto), via `next/font/google`.
- **Regras fixas:** border-radius máximo de 8px; nada de glassmorphism; nada de texto com gradiente; nada de cara de SaaS genérico (hero, cards iguais com sombra grande, ícones decorativos, emoji como enfeite).
- Estado codificado em forma, não só em texto: faixa colorida à esquerda do card por status, pílulas "Atrasado", "A receber", "Entrega".
- Alvos de toque de no mínimo 44px no celular. Tudo deve funcionar com uma mão.
- Interface 100% em português do Brasil, com tom direto ("Salvar pedido", "Cliente retirou", "Recebi").
- Dinheiro sempre `R$ 0,00` via `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`. Valores `numeric` do Postgres chegam como texto: converta num lugar só (`lib/db`).

## Convenções de código

- TypeScript strict, sem `any`. Tipos das linhas do banco escritos à mão em `lib/db/tipos.ts`.
- **Datas:** configure o driver para devolver colunas `date` como texto `YYYY-MM-DD` (sem virar `Date`), senão o fuso joga o domingo para sábado. `time` também como texto `HH:MM`.
- `lib/db` só pode ser importado no servidor (`import 'server-only'`). Toda consulta usa parâmetros (tagged template do `postgres`), nunca concatenação de texto.
- Toda entrada de Server Action/Route Handler passa por `zod` e pela checagem de acesso.
- Regras de negócio puras ficam em `lib/dominio/` com teste no Vitest. Componentes não fazem conta de estoque nem de dinheiro na mão.
- Erros do banco (`ESTOQUE_INSUFICIENTE:<produto>`, `ENDERECO_OBRIGATORIO`, `SEM_ITENS`, `NOME_OBRIGATORIO`, `PEDIDO_NAO_ENCONTRADO`) viram mensagens amigáveis em `lib/dominio/erros.ts`.
- Botões que gravam ficam desabilitados enquanto salvam (evita pedido duplicado por toque duplo).
- Em produção a conexão usa o Transaction pooler do Supabase (porta 6543), então o driver precisa de `prepare: false`.

## Manter o Supabase gratuito acordado

O Supabase gratuito pausa o projeto depois de uma semana com pouca atividade (eles podem ficar uma semana sem vender). Por isso existe `/api/manter-ativo`: uma Route Handler que confere o cabeçalho `Authorization: Bearer ${CRON_SECRET}`, roda `select 1` e responde `{ ok: true }`. O `vercel.json` agenda essa rota uma vez por dia (o máximo do plano gratuito da Vercel).

## Como trabalhar neste projeto

- Uma tarefa por prompt. Faça só o que o prompt pede; se notar algo fora do escopo, anote no final da resposta em vez de implementar.
- Antes de codar uma tarefa grande, diga em poucas linhas o plano e os arquivos que vai tocar.
- Ao terminar: rode `npm run typecheck`, `npm run lint` e os testes relacionados, e conserte o que quebrar.
- Termine sempre com: o que mudou, como testar na mão (passo a passo curto) e uma sugestão de mensagem de commit em português (`feat: ...`, `fix: ...`).
- Pergunte antes de instalar dependência nova ou de alterar uma migração já aplicada (crie uma migração nova em vez disso).
