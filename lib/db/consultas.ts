import "server-only";
import { hoje } from "@/lib/dominio/dia";
import { db } from "./index";
import type {
  ClienteComUltimo,
  DadosDia,
  DataComPedidos,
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
      select sum(p.total) as total, count(*) as pedidos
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
