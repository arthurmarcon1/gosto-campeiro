# Prompts para o Claude Code · Gosto Campeiro

Prazo do Nilton: "pra ontem". Por isso os prompts estão em duas partes:
- **Parte A (Prompts 1 a 8):** o mínimo para o piloto no primeiro domingo (lançar pedido, quadro, estoque, encomendas pelo campo de data, deploy).
- **Parte B (Prompts 9 a 12):** nas semanas seguintes (tela de encomendas, fechamento com custo e lucro, clientes, celular/PWA).

Como usar:
- Abra a pasta do projeto no VS Code, com o `CLAUDE.md` na raiz (o Claude Code lê ele sozinho em toda sessão).
- Rode **um prompt por vez**, na ordem. Teste na mão o que ele pedir e faça commit antes do próximo.
- Use `/clear` entre etapas se a conversa ficar longa; o contexto importante já está no `CLAUDE.md` e em `docs/`.
- Quando algo der errado, use os prompts de manutenção no fim deste arquivo.

---

## Etapa 0 · Antes do Claude Code (você no terminal)

Precisa ter instalado: Node.js LTS, Git e Docker Desktop.

```bash
npx create-next-app@latest gosto-campeiro --typescript --tailwind --eslint --app --src-dir=false --import-alias "@/*"
cd gosto-campeiro
```
Copie para dentro da pasta tudo deste kit: `CLAUDE.md`, `docker-compose.yml`, `.env.example`, `db/`, `docs/` e `prototipo/`.

```bash
cp .env.example .env.local     # e troque LOJA_CODIGO e SESSAO_SEGREDO
docker compose up -d           # sobe o Postgres na sua máquina
git add -A && git commit -m "chore: projeto inicial e kit"
```

---

# Parte A · Para o primeiro domingo

## Prompt 1 · Base do projeto e design

```
Leia o CLAUDE.md, docs/ESPECIFICACAO.md (seções 1, 2, 5.1 e 7) e abra o prototipo/index.html para entender o visual.

Tarefa: preparar a base visual do projeto, sem banco ainda.
1. Configure os tokens de cor (claro e escuro) e as fontes Barlow Condensed + Figtree via next/font, conforme a seção Design do CLAUDE.md. Raio máximo 8px.
2. Crie os componentes em components/ui: Button (primary, default, danger; tamanhos sm, md, lg), Input, Textarea, Segmented (botões segmentados com aria-pressed), Stepper (− valor +, com passo configurável e estados disabled), Pill (default, atencao, erro, mudo), Modal, Drawer (lateral no desktop, tela cheia no celular), Toast (com ação opcional, ex.: "Copiar confirmação").
3. Crie o layout em app/(app)/layout.tsx com: cabeçalho, seletor "Dia de venda", botão "+ Novo pedido", abas (Pedidos, Encomendas, Estoque, Clientes, Fechamento), nome de quem está usando e o espaço da faixa de estoque. Precisa ficar bom no computador e no celular. Use dados falsos por enquanto.
4. Crie páginas vazias para cada aba e uma página /dev/ui que mostre todos os componentes, para eu conferir.

Não instale bibliotecas de componentes. Me mostre o plano antes de começar.
```

## Prompt 2 · Banco de dados (Postgres local)

