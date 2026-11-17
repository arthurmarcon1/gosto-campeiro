# Especificação · Central de Pedidos Gosto Campeiro

Versão 2, atualizada com as respostas do Nilton (17/11/2026). Referência visual e de fluxo: `prototipo/index.html`.
Itens marcados com **[em aberto]** ainda dependem de resposta (lista na seção 9).

---

## 0. O que o Nilton respondeu (resumo)

| Tema | Resposta |
|---|---|
| Dias de venda | **Domingo.** Aceitam encomenda com dias de antecedência, mas a maioria dos pedidos chega no próprio domingo. |
| Volume | Cerca de **80 pedidos** num domingo cheio. |
| Onde chegam os pedidos | Quase tudo no **WhatsApp do celular da mãe**. Às vezes pelo Instagram ou por ligação, no celular do Nilton. |
| Estoque | Só do **produto pronto**. Matéria-prima fica de fora. |
| Produção | Já existe uma **base de produção** fixa; quase nunca sobra. |
| Entrega | Sim, **tele fixa de R$ 10,00**. |
| Pagamento | Pix, dinheiro, cartão e **fiado** (só 2 ou 3 clientes). |
| Quem usa | **Rafaela, Nilton e Diovanna**, no **computador e no celular**. |
| Relatórios | Dinheiro, total vendido, **custo e lucro** (no dia e no mês). |
| Prazo | "Pra ontem". Teste piloto em **qualquer domingo**, junto com a planilha. |
| Suporte | Pelo WhatsApp ou por ligação. |

Cardápio (preços do Nilton):

| Produto | Preço | Vende por |
|---|---|---|
| Frango assado | R$ 60,00 | unidade |
| Coxa e sobrecoxa | R$ 12,00 | par |
| Risoto | R$ 12,00 | prato |
| Costela desossada | R$ 85,00 | kg |
| Costela normal | R$ 75,00 | kg |
| Costela de porco | R$ 50,00 | kg |
| Maionese | R$ 12,00 | porção |
| Pudim | R$ 40,00 | unidade |
| Torta de bolacha | R$ 25,00 | unidade |

Já está em `db/seed_inicial.sql`, junto com **Polenta (R$ 10,00)**, que aparece na planilha mas não estava na lista dele. O **custo** de cada produto ainda não veio (está 0) e é necessário para o lucro.

### O que a planilha atual mostra (`docs/referencia/planilha-atual.xlsx`)

- Cada linha é um pedido com **só o nome**, a quantidade de cada produto (Risoto, Frango, Coxa, Maionese, Pudim, Polenta, Carne kg, C. Porco kg), o total e uma observação. **Não anotam telefone, endereço, pagamento, horário nem se foi entregue.** O sistema precisa ser tão rápido quanto digitar uma linha: nome + itens e salvar.
- Eles filtram a planilha para saber **quantos risotos ainda faltam entregar** ("VENDA RISOTO" − "ENTREGA RISOTO"). No sistema isso vira o contador "Falta entregar" por produto (5.3).
- Preços divergentes: na fórmula a carne sai a R$ 74,90 e o porco a R$ 50, mas a tabela da planilha diz R$ 65 e R$ 45. A tabela não é usada pelas fórmulas. **[em aberto]**
- O total geral soma só até a linha 101 e a lista vai até a 136 (pedidos depois do 99º ficam fora do total). Comparar com cuidado no piloto.

---

## 1. Problema

- Os pedidos chegam quase todos no WhatsApp da mãe; o resto cai no Instagram e no telefone do Nilton. Tudo é repassado para uma planilha do Excel e, no pico de domingo (cerca de 80 pedidos), a planilha não dá conta.
- Consequências: pedido esquecido, pedido anotado duas vezes, venda de item que já acabou, ninguém sabe o que já foi pago, e não se sabe o lucro.

## 2. Objetivo do MVP

