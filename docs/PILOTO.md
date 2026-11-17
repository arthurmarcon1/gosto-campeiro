# Revisão para o piloto

Resultado do Prompt 7: onde cada regra está garantida, o que foi testado e o roteiro para testar os critérios de aceite no domingo, com 2 aparelhos.

## Testes automáticos

| Comando | O que confere | Resultado em 17/11/2026 |
|---|---|---|
| `npm run test` | Regras puras: telefone, dinheiro, itens, datas, erros, estoque, pedidos (atrasado, falta entregar, duplicado, ordem), mensagem 6.2, cookies assinados, pausa da consulta periódica, fechamento, encomendas, importação | todos passando |
| `npm run teste:concorrencia` | 10 pedidos simultâneos (conexões separadas) com estoque 1 → 1 salvo e 9 `ESTOQUE_INSUFICIENTE`; 20 simultâneos → números 1..21 sem repetir; 10 edições simultâneas disputando 5 unidades → 5 aceitas, restante 0 | tudo certo |
| `npm run simular:domingo -- --dia=AAAA-MM-DD --pedidos=80 --minutos=5` | 3 pessoas lançando 80 pedidos variados (só no banco local) | 75 lançados, 5 recusados por estoque (esperado com a base usada) |

Medido no navegador (Chromium, tela de 360 px, CPU 4× mais lenta, servidor de desenvolvimento): quadro com 75 pedidos aparece em ~2,7 s; um pedido gravado em outro aparelho aparece na tela em ~1,8 s.

## Segurança

- Todas as rotas `/api` passam por `responder()` (`lib/rota.ts`), que chama `exigirAcesso()`. Sem cookie: 401.
- Todas as Server Actions (`app/_acoes/*.ts`) começam com `exigirAcesso()`, menos `entrar` (é a própria tela do código).
- O `proxy.ts` manda para `/entrar` quem não tem o cookie e responde 401 nas rotas `/api`. Testado com curl: páginas, `/api/*`, chamada direta de Server Action e cookie forjado, todos bloqueados.
- Nenhuma consulta é montada com texto: tudo usa o tagged template do `postgres`. `unsafe()` só aparece em `scripts/migrate.ts` e `scripts/seed.ts`, que rodam os arquivos `.sql` do próprio repositório.
- Nenhuma variável `NEXT_PUBLIC_`. `lib/db` e `lib/acesso/sessao.ts` têm `import "server-only"`.
- Trocar `LOJA_CODIGO` desconecta todos os aparelhos (a assinatura do cookie inclui o código).

## Onde cada regra do CLAUDE.md está garantida

| Regra | Onde |
|---|---|
| 1. Estoque nunca negativo | `_conferir_estoque` (trava `for update`) em `criar_pedido`, `editar_pedido`, `reativar_pedido`; `definir_estoque` (migração 0004) não deixa o preparado ficar abaixo do vendido. Front: `podeAumentar` desabilita o +. Testado em `teste:concorrencia` |
| 2. Vendido sempre calculado | views `vendido_dia` e `estoque_restante`; cancelar só muda o status (`cancelarPedido`) |
| 3. Número sequencial por dia | `contador_dia` dentro de `criar_pedido`/`editar_pedido`; o front nunca calcula |
| 4. Preço e total no banco | `_gravar_itens` e `criar_pedido`; `salvarPedido` só manda `produto_id` e `quantidade` |
| 5. Telefone só com dígitos | `lib/dominio/telefone.ts`, usado em `salvarPedido`, busca e importação |
| 6. Aviso de duplicado | `possiveisDuplicados` em `lib/dominio/pedidos.ts`, mostrado na gaveta |
| 7. Sem linha de estoque = sem controle | `_conferir_estoque` ignora; `restanteDoProduto` devolve `null` |
| 8. kg de 0,5 em 0,5 | `passoDe` em `lib/dominio/itens.ts`; peso digitável em `GradeItens` |
| 9. Fuso America/Sao_Paulo | `lib/dominio/dia.ts` (Intl com o fuso); conexão com `TimeZone` de São Paulo; `date` volta como texto |
| 10. Cancelar é o normal; apagar só cancelado | `apagarPedido` faz `delete ... where status = 'cancelado'`, com confirmação na tela |
| 11. Dia de venda padrão / encomenda / remarcar | `diaDeVendaPadrao`; campo "Para o dia" na gaveta; `editar_pedido` com outro `dia` |
| 12. Fiado | `pagamento = 'fiado'` nasce com `pago = false` (`salvarPedido`); "Fiado em aberto" soma todos os dias (`fiadoEmAberto`) |
| 13. Custo e lucro | `pedido_itens.custo` copiado na venda; lucro vem de `resumo_dia` |
| 14. Tele padrão R$ 10 | `TELE_PADRAO` na gaveta, preenchida ao escolher Entrega |
| 15. Mínimo = nome + 1 item | validação da gaveta e do `zod`; telefone, entrega, pagamento e horário são opcionais |
| 16. Falta entregar | `faltaEntregar` em `lib/dominio/pedidos.ts`, barra no topo do quadro |

## Roteiro dos critérios de aceite (2 aparelhos)

Antes: no computador, aba Estoque, dia do piloto, preencha a base de produção (ou "Usar a base de produção"). Deixe o Frango assado com **1** sobrando para o teste 2.

1. **Dois lançando, terceiro vendo.** Celular A (Rafaela) e celular B (Diovanna) lançam um pedido cada ao mesmo tempo. No computador (Nilton), aba Pedidos: os dois aparecem em até 5 s sem tocar em nada.
2. **Último frango.** Com "restam 1" no Frango, A e B montam um pedido de 1 frango e tocam em Salvar juntos. Um salva; o outro mostra "Sem estoque suficiente de Frango assado no domingo …".
3. **Cancelar devolve.** Cancele um pedido com frango: a faixa de estoque no topo sobe na hora.
4. **Duplicado.** Lance um pedido com telefone. Num segundo pedido, digite o mesmo telefone: aparece "Já tem pedido de … nesse dia (#N por …)".
5. **Encomenda.** Num dia de semana, lance um pedido com "Para o dia" no domingo seguinte. Troque o cabeçalho para esse domingo: o pedido está no quadro e a faixa desse domingo diminuiu.
5b. **Menos de 30 s.** Cronometre: "+ Novo pedido" → nome → + num item → Salvar pedido. (No teste automático levou menos de 1 s depois de digitar.)
5c. **Bate com a planilha.** No fim do domingo, compare: nº de pedidos e total (Fechamento → Dia) e "Falta entregar" do risoto com a planilha paralela. Lembre que a planilha soma o total só até a linha 101.
6. **Sem código não vê nada.** Numa aba anônima, abra o endereço: vai para "Código da loja". Tente `/api/dia/AAAA-MM-DD`: responde 401.
7. **API do Supabase fechada.** Com a URL do projeto e a chave anon (painel do Supabase → Settings → API):
   ```bash
   curl "https://SEU-PROJETO.supabase.co/rest/v1/pedidos?select=*" -H "apikey: CHAVE_ANON" -H "Authorization: Bearer CHAVE_ANON"
   ```
   Deve voltar erro de permissão ou lista vazia, nunca pedidos.