```
Leia db/migrations/*.sql, db/seed_inicial.sql e a seção 4 da ESPECIFICACAO.md.
O Postgres já está rodando no Docker (docker-compose.yml) e o .env.local tem DATABASE_URL.

Tarefa:
1. Instale o driver postgres (porsager), zod, tsx e server-only. Crie lib/db/index.ts com a conexão (um único cliente reaproveitado entre requisições; prepare: false quando a URL for do pooler do Supabase, porta 6543) e import 'server-only'.
2. Crie scripts/migrate.ts: aplica em ordem os arquivos de db/migrations que ainda não rodaram, registrando numa tabela _migracoes (nome, aplicada_em), cada arquivo dentro de uma transação. E scripts/seed.ts que roda db/seed_inicial.sql. Scripts npm: db:migrate e db:seed.
3. Crie lib/db/tipos.ts com os tipos das linhas (Produto, Pedido, PedidoItem, Cliente, Usuario, EstoqueRestante, Despesa, ResumoDia), convertendo numeric (texto) para number num lugar só. Configure o driver para devolver date como 'YYYY-MM-DD' e time como 'HH:MM' (texto), conforme o CLAUDE.md.
4. Crie lib/dominio com funções puras e testes no Vitest:
   - telefone.ts: normalizar (só dígitos, remove 55 do país quando tiver 12-13 dígitos), formatar "(55) 99999-0001", validar (10 ou 11 dígitos)
   - dinheiro.ts: formatar BRL, ler "12,50" e "1.234,56" como número
   - itens.ts: linhaItem ("2x Frango", "1,5 kg Churrasco"), passo por unidade (un = 1, kg = 0,5)
   - dia.ts: hoje em America/Sao_Paulo no formato YYYY-MM-DD, próximo domingo, dia de venda padrão (hoje se domingo, senão próximo domingo), formatar "domingo 22/11"
   - erros.ts: traduzir os erros do banco (ESTOQUE_INSUFICIENTE:<produto>, ENDERECO_OBRIGATORIO, SEM_ITENS, NOME_OBRIGATORIO, PEDIDO_NAO_ENCONTRADO) para mensagens em português
5. Configure Vitest e os scripts test e typecheck.
6. Rode db:migrate e db:seed e me mostre que as tabelas, o cardápio e os nomes existem.
```

## Prompt 3 · Código da loja e "Quem é você?"

```
Leia a seção "Acesso" do CLAUDE.md e as seções 3 e 5.8 da ESPECIFICACAO.md.

Tarefa:
1. lib/acesso: criar e conferir um cookie httpOnly, secure em produção, sameSite lax, assinado com HMAC-SHA256 usando SESSAO_SEGREDO (Web Crypto, para funcionar no middleware), validade de 1 ano. Comparação do código em tempo constante.
2. /entrar: tela simples com o nome Gosto Campeiro, campo "Código da loja" e botão Entrar. Errou: esperar 1 s e mostrar "Código errado". Acertou: grava o cookie e vai para /quem-sou.
3. /quem-sou: botões grandes com os nomes ativos da tabela usuarios, "Adicionar meu nome" e "Gerenciar nomes" (renomear/desativar). Ao escolher, grava o usuario_id num cookie e vai para /pedidos.
4. middleware.ts: sem cookie de acesso válido → /entrar; sem usuário escolhido → /quem-sou. As rotas /api também devem responder 401 sem o cookie.
5. Cabeçalho: nome de quem está usando com "Trocar".
6. Helper exigirAcesso() para usar no começo de toda Server Action e Route Handler.
Se LOJA_CODIGO estiver vazio, o acesso fica livre (só para desenvolvimento) e isso aparece num aviso no rodapé.
```

## Prompt 4 · Dados do dia, cardápio e estoque

```
Leia a seção "Atualização entre aparelhos" do CLAUDE.md e as seções 5.1 e 5.5 da ESPECIFICACAO.md.

Tarefa:
1. Hook useDia(): dia de venda selecionado, guardado na URL (?dia=2026-11-22). Padrão: hoje se for domingo, senão o próximo domingo. Atalhos "Hoje" e "Próximo domingo" no seletor do cabeçalho; aviso quando não for hoje.
2. Route Handlers: GET /api/versao/[dia] (retorna versao_dia) e GET /api/dia/[dia] (produtos, estoque_restante, pedidos do dia com itens e nome de quem criou).
3. Hook useDadosDoDia(dia): busca /api/dia, consulta /api/versao a cada 4 s e recarrega só quando a versão muda. Para com a aba escondida ou após 10 min sem interação; volta ao tocar na tela. Expõe recarregar() para usar depois de gravar. Mostra "Atualizado há X s" e botão "Atualizar". Escreva teste para a lógica de pausar e retomar.
4. Aba Estoque: tabela com produto, preço, custo, "Preparado no dia" (salva ao sair do campo; vazio apaga a linha de estoque_dia = sem controle), vendido, restam com barra, liga/desliga "No cardápio", editar. Modal de produto (nome, preço, custo, un/kg, categoria, posição).
5. Botão "Usar a base de produção": copia as quantidades do último domingo que tiver estoque para o dia selecionado.
6. Faixa de estoque no layout, com os estados normal / acabando (≤15%, mínimo 2) / esgotado.
Gravações por Server Actions com zod e exigirAcesso().
```