1. Um lugar só onde Rafaela, Nilton e Diovanna lançam e acompanham pedidos, no celular ou no computador.
2. Estoque do produto pronto por dia, que desconta sozinho e trava quando acaba.
3. Encomendas para os próximos domingos, com a soma do que já está vendido para planejar a produção.
4. Fechamento do dia e do mês: total vendido, dinheiro recebido por forma de pagamento, fiado em aberto, custo e lucro.

**Primeiro domingo (piloto):** seções 3, 5.1, 5.2, 5.3 e a parte de cardápio e estoque da 5.4. O resto entra nas semanas seguintes (ordem em `docs/PROMPTS.md`).

Fora do MVP (fase 2): controle de matéria-prima/insumos, pedido feito pelo próprio cliente num link, integração com API do WhatsApp, impressão de comanda, nota fiscal.

## 3. Acesso

Sem e-mail e sem senha por pessoa, para não atrasar ninguém:
1. Na primeira vez em cada aparelho, a pessoa digita o **código da loja** (combinado com o Nilton). O aparelho fica liberado por 1 ano.
2. Em seguida toca no próprio nome ("Quem é você?"): **Rafaela, Nilton, Diovanna** (e Arthur, para suporte), ou "Adicionar meu nome". O nome aparece nos pedidos que ela lançar e pode ser trocado no cabeçalho.

Todo mundo pode tudo. O código existe porque o sistema mostra telefone e endereço dos clientes; sem ele, qualquer pessoa com o link veria esses dados.

## 4. Modelo de dados

Em `db/migrations/` (Postgres puro, testado). Resumo:

- `usuarios` (nome, ativo): só para saber quem anotou
- `produtos` (nome, preco, **custo**, unidade `un|kg`, categoria, ordem, ativo)
- `estoque_dia` (dia, produto_id, quantidade preparada)
- `clientes` (telefone único, nome, endereco, observacoes)
- `pedidos` (dia, numero, cliente_*, canal, tipo, endereco, horario, taxa_entrega, total, pagamento, pago, troco_para, observacoes, status, criado_por)
- `pedido_itens` (pedido_id, produto_id, nome, preco e **custo** copiados no momento da venda, quantidade)
- `despesas` (dia, descricao, categoria, valor): gastos avulsos do dia
- `contador_dia` (dia, ultimo) para a numeração
- `insumos`: a tabela existe, mas a tela fica para a fase 2
- Views: `vendido_dia`, `estoque_restante`, `resumo_dia` (faturamento, recebido, a receber, custo, despesas e lucro por dia)
- Funções: `criar_pedido(p)`, `editar_pedido(p_id, p)` (pode mudar a data de uma encomenda), `reativar_pedido(p_id)`, `versao_dia(dia)`

Status do pedido: `novo → preparo → pronto → finalizado`, mais `cancelado`.
Canal: `whatsapp | ligacao | instagram | balcao`. Pagamento: `pix | dinheiro | cartao | fiado`.

## 5. Telas

### 5.1 Estrutura comum

- **Cabeçalho:** "GOSTO CAMPEIRO" + seletor "Dia de venda" + botão grande "+ Novo pedido" (sempre visível, também flutuante no celular).
- **Dia de venda padrão:** hoje, se hoje for domingo; senão, **o próximo domingo**. Atalhos no seletor: "Hoje", "Próximo domingo", e as datas que já têm encomendas.
- **Abas:** Pedidos (com contador de ativos) · Encomendas · Estoque · Clientes · Fechamento.
- No canto: nome de quem está usando, com "Trocar".
- **Faixa de estoque:** abaixo das abas, um bloco por produto com estoque definido no dia: nome, "restam X de Y", barrinha. Amarelo quando restam ≤ 15% (mínimo 2); vermelho com "Esgotado" em 0.
- Se o dia escolhido não for hoje, aviso discreto "Você está vendo o domingo 22/11".
- **Atualização:** a tela confere a cada 4 s se algo mudou no dia e, se mudou, recarrega. Para de conferir com a aba escondida ou após 10 min sem ninguém tocar na tela; volta ao tocar. Mostra "Atualizado há X s" e botão "Atualizar". Se a consulta falhar: "Sem conexão, os dados podem estar desatualizados".
- **Computador e celular:** no computador, o quadro mostra as 4 colunas lado a lado e a gaveta de pedido fica na lateral; no celular, coluna única com filtro por status e gaveta em tela cheia.

