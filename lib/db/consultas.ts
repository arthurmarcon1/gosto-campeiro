import "server-only";
import { hoje } from "@/lib/dominio/dia";
import { db } from "./index";
import type { LinhaEncomenda } from "@/lib/dominio/encomendas";
import type {
  ClienteComUltimo,
  DadosDia,
  DataComPedidos,
  Despesa,
  ResumoDia,
  EstoqueRestante,
  PedidoCompleto,
  Produto,
} from "./tipos";

/** "Algo mudou no dia?" — barato, consultado a cada 4 s. */
export async function versaoDia(dia: string): Promise<string> {
  const [r] = await db()<{ v: string }[]>`select versao_dia(${dia}::date) as v`;
  return r.v;
}

export async function listarProdutos(): Promise<Produto[]> {
  return db()<Produto[]>`
    select p.id, p.nome, p.preco, p.custo, p.unidade, p.categoria, p.ordem, p.ativo,
           exists (select 1 from pedido_itens i where i.produto_id = p.id) as vendido_alguma_vez
    from produtos p
    order by p.ordem, p.nome`;
}

export async function estoqueDoDia(dia: string): Promise<EstoqueRestante[]> {
  return db()<EstoqueRestante[]>`
    select dia, produto_id, preparado, vendido, restante
    from estoque_restante where dia = ${dia}::date`;
}

/** Pedidos com itens e o nome de quem anotou; `onde` é o filtro (fragmento parametrizado). */
function pedidosCompletos(onde: ReturnType<ReturnType<typeof db>>) {
  return db()<PedidoCompleto[]>`
    select p.id, p.dia, p.numero, p.cliente_id, p.cliente_nome, p.cliente_telefone, p.canal, p.tipo,
           p.endereco, p.horario, p.taxa_entrega, p.total, p.pagamento, p.pago, p.troco_para,
           p.observacoes, p.status, p.criado_por,
           to_json(p.criado_em) #>> '{}' as criado_em,
           to_json(p.atualizado_em) #>> '{}' as atualizado_em,
           u.nome as criado_por_nome,
           coalesce((
             select json_agg(json_build_object(
                      'id', i.id, 'pedido_id', i.pedido_id, 'produto_id', i.produto_id, 'nome', i.nome,
                      'preco', i.preco, 'custo', i.custo, 'quantidade', i.quantidade,
                      'unidade', coalesce(pr.unidade, 'un'))
                    order by coalesce(pr.ordem, 999), i.nome)
             from pedido_itens i left join produtos pr on pr.id = i.produto_id
             where i.pedido_id = p.id
           ), '[]'::json) as itens
    from pedidos p
    left join usuarios u on u.id = p.criado_por
    where ${onde}
    order by p.dia, p.numero`;
}

/** Pedidos de um ou mais dias (inclusive), com itens. */
export async function pedidosDosDias(inicio: string, fim: string = inicio): Promise<PedidoCompleto[]> {
  return pedidosCompletos(db()`p.dia between ${inicio}::date and ${fim}::date`);
}

export async function pedidoPorId(id: string): Promise<PedidoCompleto | null> {
  const [p] = await pedidosCompletos(db()`p.id = ${id}::uuid`);
  return p ?? null;
}

/** Pedidos fiado ainda não pagos, de todos os dias. */
export async function fiadoEmAberto(): Promise<PedidoCompleto[]> {
  return pedidosCompletos(db()`p.pagamento = 'fiado' and not p.pago and p.status <> 'cancelado'`);
}

/** Pedidos não pagos (fora fiado) de um dia: "Falta receber". */
export async function faltaReceberDoDia(dia: string): Promise<PedidoCompleto[]> {
  return pedidosCompletos(db()`p.dia = ${dia}::date and not p.pago and p.status <> 'cancelado'`);
}

/** Datas de hoje em diante com pedidos ativos (atalhos do cabeçalho). */
export async function datasComPedidos(): Promise<DataComPedidos[]> {
  return db()<DataComPedidos[]>`
    select dia, count(*)::int as pedidos
    from pedidos
    where dia >= ${hoje()}::date and status <> 'cancelado'
    group by dia order by dia limit 12`;
}

export async function dadosDoDia(dia: string): Promise<DadosDia> {
  const [versao, produtos, estoque, pedidos, datas] = await Promise.all([
    versaoDia(dia),
    listarProdutos(),
    estoqueDoDia(dia),
    pedidosDosDias(dia),
    datasComPedidos(),
  ]);
  return { dia, versao, produtos, estoque, pedidos, datasComPedidos: datas };
}

/**
 * Busca clientes por nome, telefone ou endereço, com o último pedido e o fiado em aberto.
 * `termo` vazio lista os mais recentes.
 */
