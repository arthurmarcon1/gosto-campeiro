-- =============================================================
-- 0004 · Estoque definido pela tela e índices
--  1. definir_estoque: grava (ou apaga) o "Preparado no dia" travando a
--     linha, e recusa um valor menor do que o já vendido no dia
--     (senão o restante ficaria negativo).
--  2. Índice para achar o último pedido de um cliente.
-- =============================================================

create or replace function definir_estoque(p_dia date, p_produto uuid, p_qtd numeric)
returns void language plpgsql as $$
declare
  v_vendido numeric;
begin
  -- Vazio = sem controle (vende à vontade)
  if p_qtd is null then
    delete from estoque_dia where dia = p_dia and produto_id = p_produto;
    return;
  end if;
  if p_qtd < 0 then raise exception 'QUANTIDADE_INVALIDA'; end if;

  insert into estoque_dia (dia, produto_id, quantidade) values (p_dia, p_produto, p_qtd)
  on conflict (dia, produto_id) do nothing;
  perform 1 from estoque_dia where dia = p_dia and produto_id = p_produto for update;

  select coalesce(sum(i.quantidade), 0) into v_vendido
    from pedido_itens i
    join pedidos p on p.id = i.pedido_id
    where p.dia = p_dia and p.status <> 'cancelado' and i.produto_id = p_produto;

  if p_qtd < v_vendido then
    raise exception 'ESTOQUE_ABAIXO_DO_VENDIDO:%', v_vendido;
  end if;

  update estoque_dia set quantidade = p_qtd where dia = p_dia and produto_id = p_produto;
end $$;

create index if not exists pedidos_cliente_idx on pedidos (cliente_id, dia desc);

-- Mesmo bloqueio da 0002 (no Supabase)
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
    end if;
  end loop;
end $$;
revoke execute on all functions in schema public from public;
