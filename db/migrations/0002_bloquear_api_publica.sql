-- =============================================================
-- No Supabase, toda tabela do schema public também fica exposta pela
-- API REST automática (quem tiver a URL do projeto e a chave "anon").
-- Este sistema NÃO usa essa API: o servidor Next.js fala direto com o
-- Postgres pela DATABASE_URL. Então fechamos a porta:
--   1. RLS ligado em todas as tabelas, sem nenhuma policy = a API não lê nem grava nada.
--      (O dono das tabelas, usado pela DATABASE_URL, não é afetado.)
--   2. Os papéis anon e authenticated perdem acesso a tabelas, views e funções.
-- No Postgres local (Docker) os papéis anon/authenticated não existem
-- e este arquivo roda sem erro do mesmo jeito.
-- =============================================================

alter table usuarios      enable row level security;
alter table produtos      enable row level security;
alter table estoque_dia   enable row level security;
alter table clientes      enable row level security;
alter table pedidos       enable row level security;
alter table pedido_itens  enable row level security;
alter table insumos       enable row level security;
alter table contador_dia  enable row level security;

-- Views rodam com a permissão de quem consulta (não furam o RLS)
alter view vendido_dia      set (security_invoker = true);
alter view estoque_restante set (security_invoker = true);

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
    end if;
  end loop;
end $$;

revoke execute on all functions in schema public from public;