## Prompt 5 · Novo pedido (com encomenda, fiado e tele)

```
Leia a seção 5.2 e o item 6.2 da ESPECIFICACAO.md e veja a gaveta "Novo pedido" no protótipo.

Tarefa: criar components/pedidos/NovoPedidoDrawer.tsx, usado para criar e para editar.
1. Campos na ordem da especificação. Para salvar basta nome + 1 item (regra 15 do CLAUDE.md). Veja como eles anotam hoje em docs/referencia/planilha-atual.xlsx.
2. Primeiro campo único "Cliente: nome ou telefone", com foco automático: letras sugerem clientes pelo nome, números procuram pelo telefone; o outro dado aparece abaixo, opcional.
2b. Campo "Para o dia" (começa no dia do cabeçalho; atalhos "Hoje" e "Próximo domingo"; calendário). O estoque mostrado nos itens é o desse dia. Ao editar, mudar a data remarca a encomenda (editar_pedido já trata isso no banco).
3. Cliente encontrado: preencher telefone/endereço, mostrar último pedido com "Repetir último pedido". Aviso de possível duplicado quando o mesmo telefone ou o mesmo nome já tem pedido no dia.
4. Itens agrupados por categoria, com Stepper e situação do estoque, descontando os itens do próprio pedido ao editar. Produtos por kg: passo de 0,5 e também campo para digitar o peso (ex.: 1,3).
5. Entrega preenche a tele com R$ 10,00 (editável). Pagamento: Pix, Dinheiro, Cartão, Fiado (fiado esconde "Já está pago").
6. Total calculado no front só para exibir. Para salvar, Server Action que chama select * from criar_pedido($1::jsonb) ou editar_pedido($1, $2::jsonb), mandando apenas produto_id e quantidade dos itens, o dia e o usuario_id do cookie.
7. Botão Salvar desabilitado enquanto salva. Erros do banco traduzidos por lib/dominio/erros.ts e mostrados no rodapé.
8. Depois de salvar: recarregar, fechar e mostrar "Pedido #N lançado para domingo 22/11" com ação "Copiar confirmação" (texto 6.2, função pura em lib/dominio/mensagens.ts, com teste).
Escreva testes para a mensagem e para a regra de "pode aumentar a quantidade".
```

## Prompt 6 · Quadro de pedidos

```
Leia a seção 5.3 da ESPECIFICACAO.md e veja o quadro no protótipo. Pense em 80 pedidos num domingo.

Tarefa:
1. Página /pedidos com busca (nome, telefone, #número), resumo do dia e 4 colunas (Novos, Em preparo, Prontos, Finalizados), ordenadas como na especificação. Cards compactos. No computador, colunas lado a lado; no celular, coluna única com filtro por status e Finalizados recolhido.
2. PedidoCard com todas as informações e ações: avançar status (rótulo muda por status e por retirada/entrega), voltar etapa, Editar (abre a gaveta), Recebi, WhatsApp (link wa.me com a mensagem), Cancelar (modal de confirmação). Pílula "Fiado" quando for o caso.
3. Cálculo de "Atrasado" em lib/dominio/pedidos.ts (com teste) e recálculo a cada minuto.
3b. Barra "Falta entregar" no topo do quadro (regra 16 do CLAUDE.md): por produto, vendido · entregue · falta, com teste da conta em lib/dominio/pedidos.ts.
4. Seção recolhida de Cancelados com Reativar (reativar_pedido) e Apagar de vez (só para cancelados, com confirmação).
5. Mudança de status otimista (o card muda na hora; se o servidor recusar, volta e mostra o erro), depois recarregar().
```

