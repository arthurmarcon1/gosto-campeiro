# Banco e deploy · Postgres local, Supabase e Vercel

Os nomes dos menus dos painéis mudam com o tempo; se algo não estiver onde está escrito, procure pelo nome da configuração.

## Onde fica o banco

| Ambiente | Banco | Por quê |
|---|---|---|
| Desenvolvimento | Postgres no Docker, **na sua máquina** | Grátis, rápido, você mexe à vontade |
| Produção (o sistema que eles usam) | **Supabase**, plano gratuito, só como banco Postgres | Fica no ar mesmo com seu computador desligado |

O SQL é o mesmo nos dois (`db/migrations/*.sql`, Postgres puro). Trocar de um para o outro é só trocar a `DATABASE_URL`.

Do Supabase usamos **só o banco**: nada de Supabase Auth (o acesso é pelo código da loja), nada de `supabase-js` nem Realtime. A migração `0002` fecha a API REST automática do Supabase para ninguém ler os dados com a chave pública.

## Parte 1 · Banco local (Etapa 0 e Prompt 2)

1. Instale o Docker Desktop.
2. Na pasta do projeto: `docker compose up -d`. O Postgres fica em `localhost:5432` (usuário, senha e banco: `gosto`). Os dados ficam num volume do Docker e sobrevivem a reinícios.
3. `npm run db:migrate` e `npm run db:seed` (scripts criados no Prompt 2).
4. Para ver as tabelas: DBeaver, TablePlus ou uma extensão de Postgres do VS Code com `postgres://gosto:gosto@localhost:5432/gosto`.

## Parte 2 · Supabase (produção)

1. **Liberar uma vaga:** o plano gratuito permite 2 projetos ativos somando todas as organizações em que você é dono ou admin (criar outra organização não adianta). Projetos pausados não contam. Pause, no painel, um projeto seu que não esteja em uso (dá para retomar depois).
2. Crie o projeto novo. Região: **South America (São Paulo)**. Guarde a senha do banco num gerenciador de senhas.
3. Em **Connect** (botão no topo do projeto), copie a connection string do **Transaction pooler** (porta `6543`) e troque `[YOUR-PASSWORD]` pela senha. Ela é a `DATABASE_URL` de produção.
4. Rode as migrações apontando para o Supabase, do seu computador. Para migração e backup use a connection string do **Session pooler** (porta `5432`), que aceita scripts longos sem problema; o app usa a do Transaction pooler.
   ```bash
   DATABASE_URL="postgresql://postgres.xxxx:SENHA@aws-0-sa-east-1.pooler.supabase.com:5432/postgres" npm run db:migrate
   ```
   Depois rode **uma única vez** `npm run db:seed` com a mesma `DATABASE_URL`: ele sobe o cardápio real do Nilton e os nomes (Nilton, Rafaela, Diovanna, Arthur). Os custos ficam 0 até ele passar; preencha na aba Estoque.
5. Conferência de segurança: no **Table Editor** as tabelas devem aparecer com RLS ligado e sem policies. Isso é o esperado.
6. Não precisa copiar nenhuma chave de API (anon, publishable ou service_role). O sistema não usa.

## Parte 3 · Vercel

1. Suba o projeto para um repositório **privado** no GitHub (confira que `.env.local` está no `.gitignore`).
2. Na Vercel: **Add New → Project → Import** o repositório. Framework: Next.js.
3. Em **Environment Variables** (Production e Preview):
   - `DATABASE_URL`: a do Transaction pooler do Supabase
   - `LOJA_CODIGO`: o código que você vai passar para o Nilton (algo como `campeiro-4817`, não `1234`)
   - `SESSAO_SEGREDO`: gere com `openssl rand -base64 32`
   - `CRON_SECRET`: gere outro com `openssl rand -base64 32`
4. Em **Settings → Functions**, escolha a região **São Paulo (gru1)**, perto do banco.
5. Deploy. Em **Settings → Cron Jobs** deve aparecer o `/api/manter-ativo` diário.
6. Abra o endereço no celular, digite o código, escolha o nome e teste os critérios de aceite.
7. Instale na tela inicial de cada celular (menu do navegador → "Adicionar à tela inicial").

## Custos e cuidados do plano gratuito

