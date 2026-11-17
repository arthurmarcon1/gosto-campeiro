"use server";

import { z } from "zod";
import { exigirAcesso } from "@/lib/acesso/sessao";
import { executar, zDia, zUuid } from "@/lib/acoes-apoio";
import { db } from "@/lib/db";
import { pedidoPorId } from "@/lib/db/consultas";
import type { PedidoCompleto, Status } from "@/lib/db/tipos";
import { diaValido } from "@/lib/dominio/dia";
import { telefoneOuNulo } from "@/lib/dominio/telefone";
import { falha, ok, type Resultado } from "@/lib/resultado";

const zPedido = z.object({
  id: zUuid.nullable(),
  dia: zDia.refine(diaValido, "Data inválida."),
  cliente_nome: z.string().trim().min(1, "Coloque o nome do cliente.").max(80, "Nome muito comprido."),
  cliente_telefone: z.string().trim().max(30),
  canal: z.enum(["whatsapp", "ligacao", "instagram", "balcao"]),
  tipo: z.enum(["retirada", "entrega"]),
  endereco: z.string().trim().max(200),
  horario: z
    .string()
    .trim()
    .regex(/^(|([01]\d|2[0-3]):[0-5]\d)$/, "Horário inválido."),
  taxa_entrega: z.number().min(0, "Tele inválida.").max(1000, "Tele muito alta."),
  pagamento: z.enum(["pix", "dinheiro", "cartao", "fiado"]),
  pago: z.boolean(),
  troco_para: z.number().min(0).max(100000).nullable(),
  observacoes: z.string().trim().max(500, "Observação muito comprida."),
  itens: z
    .array(
      z.object({
        produto_id: zUuid,
        quantidade: z.number().positive().max(10000),
      }),
    )
    .min(1, "Adicione pelo menos um item.")
    .max(50),
});

export type EntradaPedido = z.input<typeof zPedido>;

/**
 * Cria ou edita um pedido. Sempre pelas funções do banco (criar_pedido / editar_pedido):
 * elas conferem o estoque travando a linha, numeram o pedido e calculam preço e total.
 * O navegador só manda produto_id e quantidade.
 */
export async function salvarPedido(
  entrada: EntradaPedido,
): Promise<Resultado<{ pedido: PedidoCompleto; remarcado: boolean }>> {
  return executar(async () => {
    const { usuarioId } = await exigirAcesso();
    const p = zPedido.parse(entrada);

    const telefoneDigitado = p.cliente_telefone.replace(/\D/g, "");
    const telefone = telefoneOuNulo(p.cliente_telefone);
    if (telefoneDigitado && !telefone) return falha("Telefone incompleto: coloque DDD + número.");
    if (p.tipo === "entrega" && !p.endereco) return falha("Pedido de entrega precisa de endereço.");

    // Fiado nasce "a receber"; "Recebi" marca como pago depois.
    const pago = p.pagamento === "fiado" && !p.id ? false : p.pago;

    const json = {
      dia: p.dia,
      usuario_id: usuarioId,
      cliente_nome: p.cliente_nome,
      cliente_telefone: telefone ?? "",
      canal: p.canal,
      tipo: p.tipo,
      endereco: p.tipo === "entrega" ? p.endereco : "",
      horario: p.horario,
      taxa_entrega: p.tipo === "entrega" ? p.taxa_entrega : 0,
      pagamento: p.pagamento,
      pago,
      troco_para: p.pagamento === "dinheiro" && !pago && p.troco_para ? p.troco_para : null,
      observacoes: p.observacoes,
      itens: p.itens,
    };

    const sql = db();
    let id: string;
    let remarcado = false;
    if (p.id) {
      const [antes] = await sql<{ dia: string }[]>`select dia from pedidos where id = ${p.id}`;
      if (!antes) return falha("Esse pedido não existe mais. Atualize a tela.");
      const [r] = await sql<{ id: string }[]>`select id from editar_pedido(${p.id}::uuid, ${sql.json(json)}::jsonb)`;
      id = r.id;
      remarcado = antes.dia !== p.dia;
    } else {
      const [r] = await sql<{ id: string }[]>`select id from criar_pedido(${sql.json(json)}::jsonb)`;
      id = r.id;
    }
    const pedido = await pedidoPorId(id);
    if (!pedido) return falha("Esse pedido não existe mais. Atualize a tela.");
    return ok({ pedido, remarcado });
  }, entrada.dia);
}

const zStatusAtivo = z.enum(["novo", "preparo", "pronto", "finalizado"]);

/**
 * Avançar/voltar etapa. Só muda se o pedido ainda estiver no status que a tela mostrava
 * (se outro aparelho mexeu antes, avisa em vez de sobrescrever).
 */
export async function mudarStatus(pedidoId: string, de: Status, para: Status): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const id = zUuid.parse(pedidoId);
    const origem = zStatusAtivo.parse(de);
    const destino = zStatusAtivo.parse(para);
    const r = await db()`update pedidos set status = ${destino} where id = ${id} and status = ${origem}`;
    if (r.count === 0) return falha("Esse pedido mudou em outro aparelho. A tela foi atualizada.");
    return ok(null);
  });
}

/** "Recebi": marca como pago (inclusive fiado). */
export async function marcarRecebido(pedidoId: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const r = await db()`update pedidos set pago = true, troco_para = null where id = ${zUuid.parse(pedidoId)}`;
    if (r.count === 0) return falha("Esse pedido não existe mais. Atualize a tela.");
    return ok(null);
  });
}

/** Cancelar devolve os itens ao estoque (o vendido é sempre calculado sem os cancelados). */
export async function cancelarPedido(pedidoId: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const r = await db()`
      update pedidos set status = 'cancelado' where id = ${zUuid.parse(pedidoId)} and status <> 'cancelado'`;
    if (r.count === 0) return falha("Esse pedido já estava cancelado.");
    return ok(null);
  });
}

/** Reativar confere o estoque de novo (reativar_pedido no banco). */
export async function reativarPedido(pedidoId: string, dia: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const [p] = await db()<{ status: string }[]>`select status from pedidos where id = ${zUuid.parse(pedidoId)}`;
    if (!p) return falha("Esse pedido não existe mais. Atualize a tela.");
    if (p.status !== "cancelado") return falha("Esse pedido não está cancelado.");
    await db()`select id from reativar_pedido(${pedidoId}::uuid)`;
    return ok(null);
  }, dia);
}

/** Apagar de vez: só pedidos já cancelados. */
export async function apagarPedido(pedidoId: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const r = await db()`delete from pedidos where id = ${zUuid.parse(pedidoId)} and status = 'cancelado'`;
    if (r.count === 0) return falha("Só dá para apagar de vez um pedido cancelado.");
    return ok(null);
  });
}