## Prompt 7 · Teste de concorrência e revisão para o piloto

```
Revisão antes do primeiro domingo, sem features novas:
1. Escreva scripts/teste-concorrencia.ts: com o Postgres local, coloca estoque 1 de um produto e dispara 10 criar_pedido simultâneos (conexões separadas). Deve sair exatamente 1 pedido e 9 erros ESTOQUE_INSUFICIENTE, e os números de pedido não podem repetir. Rode e me mostre o resultado.
2. Simule um domingo: script que lança 80 pedidos variados em 5 minutos e confira que o quadro continua rápido no celular.
3. Segurança: alguma rota /api ou Server Action sem exigirAcesso()? Alguma consulta montada com concatenação de texto? Alguma variável de ambiente indo para o navegador?
4. Confira as regras do CLAUDE.md uma por uma e me diga onde cada uma está garantida.
5. Rode build, lint, typecheck e testes; corrija o que quebrar.
6. Me entregue os critérios de aceite do piloto (seção 8 da ESPECIFICACAO.md) com o passo a passo para testar cada um com 2 aparelhos.
```

## Prompt 8 · Deploy (Supabase + Vercel)

```
Leia docs/DEPLOY.md e a seção "Manter o Supabase gratuito acordado" do CLAUDE.md.
1. Crie /api/manter-ativo (confere Authorization: Bearer CRON_SECRET, roda select 1) e o vercel.json com um cron diário para essa rota. Eles só usam aos domingos, então isso é obrigatório.
2. Confira se o projeto está pronto para produção: db:migrate funcionando com a DATABASE_URL do Supabase, prepare: false no Transaction pooler, variáveis de ambiente, cookie secure em produção, nada de chave do Supabase no código.
3. Me diga exatamente o que configurar em cada painel (Supabase e Vercel), na ordem, incluindo rodar db:seed uma única vez em produção para subir o cardápio real e os nomes.
Não faça push sem eu pedir.
```

---

# Parte B · Depois do piloto

## Prompt 9 · Encomendas

```
Leia a seção 5.4 da ESPECIFICACAO.md.

Tarefa: aba /encomendas.
1. Lista dos próximos domingos e de qualquer data futura com pedido: nº de pedidos, total em R$ e uma tabela por produto com já encomendado, base de produção (estoque do dia) e ainda disponível.
2. Aviso quando um produto encomendado não tem estoque definido naquele dia, com botão que leva para a aba Estoque já no dia certo.
3. Tocar num dia abre o quadro daquele dia.
Consulta no servidor (uma só, agrupando por dia e produto), com teste da agregação.
```

## Prompt 10 · Fechamento do dia e do mês (custo, despesas, lucro, fiado)

```
Leia a seção 5.7 e o item 6.3 da ESPECIFICACAO.md e a view resumo_dia em db/migrations/0003_encomendas_fiado_custos.sql.

Tarefa:
1. Página /fechamento com alternância Dia / Mês. Blocos: pedidos, total vendido, dinheiro recebido por forma, a receber (com fiado separado), custo, despesas, lucro. Use a view resumo_dia; no mês, uma linha por domingo e o total.
2. Despesas do dia: lista e "+ Despesa" (descrição, categoria opcional, valor), editar e apagar.
3. Tabela por produto (vendido, preparado, sobrou, valor, custo) e aviso "Lucro incompleto" quando algum produto vendido estiver com custo 0.
4. "Falta receber" do dia e "Fiado em aberto" de todos os dias, com "Recebi".
5. "Baixar Excel" (.xlsx, uma linha por pedido; no mês, aba extra com o resumo por domingo; valores numéricos de verdade, cabeçalho em negrito). Peça aprovação antes de instalar a biblioteca.
6. "Copiar resumo para WhatsApp" (texto 6.3).
Contas que não vierem prontas da view ficam em lib/dominio/fechamento.ts com testes (cancelados, tele, fiado, custo 0).
```