- **Supabase gratuito pausa** o projeto depois de uma semana com pouca atividade. Como eles vendem só aos domingos, uma semana parada é comum. O cron diário do `/api/manter-ativo` resolve. Se mesmo assim pausar, entre no painel e clique em retomar; os dados continuam lá.
- **Supabase gratuito não tem backup diário automático.** Faça a cópia semanal (abaixo).
- **Limites que importam:** 500 MB de banco e 5 GB de tráfego por mês. Para pedidos de um negócio desse tamanho sobra muito, desde que a atualização automática pare com a aba escondida (regra do CLAUDE.md).
- **Vercel:** o plano Hobby (grátis) aceita cron só uma vez por dia (suficiente aqui) e é restrito a uso pessoal e não comercial; uso comercial pede o plano Pro. Um sistema de pedidos de uma empresa que vende entra como comercial. Considere isso no valor da mensalidade.
- **Domínio próprio** (opcional): custo anual do registro.

## Backup semanal

```bash
pg_dump "$DATABASE_URL_DO_SUPABASE" > backup-$(date +%F).sql
```
(Para o `pg_dump`, use a connection string **Session pooler** ou a direta, não a do Transaction pooler.) O botão "Baixar Excel" do Fechamento também serve como cópia dos pedidos.

## Checklist de produção (conferido no código)

| Item | Onde |
|---|---|
| `prepare: false` no Transaction pooler (porta 6543) | `lib/db/conexao.ts` detecta a porta 6543 sozinho |
| SSL fora da máquina local | `lib/db/conexao.ts` (`ssl: "require"` quando o host não é `localhost`) |
| Fuso da conexão | `America/Sao_Paulo` em toda conexão |
| Cookie `secure` em produção, `httpOnly`, `sameSite=lax`, 1 ano | `lib/acesso/sessao.ts` |
| `SESSAO_SEGREDO` curto em produção derruba o app de propósito | `lib/acesso/config.ts` (exige 32+ caracteres) |
| Nenhuma chave do Supabase no código, nenhum `NEXT_PUBLIC_` | varredura do Prompt 7 (`docs/PILOTO.md`) |
| Cron diário que mantém o Supabase acordado | `vercel.json` (13:00 UTC = 10:00 em Brasília) → `app/api/manter-ativo/route.ts` |
| Região das funções perto do banco | `vercel.json` (`"regions": ["gru1"]`) |
| `db:migrate` idempotente (registra em `_migracoes`) e `db:seed` que não duplica o cardápio | `scripts/migrate.ts`, `scripts/seed.ts` |

## Passo a passo, na ordem

**Supabase**
1. Pause um projeto antigo se já tiver 2 ativos.
2. New project → região **South America (São Paulo)** → anote a senha do banco.
3. **Connect** → copie duas connection strings, trocando `[YOUR-PASSWORD]`:
   - **Session pooler** (porta 5432): só para migração, seed e backup, do seu computador.
   - **Transaction pooler** (porta 6543): a `DATABASE_URL` da Vercel.
4. No seu computador, na pasta do projeto:
   ```bash
   DATABASE_URL="<session pooler>" npm run db:migrate
   DATABASE_URL="<session pooler>" npm run db:seed      # uma vez só
   ```
5. **Table Editor**: as tabelas aparecem com RLS ligado e sem policies (é o esperado).
6. Teste o critério 7 (`docs/PILOTO.md`) com a chave anon: a API REST não devolve dados.

**Vercel**
1. Repositório **privado** no GitHub (o `.env.local` já está no `.gitignore`).
2. Add New → Project → Import → Framework Next.js.
3. Environment Variables (Production e Preview):
   - `DATABASE_URL` = Transaction pooler (porta 6543)
   - `LOJA_CODIGO` = o código combinado com o Nilton (ex.: `campeiro-4817`)
   - `SESSAO_SEGREDO` = `openssl rand -base64 32`
   - `CRON_SECRET` = outro `openssl rand -base64 32`
4. Deploy.
5. Settings → Cron Jobs: confira `/api/manter-ativo` diário. Clique em "Run" uma vez e veja `{"ok":true}` nos logs.
6. Abra no celular, digite o código, escolha o nome, rode o roteiro de `docs/PILOTO.md`.
7. Em cada celular: menu do navegador → "Adicionar à tela inicial".