### 5.2 Novo pedido / Editar pedido

Ordem dos campos (pensada para quem está respondendo o WhatsApp):

**Para salvar basta nome + 1 item** (é assim que eles anotam hoje). Todo o resto já vem preenchido (retirada, Pix, sem horário) ou é opcional.

1. **Cliente: nome ou telefone** (um campo só, foco automático). Ao digitar letras, sugere clientes já cadastrados pelo nome; ao digitar números, procura pelo telefone. Escolher uma sugestão preenche nome, telefone e endereço e mostra "Último pedido em 15/11: 1x Frango assado..." com **Repetir último pedido**. Não achou: o que foi digitado vira o nome (ou o telefone) e o outro campo aparece logo abaixo, opcional.
2. **Aviso de duplicado:** com o mesmo telefone, ou o mesmo nome, já com pedido não cancelado no dia: "Já tem pedido de Maria nesse dia (#7 por Rafaela: 1x Frango assado). Confira se não é o mesmo pedido anotado duas vezes."
3. **Para o dia:** começa no dia selecionado no cabeçalho; atalhos "Hoje" e "Próximo domingo" e um calendário. É assim que se lança encomenda para outro domingo. Ao editar, mudar a data remarca a encomenda (o banco confere o estoque do novo dia e dá um número novo nesse dia).
4. **Pedido veio por:** WhatsApp · Ligação · Instagram · Balcão.
5. **Itens:** grade com os produtos ativos, agrupados por categoria (Frango, Risoto, Costela, Acompanhamento, Sobremesa). Cada item: nome, preço ("R$ 85,00/kg" para costelas), situação do estoque ("restam 7", "esgotado", "passa 1 do estoque") e − / +. Costelas andam de 0,5 em 0,5 kg e também aceitam digitar o peso (ex.: 1,3 kg, porque a costela é pesada na hora). O + fica desabilitado quando não há estoque.
6. **Retirada ou entrega** + **Horário combinado**.
7. Se entrega: **Endereço** (obrigatório) e **Tele**, já preenchida com **R$ 10,00** (dá para mudar ou zerar).
8. **Pagamento:** Pix · Dinheiro · Cartão · **Fiado**, e a caixa "Já está pago" (escondida quando for fiado). Se dinheiro e não pago: "Troco para".
9. **Observações**.
10. Rodapé fixo: resumo dos itens, **total grande**, erros e **Salvar pedido** (desabilitado enquanto salva).

Depois de salvar: fecha e mostra "Pedido #12 lançado para domingo 22/11" com **Copiar confirmação** (texto 6.2).

Erros em linguagem simples: "Coloque o nome do cliente", "Adicione pelo menos um item", "Pedido de entrega precisa de endereço", "Sem estoque suficiente de Frango assado no domingo 22/11. Diminua a quantidade ou aumente o estoque na aba Estoque".

### 5.3 Pedidos (quadro do dia)

