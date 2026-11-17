-- =============================================================
-- Gosto Campeiro · Central de Pedidos
-- Migração inicial (PostgreSQL 15+ puro: roda no Docker local e no Supabase)
--
-- Regras críticas que este arquivo garante no banco:
--  1. Estoque do dia nunca fica negativo, mesmo com várias pessoas
--     lançando pedidos ao mesmo tempo (trava de linha no estoque).
--  2. Número do pedido é sequencial por dia (#1, #2, ...) sem
--     repetir, mesmo com lançamentos simultâneos.
--  3. Pedido cancelado devolve os itens para o estoque do dia
--     (o "vendido" é sempre calculado, nunca guardado).
--  4. Preço e total são calculados aqui, a partir do cardápio.
--
-- O acesso é controlado pela aplicação (código da loja). O banco
-- só aceita conexões com a DATABASE_URL, que fica no servidor.
-- =============================================================

-- ---------- Quem usa o sistema (só o nome, sem senha) ----------
create table if not exists usuarios (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null unique,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- ---------- Cardápio ----------
create table if not exists produtos (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null,
  preco      numeric(10,2) not null default 0 check (preco >= 0),
  unidade    text not null default 'un' check (unidade in ('un', 'kg')),
  categoria  text,
  ordem      int not null default 99,
  ativo      boolean not null default true,
  criado_em  timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- ---------- Estoque do dia (quanto foi preparado) ----------
-- Sem linha para o produto no dia = produto "sem controle" (não bloqueia venda).
create table if not exists estoque_dia (
  dia         date not null,
  produto_id  uuid not null references produtos (id) on delete cascade,
  quantidade  numeric(10,2) not null check (quantidade >= 0),
  primary key (dia, produto_id)
);

-- ---------- Clientes ----------
create table if not exists clientes (
  id             uuid primary key default gen_random_uuid(),
  telefone       text unique,               -- só dígitos, com DDD, sem 55 do país. Ex.: 55999990001
  nome           text not null,
  endereco       text,
  observacoes    text,
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);

-- ---------- Pedidos ----------
create table if not exists pedidos (
  id                uuid primary key default gen_random_uuid(),
  dia               date not null,
  numero            int not null,
  cliente_id        uuid references clientes (id) on delete set null,
  cliente_nome      text not null,
  cliente_telefone  text,
  canal             text not null default 'whatsapp' check (canal in ('whatsapp', 'ligacao', 'instagram', 'balcao')),
  tipo              text not null default 'retirada' check (tipo in ('retirada', 'entrega')),
  endereco          text,
  horario           time,
  taxa_entrega      numeric(10,2) not null default 0 check (taxa_entrega >= 0),
  total             numeric(10,2) not null default 0,
  pagamento         text not null default 'pix' check (pagamento in ('pix', 'dinheiro', 'cartao')),
  pago              boolean not null default false,
  troco_para        numeric(10,2),
  observacoes       text,
  status            text not null default 'novo' check (status in ('novo', 'preparo', 'pronto', 'finalizado', 'cancelado')),
  criado_por        uuid references usuarios (id) on delete set null,
  criado_em         timestamptz not null default now(),
  atualizado_em     timestamptz not null default now(),
  unique (dia, numero)
);
create index if not exists pedidos_dia_idx on pedidos (dia);
create index if not exists pedidos_tel_dia_idx on pedidos (cliente_telefone, dia);

create table if not exists pedido_itens (
  id          uuid primary key default gen_random_uuid(),
  pedido_id   uuid not null references pedidos (id) on delete cascade,
  produto_id  uuid references produtos (id) on delete set null,
  nome        text not null,                 -- cópia do nome no momento da venda
  preco       numeric(10,2) not null,        -- cópia do preço no momento da venda
  quantidade  numeric(10,2) not null check (quantidade > 0)
);
create index if not exists pedido_itens_pedido_idx on pedido_itens (pedido_id);
create index if not exists pedido_itens_produto_idx on pedido_itens (produto_id);

-- ---------- Insumos (matéria-prima e embalagens) ----------
create table if not exists insumos (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null,
  unidade        text not null default 'un',
  quantidade     numeric(10,2) not null default 0 check (quantidade >= 0),
  minimo         numeric(10,2) not null default 0 check (minimo >= 0),
  atualizado_em  timestamptz not null default now()
);

-- ---------- Contador de número do pedido por dia ----------
create table if not exists contador_dia (
  dia     date primary key,
  ultimo  int not null default 0
);

-- atualizado_em sempre correto (usado para saber se algo mudou)
create or replace function tocar_atualizado_em()
returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;

drop trigger if exists pedidos_tocar on pedidos;
create trigger pedidos_tocar before update on pedidos for each row execute function tocar_atualizado_em();
drop trigger if exists clientes_tocar on clientes;
create trigger clientes_tocar before update on clientes for each row execute function tocar_atualizado_em();
drop trigger if exists produtos_tocar on produtos;
create trigger produtos_tocar before update on produtos for each row execute function tocar_atualizado_em();
drop trigger if exists insumos_tocar on insumos;
create trigger insumos_tocar before update on insumos for each row execute function tocar_atualizado_em();

-- ---------- Vendido por produto/dia (sempre calculado) ----------
create or replace view vendido_dia as
  select p.dia, i.produto_id, sum(i.quantidade) as vendido
  from pedido_itens i
  join pedidos p on p.id = i.pedido_id
  where p.status <> 'cancelado'
  group by p.dia, i.produto_id;

-- Estoque do dia com restante (faixa do topo e aba Estoque)
create or replace view estoque_restante as
  select e.dia, e.produto_id, e.quantidade as preparado,
         coalesce(v.vendido, 0) as vendido,
         e.quantidade - coalesce(v.vendido, 0) as restante
  from estoque_dia e
  left join vendido_dia v on v.dia = e.dia and v.produto_id = e.produto_id;

-- =============================================================
-- Funções de negócio (a aplicação chama com: select * from criar_pedido($1::jsonb))
-- =============================================================

-- Confere estoque dos itens, travando as linhas de estoque do dia (FOR UPDATE)
-- para que dois pedidos simultâneos não vendam o mesmo item.
-- p_itens: [{ "produto_id": uuid, "quantidade": number }, ...]
-- p_ignorar_pedido: pedido sendo editado/reativado (os itens dele não contam como vendidos)
create or replace function _conferir_estoque(p_dia date, p_itens jsonb, p_ignorar_pedido uuid)
returns void language plpgsql as $$
declare
  r record;
  v_vendido numeric;
  v_preparado numeric;
begin
  for r in
    select (x->>'produto_id')::uuid as produto_id, sum((x->>'quantidade')::numeric) as qtd
    from jsonb_array_elements(p_itens) x
    group by 1
    order by 1                                   -- ordem fixa evita deadlock
  loop
    select quantidade into v_preparado from estoque_dia
      where dia = p_dia and produto_id = r.produto_id
      for update;
    if found then
      select coalesce(sum(i.quantidade), 0) into v_vendido
        from pedido_itens i
        join pedidos p on p.id = i.pedido_id
        where p.dia = p_dia and p.status <> 'cancelado'
          and i.produto_id = r.produto_id
          and (p_ignorar_pedido is null or p.id <> p_ignorar_pedido);
      if v_vendido + r.qtd > v_preparado then
        raise exception 'ESTOQUE_INSUFICIENTE:%', (select nome from produtos where id = r.produto_id);
      end if;
    end if;
  end loop;
end $$;

-- Grava/atualiza cliente pelo telefone e devolve o id (null se sem telefone)
create or replace function _upsert_cliente(p_tel text, p_nome text, p_endereco text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  if p_tel is null or length(p_tel) < 10 then return null; end if;
  insert into clientes (telefone, nome, endereco)
  values (p_tel, p_nome, nullif(p_endereco, ''))
  on conflict (telefone) do update
    set nome = excluded.nome,
        endereco = coalesce(excluded.endereco, clientes.endereco)
  returning id into v_id;
  return v_id;
end $$;

-- Regrava os itens com os preços ATUAIS do cardápio e devolve o subtotal
create or replace function _gravar_itens(p_pedido uuid, p_itens jsonb)
returns numeric language plpgsql as $$
declare v_total numeric := 0;
begin
  delete from pedido_itens where pedido_id = p_pedido;
  insert into pedido_itens (pedido_id, produto_id, nome, preco, quantidade)
  select p_pedido, pr.id, pr.nome, pr.preco, (x->>'quantidade')::numeric
  from jsonb_array_elements(p_itens) x
  join produtos pr on pr.id = (x->>'produto_id')::uuid
  where (x->>'quantidade')::numeric > 0;
  select coalesce(sum(preco * quantidade), 0) into v_total from pedido_itens where pedido_id = p_pedido;
  return v_total;
end $$;

-- Cria pedido. p: {
--   dia, usuario_id, cliente_nome, cliente_telefone, canal, tipo, endereco, horario,
--   taxa_entrega, pagamento, pago, troco_para, observacoes,
--   itens: [{produto_id, quantidade}]
-- }
create or replace function criar_pedido(p jsonb)
returns pedidos language plpgsql as $$
declare
  v_dia date := coalesce((p->>'dia')::date, (now() at time zone 'America/Sao_Paulo')::date);
  v_num int;
  v_cliente uuid;
  v_pedido pedidos;
  v_sub numeric;
  v_taxa numeric := case when p->>'tipo' = 'entrega' then coalesce((p->>'taxa_entrega')::numeric, 0) else 0 end;
begin
  if coalesce(trim(p->>'cliente_nome'), '') = '' then raise exception 'NOME_OBRIGATORIO'; end if;
  if jsonb_array_length(coalesce(p->'itens', '[]'::jsonb)) = 0 then raise exception 'SEM_ITENS'; end if;
  if p->>'tipo' = 'entrega' and coalesce(trim(p->>'endereco'), '') = '' then raise exception 'ENDERECO_OBRIGATORIO'; end if;

  perform _conferir_estoque(v_dia, p->'itens', null);

  insert into contador_dia (dia, ultimo) values (v_dia, 1)
  on conflict (dia) do update set ultimo = contador_dia.ultimo + 1
  returning ultimo into v_num;

  v_cliente := _upsert_cliente(nullif(p->>'cliente_telefone', ''), trim(p->>'cliente_nome'), p->>'endereco');

  insert into pedidos (dia, numero, cliente_id, cliente_nome, cliente_telefone, canal, tipo, endereco, horario,
                       taxa_entrega, pagamento, pago, troco_para, observacoes, criado_por)
  values (v_dia, v_num, v_cliente, trim(p->>'cliente_nome'), nullif(p->>'cliente_telefone', ''),
          coalesce(p->>'canal', 'whatsapp'), coalesce(p->>'tipo', 'retirada'),
          case when p->>'tipo' = 'entrega' then p->>'endereco' end,
          nullif(p->>'horario', '')::time, v_taxa, coalesce(p->>'pagamento', 'pix'),
          coalesce((p->>'pago')::boolean, false), nullif(p->>'troco_para', '')::numeric,
          nullif(p->>'observacoes', ''), nullif(p->>'usuario_id', '')::uuid)
  returning * into v_pedido;

  v_sub := _gravar_itens(v_pedido.id, p->'itens');
  update pedidos set total = v_sub + v_taxa where id = v_pedido.id returning * into v_pedido;
  return v_pedido;
end $$;

-- Edita pedido existente (mesmo formato de p; dia, número e quem criou não mudam)
create or replace function editar_pedido(p_id uuid, p jsonb)
returns pedidos language plpgsql as $$
declare
  v_old pedidos;
  v_pedido pedidos;
  v_cliente uuid;
  v_sub numeric;
  v_taxa numeric := case when p->>'tipo' = 'entrega' then coalesce((p->>'taxa_entrega')::numeric, 0) else 0 end;
begin
  select * into v_old from pedidos where id = p_id for update;
  if not found then raise exception 'PEDIDO_NAO_ENCONTRADO'; end if;
  if coalesce(trim(p->>'cliente_nome'), '') = '' then raise exception 'NOME_OBRIGATORIO'; end if;
  if jsonb_array_length(coalesce(p->'itens', '[]'::jsonb)) = 0 then raise exception 'SEM_ITENS'; end if;
  if p->>'tipo' = 'entrega' and coalesce(trim(p->>'endereco'), '') = '' then raise exception 'ENDERECO_OBRIGATORIO'; end if;

  if v_old.status <> 'cancelado' then
    perform _conferir_estoque(v_old.dia, p->'itens', p_id);
  end if;

  v_cliente := _upsert_cliente(nullif(p->>'cliente_telefone', ''), trim(p->>'cliente_nome'), p->>'endereco');

  update pedidos set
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

-- Reativa um pedido cancelado, conferindo se ainda há estoque
create or replace function reativar_pedido(p_id uuid)
returns pedidos language plpgsql as $$
declare
  v_old pedidos;
  v_itens jsonb;
  v_pedido pedidos;
begin
  select * into v_old from pedidos where id = p_id for update;
  if not found then raise exception 'PEDIDO_NAO_ENCONTRADO'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('produto_id', produto_id, 'quantidade', quantidade)), '[]'::jsonb)
    into v_itens from pedido_itens where pedido_id = p_id and produto_id is not null;
  perform _conferir_estoque(v_old.dia, v_itens, p_id);
  update pedidos set status = 'novo' where id = p_id returning * into v_pedido;
  return v_pedido;
end $$;

-- "Algo mudou no dia?" Barato de consultar a cada poucos segundos.
create or replace function versao_dia(p_dia date)
returns text language sql stable as $$
  select concat_ws('|',
    (select count(*) || ':' || coalesce(max(atualizado_em)::text, '') from pedidos where dia = p_dia),
    (select count(*) || ':' || coalesce(sum(quantidade)::text, '') from estoque_dia where dia = p_dia),
    (select count(*) || ':' || coalesce(max(atualizado_em)::text, '') from produtos));
$$;
