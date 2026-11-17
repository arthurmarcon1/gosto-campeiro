# Kit Gosto Campeiro · Central de Pedidos

| Arquivo | Para que serve |
|---|---|
| `CLAUDE.md` | Contexto que o Claude Code lê sozinho em toda sessão: stack, regras de negócio, acesso, design, como trabalhar |
| `docs/ESPECIFICACAO.md` | Respostas do Nilton (topo) e o que o sistema faz, tela por tela. Pendências na seção 9 |
| `docs/PROMPTS.md` | Parte A (prompts 1 a 8, para o primeiro domingo) e Parte B (9 a 12), um por vez com commit entre eles |
| `docs/DEPLOY.md` | Banco local no Docker, Supabase em produção, Vercel, custos e backup |
| `db/migrations/0001_inicial.sql` | Banco completo em Postgres puro: tabelas e as funções que criam pedido sem estourar o estoque |
| `db/migrations/0002_bloquear_api_publica.sql` | Fecha a API REST automática do Supabase (ninguém lê os dados com a chave pública) |
| `db/migrations/0003_encomendas_fiado_custos.sql` | Fiado, custo por produto, despesas do dia, lucro por dia e remarcar encomenda para outra data |
| `db/seed_inicial.sql` | Cardápio real do Nilton e os nomes de quem usa (custos ainda em 0) |
| `docker-compose.yml` | Postgres na sua máquina para desenvolver |
| `.env.example` | Variáveis de ambiente (copie para `.env.local`) |
| `prototipo/index.html` | Protótipo de referência. Abra no navegador (modo demonstração) |

## Decisões desta versão

- **Banco:** Postgres no Docker da sua máquina para desenvolver; Supabase gratuito em produção, usado só como banco (sem Auth, sem Realtime, sem chaves de API).
- **Sem e-mail.** Cada aparelho digita o código da loja uma vez e depois só toca no próprio nome.
- **Atualização:** as telas conferem a cada 4 s se algo mudou e param quando ninguém está olhando.
- **Supabase não pausa:** um cron diário da Vercel faz uma consulta simples no banco.

## Ordem

1. Etapa 0 do `docs/PROMPTS.md`.
2. Parte A (prompts 1 a 8) até o domingo do piloto. Na semana, pegue com o Nilton o que está na seção 9 da especificação (principalmente os custos).
3. Piloto num domingo, junto com a planilha.
4. Parte B (prompts 9 a 12).

## O que já foi testado

As migrações foram rodadas num Postgres local (inclusive duas vezes seguidas, sem erro) com estes cenários, todos passando: número sequencial por dia; total calculado no banco (com kg e taxa de entrega); bloqueio quando o estoque acaba; edição sem contar os próprios itens; cancelamento devolvendo estoque; reativação conferindo estoque; nome e endereço obrigatórios; quem criou o pedido; `versao_dia` mudando quando entra pedido; pagamento fiado; custo copiado no item; remarcar encomenda para outro domingo (com e sem estoque); lucro do dia com despesas (conferido à mão). A `0002` foi testada simulando os papéis do Supabase: o papel público (anon) não lê tabela, view nem função, e o dono continua lendo normalmente.
O teste de vários pedidos *simultâneos* disputando o último item está no Prompt 11 (precisa de Postgres de verdade com várias conexões).