export async function buscarClientes(opcoes: {
  termo?: string;
  soFiado?: boolean;
  limite?: number;
  pagina?: number;
}): Promise<{ clientes: ClienteComUltimo[]; total: number }> {
  const termo = (opcoes.termo ?? "").trim();
  const digitos = termo.replace(/\D/g, "");
  const limite = Math.min(opcoes.limite ?? 50, 200);
  const deslocamento = Math.max(0, (opcoes.pagina ?? 0) * limite);
  const like = `%${termo.toLowerCase()}%`;
  const likeTel = digitos.length >= 2 ? `%${digitos}%` : null;
  const soFiado = opcoes.soFiado ?? false;

  const sql = db();
  const filtro = sql`
    (${termo} = '' or lower(c.nome) like ${like} or lower(coalesce(c.endereco, '')) like ${like}
       or (${likeTel}::text is not null and c.telefone like ${likeTel}))
    and (not ${soFiado} or f.total > 0)`;

  const linhas = await sql<(ClienteComUltimo & { total_geral: number })[]>`
    select c.id, c.telefone, c.nome, c.endereco, c.observacoes,
           coalesce(f.total, 0) as fiado_aberto,
           coalesce(f.pedidos, 0)::int as pedidos_fiado_aberto,
           coalesce(f.lista, '[]'::json) as fiado_pedidos,
           (
             select json_build_object(
               'id', p.id, 'dia', p.dia, 'numero', p.numero, 'tipo', p.tipo, 'endereco', p.endereco,
               'pagamento', p.pagamento,
               'itens', coalesce((
                 select json_agg(json_build_object('produto_id', i.produto_id, 'nome', i.nome,
                          'quantidade', i.quantidade, 'unidade', coalesce(pr.unidade, 'un'))
                        order by coalesce(pr.ordem, 999))
                 from pedido_itens i left join produtos pr on pr.id = i.produto_id
                 where i.pedido_id = p.id), '[]'::json))
             from pedidos p
             where p.cliente_id = c.id and p.status <> 'cancelado'
             order by p.dia desc, p.numero desc limit 1
           ) as ultimo_pedido,
           count(*) over ()::int as total_geral
    from clientes c
    left join lateral (
      select sum(p.total) as total, count(*) as pedidos,
             json_agg(json_build_object('id', p.id, 'dia', p.dia, 'numero', p.numero, 'total', p.total)
                      order by p.dia, p.numero) as lista
      from pedidos p
      where p.cliente_id = c.id and p.pagamento = 'fiado' and not p.pago and p.status <> 'cancelado'
    ) f on true
    where ${filtro}
    order by coalesce(f.total, 0) > 0 desc,
             (select max(p.dia) from pedidos p where p.cliente_id = c.id) desc nulls last,
             c.nome
    limit ${limite} offset ${deslocamento}`;

  const total = linhas[0]?.total_geral ?? 0;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return { clientes: linhas.map(({ total_geral, ...c }) => c), total };
}

/**
 * Encomendas de hoje em diante: uma consulta só, por dia e produto,
 * com o já encomendado (pedidos não cancelados) e a base de produção (estoque do dia).
 */
export async function linhasEncomendas(desde: string): Promise<LinhaEncomenda[]> {
  return db()<LinhaEncomenda[]>`
    with ped as (
      select dia, count(*)::int as pedidos, sum(total) as total
      from pedidos where dia >= ${desde}::date and status <> 'cancelado'
      group by dia
    ), enc as (
      select p.dia, i.produto_id, sum(i.quantidade) as encomendado
      from pedido_itens i join pedidos p on p.id = i.pedido_id
      where p.dia >= ${desde}::date and p.status <> 'cancelado' and i.produto_id is not null
      group by p.dia, i.produto_id
    ), est as (
      select dia, produto_id, quantidade from estoque_dia where dia >= ${desde}::date
    ), juntos as (
      select coalesce(enc.dia, est.dia) as dia, coalesce(enc.produto_id, est.produto_id) as produto_id,
             coalesce(enc.encomendado, 0) as encomendado, est.quantidade as preparado
      from enc full join est on est.dia = enc.dia and est.produto_id = enc.produto_id
    )
    select d.dia, coalesce(ped.pedidos, 0) as pedidos, coalesce(ped.total, 0) as total,
           j.produto_id, pr.nome, pr.unidade, pr.ordem, coalesce(j.encomendado, 0) as encomendado, j.preparado
    from (select dia from ped union select dia from juntos) d
    left join ped on ped.dia = d.dia
    left join juntos j on j.dia = d.dia
    left join produtos pr on pr.id = j.produto_id
    order by d.dia, pr.ordem`;
}

export async function resumosEntre(inicio: string, fim: string): Promise<ResumoDia[]> {
  return db()<ResumoDia[]>`
    select dia, pedidos::int as pedidos, faturamento, receita_produtos, taxas, recebido, a_receber,
           custo_produtos, despesas, lucro_bruto, lucro
    from resumo_dia where dia between ${inicio}::date and ${fim}::date order by dia`;
}

export async function despesasEntre(inicio: string, fim: string = inicio): Promise<Despesa[]> {
  return db()<Despesa[]>`
    select d.id, d.dia, d.descricao, d.categoria, d.valor, d.criado_por, u.nome as criado_por_nome
    from despesas d left join usuarios u on u.id = d.criado_por
    where d.dia between ${inicio}::date and ${fim}::date
    order by d.dia, d.criado_em`;
}
