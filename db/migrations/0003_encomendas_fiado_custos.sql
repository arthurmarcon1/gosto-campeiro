-- =============================================================
-- 0003 · Ajustes vindos da conversa com o Nilton (17/11/2026)
--  1. Fiado: nova forma de pagamento (poucos clientes pagam depois).
--  2. Custo: cada produto tem custo; o item do pedido guarda o custo
--     do momento da venda (para calcular lucro do dia e do mês).
--  3. Despesas avulsas do dia (gás, carvão, embalagem, motoboy...).
--  4. Encomendas: editar um pedido pode mudar a data de entrega
--     (confere o estoque do novo dia e pega número novo nesse dia).
-- =============================================================

-- 1. Fiado
alter table pedidos drop constraint if exists pedidos_pagamento_check;
alter table pedidos add constraint pedidos_pagamento_check
  check (pagamento in ('pix', 'dinheiro', 'cartao', 'fiado'));

-- 2. Custo
alter table produtos     add column if not exists custo numeric(10,2) not null default 0 check (custo >= 0);
alter table pedido_itens add column if not exists custo numeric(10,2) not null default 0;

create or replace function _gravar_itens(p_pedido uuid, p_itens jsonb)
returns numeric language plpgsql as $$
declare v_total numeric := 0;
begin
  delete from pedido_itens where pedido_id = p_pedido;
  insert into pedido_itens (pedido_id, produto_id, nome, preco, custo, quantidade)
  select p_pedido, pr.id, pr.nome, pr.preco, pr.custo, (x->>'quantidade')::numeric
  from jsonb_array_elements(p_itens) x
  join produtos pr on pr.id = (x->>'produto_id')::uuid
  where (x->>'quantidade')::numeric > 0;
  select coalesce(sum(preco * quantidade), 0) into v_total from pedido_itens where pedido_id = p_pedido;
  return v_total;
end $$;

-- 3. Despesas avulsas
create table if not exists despesas (
  id          uuid primary key default gen_random_uuid(),
  dia         date not null,
  descricao   text not null,
  categoria   text,
  valor       numeric(10,2) not null check (valor > 0),
  criado_por  uuid references usuarios (id) on delete set null,
  criado_em   timestamptz not null default now()
);
create index if not exists despesas_dia_idx on despesas (dia);
alter table despesas enable row level security;

-- 4. Editar pedido podendo mudar a data (encomenda remarcada)
create or replace function editar_pedido(p_id uuid, p jsonb)
returns pedidos language plpgsql as $$
declare
  v_old pedidos;
  v_pedido pedidos;
  v_cliente uuid;
  v_sub numeric;
  v_dia date;
  v_num int;
  v_taxa numeric := case when p->>'tipo' = 'entrega' then coalesce((p->>'taxa_entrega')::numeric, 0) else 0 end;
begin
  select * into v_old from pedidos where id = p_id for update;
  if not found then raise exception 'PEDIDO_NAO_ENCONTRADO'; end if;
  if coalesce(trim(p->>'cliente_nome'), '') = '' then raise exception 'NOME_OBRIGATORIO'; end if;
  if jsonb_array_length(coalesce(p->'itens', '[]'::jsonb)) = 0 then raise exception 'SEM_ITENS'; end if;
  if p->>'tipo' = 'entrega' and coalesce(trim(p->>'endereco'), '') = '' then raise exception 'ENDERECO_OBRIGATORIO'; end if;

  v_dia := coalesce((p->>'dia')::date, v_old.dia);
  v_num := v_old.numero;

  if v_old.status <> 'cancelado' then
    perform _conferir_estoque(v_dia, p->'itens', p_id);
  end if;

  if v_dia <> v_old.dia then
    insert into contador_dia (dia, ultimo) values (v_dia, 1)
    on conflict (dia) do update set ultimo = contador_dia.ultimo + 1
    returning ultimo into v_num;
  end if;

  v_cliente := _upsert_cliente(nullif(p->>'cliente_telefone', ''), trim(p->>'cliente_nome'), p->>'endereco');

  update pedidos set
    dia = v_dia,
    numero = v_num,
    cliente_id = v_cliente,
    cliente_nome = trim(p->>'cliente_nome'),
    cliente_telefone = nullif(p->>'cliente_telefone', ''),
    canal = coalesce(p->>'canal', canal),
    tipo = coalesce(p->>'tipo', tipo),
    endereco = case when p->>'tipo' = 'entrega' then p->>'endereco' end,
    horario = nullif(p->>'horario', '')::time,
    taxa_entrega = v_taxa,
    pagamento = coalesce(p->>'pagamento', pagamento),
    pago = coalesce((p->>'pago')::boolean, pago),
    troco_para = nullif(p->>'troco_para', '')::numeric,
    observacoes = nullif(p->>'observacoes', '')
  where id = p_id;

  v_sub := _gravar_itens(p_id, p->'itens');
  update pedidos set total = v_sub + v_taxa where id = p_id returning * into v_pedido;
  return v_pedido;
end $$;

-- Resumo financeiro por dia (fechamento do dia e do mês)
-- receita_produtos: soma dos itens | taxas: tele | custo_produtos: custo dos itens
create or replace view resumo_dia as
  with ped as (
    select p.dia,
           count(*) as pedidos,
           sum(p.total) as faturamento,
           sum(p.taxa_entrega) as taxas,
           sum(p.total) filter (where p.pago) as recebido,
           sum(p.total) filter (where not p.pago) as a_receber
    from pedidos p where p.status <> 'cancelado' group by p.dia
  ), itens as (
    select p.dia, sum(i.preco * i.quantidade) as receita_produtos, sum(i.custo * i.quantidade) as custo_produtos
    from pedido_itens i join pedidos p on p.id = i.pedido_id
    where p.status <> 'cancelado' group by p.dia
  ), desp as (
    select dia, sum(valor) as despesas from despesas group by dia
  )
  select coalesce(ped.dia, desp.dia) as dia,
         coalesce(ped.pedidos, 0) as pedidos,
         coalesce(ped.faturamento, 0) as faturamento,
         coalesce(itens.receita_produtos, 0) as receita_produtos,
         coalesce(ped.taxas, 0) as taxas,
         coalesce(ped.recebido, 0) as recebido,
         coalesce(ped.a_receber, 0) as a_receber,
         coalesce(itens.custo_produtos, 0) as custo_produtos,
         coalesce(desp.despesas, 0) as despesas,
         coalesce(itens.receita_produtos, 0) - coalesce(itens.custo_produtos, 0) as lucro_bruto,
         coalesce(itens.receita_produtos, 0) - coalesce(itens.custo_produtos, 0) - coalesce(desp.despesas, 0) as lucro
  from ped
  left join itens on itens.dia = ped.dia
  full join desp on desp.dia = ped.dia;
alter view resumo_dia set (security_invoker = true);

-- "Algo mudou no dia?" agora também olha despesas
create or replace function versao_dia(p_dia date)
returns text language sql stable as $$
  select concat_ws('|',
    (select count(*) || ':' || coalesce(max(atualizado_em)::text, '') from pedidos where dia = p_dia),
    (select count(*) || ':' || coalesce(sum(quantidade)::text, '') from estoque_dia where dia = p_dia),
    (select count(*) || ':' || coalesce(max(atualizado_em)::text, '') from produtos),
    (select count(*) || ':' || coalesce(sum(valor)::text, '') from despesas where dia = p_dia));
$$;

-- Mesmo bloqueio da 0002 para o que foi criado aqui (no Supabase)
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