- Busca por nome, telefone ou número (#12).
- Resumo: "64 pedidos em 22/11 · R$ 4.380,00 · 2 atrasados".
- **Falta entregar** (substitui o filtro da planilha): uma linha por produto com vendido, entregue e falta, ex.: "Risoto: 120 vendidos · 75 entregues · **45 faltam**". Entregue = pedido em Finalizados. Fica sempre visível no topo do quadro, compacta no celular.
- Colunas **Novos · Em preparo · Prontos · Finalizados**, com contador. Pensar em 80 pedidos: cards compactos, e a coluna Finalizados recolhida por padrão no celular.
- Ordenação: horário combinado (sem horário no fim), depois número. Finalizados: mais recente primeiro.
- **Card:** número grande, horário, pílulas (Atrasado / Retirada ou Entrega / "Pago · Pix", "A receber · Dinheiro" ou "Fiado"), nome + telefone, itens ("1x Frango assado", "1,5 kg Costela desossada"), endereço, observação em destaque, total, canal e quem anotou.
- **Ações:** avançar status ("Começar preparo" → "Marcar pronto" → "Cliente retirou" ou "Saiu p/ entrega"), voltar etapa (↶), Editar, Recebi (se não pago), WhatsApp (`https://wa.me/55<tel>?text=<mensagem>`), Cancelar (confirmação: "Os itens voltam para o estoque do dia").
- **Atrasado:** dia = hoje, horário passou, status novo/preparo/pronto. Contorno vermelho. Recalcula a cada minuto.
- Cancelados numa seção recolhida, com Reativar (confere estoque) e Apagar de vez (com confirmação).

### 5.4 Encomendas (nova)

Para planejar a produção dos próximos domingos.
- Lista dos próximos domingos (e de qualquer outra data com pedido), cada um com: nº de pedidos, total em R$, e uma tabela por produto com **já encomendado**, **base de produção (estoque do dia)** e **ainda disponível**.
- Tocar num dia abre o quadro daquele dia.
- Aviso quando um produto encomendado não tem estoque definido no dia ("Defina a base de produção do domingo 29/11").

### 5.5 Estoque (cardápio e base de produção)

Tabela: Produto (nome + categoria) · Preço · **Custo** · **Preparado no dia** (vazio = sem controle) · Vendido · Restam (com barra) · No cardápio (liga/desliga) · Editar.
- "Preparado" salva ao sair do campo.
- **"Usar a base de produção"**: botão que copia as quantidades do último domingo para o dia selecionado (o Nilton disse que a produção é praticamente fixa).
- Modal de produto: nome, preço, custo, vende por (unidade ou kg), categoria, posição. O normal é desligar "No cardápio"; excluir só se nunca foi vendido.
- Insumos: fora do MVP.

### 5.6 Clientes

- Busca por nome, telefone ou endereço. Lista: nome, telefone, endereço, último pedido (data + resumo), **Repetir pedido** e **Novo**.
- Clientes entram sozinhos a cada pedido com telefone.
- **Importar planilha** (.xlsx ou .csv): escolher as colunas de nome, telefone e endereço; prévia de 10 linhas; telefones normalizados; duplicados por telefone atualizados; relatório final "312 importados, 14 atualizados, 3 ignorados".
- **Fiado em aberto:** filtro/selo nos clientes com pedidos fiado não pagos, com o total devido e o botão "Recebi" por pedido.

### 5.7 Fechamento (dia e mês)

Alternar **Dia** (o domingo selecionado) e **Mês** (soma dos dias do mês, com uma linha por domingo).
- Blocos: Pedidos · **Total vendido** · **Dinheiro recebido** (por forma: Pix, Dinheiro, Cartão) · **A receber** (inclui fiado) · **Custo** · **Despesas** · **Lucro**.
- Lucro = vendas de produtos − custo dos produtos − despesas do dia. A tele aparece separada. **[em aberto: a tele fica com eles ou com o motoboy? Se for do motoboy, ela não entra como receita.]**
- **Despesas do dia:** lista e "+ Despesa" (descrição, categoria opcional, valor). Ex.: gás, carvão, embalagens, motoboy.
- Tabela por produto: vendido, preparado, sobrou, valor, custo.
- **Falta receber** (do dia) e **Fiado em aberto** (de todos os dias), com "Recebi".
- **Baixar Excel (.xlsx)** com uma linha por pedido: Nº, Dia, Horário, Cliente, Telefone, Tipo, Endereço, Itens, Tele, Total, Pagamento, Pago, Status, Canal, Anotado por, Observações. No mês, uma aba extra com o resumo por domingo.
- **Copiar resumo para WhatsApp** (texto 6.3).
- Se algum produto vendido estiver com custo 0, aviso: "Lucro incompleto: falta o custo de Pudim e Torta de bolacha".

### 5.8 Quem usa

Na tela "Quem é você?": Rafaela, Nilton, Diovanna, Arthur; "Adicionar meu nome"; num cantinho, "Gerenciar nomes" (renomear e desativar).

## 6. Textos prontos

### 6.1 Formato de item
- Por unidade: `1x Frango assado`, `2x Coxa e sobrecoxa (par)`
- Por kg: `1,5 kg Costela desossada`

### 6.2 Confirmação para o cliente
```
Olá, Maria! Seu pedido nº 12 no Gosto Campeiro está anotado para domingo, 22/11:

• 1x Frango assado – R$ 60,00
• 1,5 kg Costela desossada – R$ 127,50
• 1x Maionese (porção) – R$ 12,00
• Tele – R$ 10,00

Total: R$ 209,50
Entrega por volta das 12:00 em Rua Exemplo, 120
Pagamento: Pix

Obrigado pela preferência!
```
**[em aberto: chave Pix que vai na mensagem e se querem mudar o texto]**

### 6.3 Resumo do fechamento
```
Fechamento Gosto Campeiro – domingo 22/11
78 pedidos · R$ 5.240,00
Recebido: R$ 4.910,00 (Pix R$ 3.200 · Dinheiro R$ 1.050 · Cartão R$ 660)
A receber: R$ 330,00 (fiado R$ 180,00)
Custo: R$ 2.400,00 · Despesas: R$ 310,00 · Lucro: R$ 2.330,00

Vendido:
• 42x Frango assado
• 18,5 kg Costela desossada
```

## 7. Requisitos não funcionais

- Aguenta o pico de domingo: cerca de 80 pedidos e 3 pessoas lançando ao mesmo tempo.
- Funciona em celular Android de entrada, em 4G fraco, e no computador.
- Instalável na tela inicial (PWA) com ícone e nome "Gosto Campeiro".
- Lançar um pedido simples em menos de 30 segundos.
- Mudanças aparecem nos outros aparelhos em até 5 segundos.
- Custo zero no começo: Supabase gratuito só como banco Postgres, com cron diário para não pausar (eles usam só aos domingos, então o cron é obrigatório). Ver `docs/DEPLOY.md`.
- A atualização periódica para com a aba escondida ou parada.

## 8. Critérios de aceite

Piloto (primeiro domingo):
1. Rafaela e Diovanna lançam pedidos ao mesmo tempo em aparelhos diferentes e o Nilton vê os dois no quadro em até 5 s.
2. Com 1 frango restante, dois pedidos simultâneos de 1 frango: um salva e o outro recebe "Sem estoque suficiente".
3. Cancelar um pedido devolve os itens na faixa de estoque na hora.
4. Digitar um telefone que já pediu no dia mostra o aviso de duplicado.
5. Encomenda lançada na terça para o domingo aparece no quadro do domingo e desconta o estoque daquele domingo.
5b. Um pedido só com nome + itens é lançado em menos de 30 segundos.
5c. No fim do domingo, o total de pedidos, o total vendido e os risotos entregues batem com a planilha que eles mantiveram em paralelo.
6. Um aparelho sem o código da loja não vê nenhum dado (nem por URL interna nem pelas rotas /api).
7. Com a URL do projeto e a chave anon do Supabase, a API REST não devolve nenhum dado.

Depois do piloto:
8. Fechamento do mês bate com a soma dos domingos; lucro bate com a conta manual de um domingo.
9. O Excel abre certo no Excel do Windows (acentos, valores numéricos).
10. Fiado em aberto mostra o total devido por cliente, somando domingos diferentes.
11. Uma aba deixada aberta e escondida para de consultar o banco.

## 9. Em aberto

- **Custo de cada produto** (sem isso o lucro sai errado).
- **Tele:** a taxa de R$ 10 fica com eles ou com o motoboy?
- **Chave Pix** e texto da mensagem de confirmação.
- **Lista de clientes** para importar (a planilha veio sem dados).
- **Preços:** carne/costela (R$ 65, R$ 74,90, R$ 75 ou R$ 85?) e costela de porco (R$ 45 ou R$ 50?).
- **Polenta** continua? **Torta de bolacha** é novidade?
- Topam concentrar os pedidos num WhatsApp Business aberto em mais de um aparelho?
- Valor do desenvolvimento e da mensalidade.