## Prompt 11 · Clientes e importação da planilha

```
Leia a seção 5.6 da ESPECIFICACAO.md.

Tarefa:
1. Página /clientes com busca e lista (nome, telefone, endereço, último pedido com data e resumo). Botões "Repetir pedido" e "Novo" abrindo a gaveta preenchida.
2. Selo e filtro "Fiado em aberto" com o total devido por cliente.
3. Importar planilha .xlsx ou .csv: escolher a coluna de nome, telefone e endereço, prévia de 10 linhas, normalizar telefones, gravar em lotes (upsert por telefone) e mostrar o relatório final. Peça aprovação antes de instalar a biblioteca de leitura de planilha.
4. Paginação no servidor se passar de 500 clientes.
```

## Prompt 12 · Celular, computador e PWA

```
Tarefa: deixar o sistema redondo nos dois aparelhos.
1. Revise todas as telas em 360px e em 1366px: alvos de toque ≥ 44px, nada cortado, gaveta de pedido em tela cheia no celular com o botão Salvar sempre visível acima do teclado.
2. Botão flutuante "+ Novo pedido" no celular. No computador, atalho de teclado "N" para novo pedido e Esc para fechar.
3. PWA: manifest (nome "Gosto Campeiro", cor do tema verde campo, ícones 192/512 simples com as iniciais GC; me diga onde trocar pelos ícones reais) para instalar na tela inicial. Sem cache offline por enquanto.
4. Teste o tema escuro em todas as telas.
```

---

## Fase 2 (depois que estiver rodando)

**Pedido pelo próprio cliente**
```
Quero uma página pública /pedir, sem código da loja, onde o cliente monta o pedido a partir do cardápio do dia e do estoque restante. O pedido entra no quadro com um selo "Feito pelo cliente" para a equipe confirmar. Proponha: como liberar só essa página sem expor o resto, como evitar spam (limite por telefone/IP, confirmação), e a migração nova necessária. Só o plano primeiro.
```

**Insumos e ficha técnica** (o Nilton disse que por enquanto só quer o produto pronto)
```
Quero que cada produto tenha uma ficha técnica (ex.: 1 frango assado usa 1 frango cru e 1 embalagem) e que finalizar um pedido desconte os insumos. Proponha o modelo de dados e onde acontece o desconto, considerando cancelamento e edição. Só o plano primeiro.
```

**Impressão de comanda**
```
Quero imprimir a comanda de cada pedido numa impressora térmica de 58 ou 80 mm. Proponha a forma mais simples que funcione a partir do navegador do celular ou do computador da cozinha.
```

---

## Prompts de manutenção

**Bug**
```
Bug: [o que aconteceu]. Esperado: [o que deveria acontecer]. Passos: [1, 2, 3]. Tela/arquivo: [...].
Antes de mudar código, me diga a causa provável e onde está. Depois corrija com a menor mudança possível e escreva um teste que pegaria esse bug.
```

**Mudar regra de negócio**
```
Nova regra: [descreva]. Atualize primeiro docs/ESPECIFICACAO.md e o CLAUDE.md (se for regra crítica), depois o código. Se precisar mexer no banco, crie uma nova migração em db/migrations em vez de editar a 0001.
```

**Revisar um commit**
```
Revise as mudanças do último commit (git diff HEAD~1) procurando: bugs, quebra das regras do CLAUDE.md, problemas de segurança e textos fora do padrão. Liste por gravidade, sem corrigir ainda.
```
