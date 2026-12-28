import type { EstoqueRestante, PedidoCompleto, Produto, Status, Tipo, Unidade } from "@/lib/db/tipos";
import { centavos } from "./dinheiro";
import { hoje, horaAgora } from "./dia";
import { normalizarTelefone } from "./telefone";

// O quadro usa só duas etapas: Novos e Finalizados (no domingo real ninguém usou "Em preparo" nem "Pronto").
// O banco ainda aceita "preparo" e "pronto"; pedidos antigos nesses status aparecem em Novos.
export const COLUNAS: ReadonlyArray<{ status: "novo" | "finalizado"; rotulo: string }> = [
  { status: "novo", rotulo: "Novos" },
  { status: "finalizado", rotulo: "Finalizados" },
];

/** Em qual coluna do quadro o pedido aparece. */
export function colunaDo(s: Status): Status {
  return s === "preparo" || s === "pronto" ? "novo" : s;
}

const PROXIMO: Partial<Record<Status, Status>> = { novo: "finalizado", preparo: "finalizado", pronto: "finalizado" };
const ANTERIOR: Partial<Record<Status, Status>> = { finalizado: "novo" };

export function proximoStatus(s: Status): Status | null {
  return PROXIMO[s] ?? null;
}

export function statusAnterior(s: Status): Status | null {
  return ANTERIOR[s] ?? null;
}

/** Rótulo do botão de avançar: muda por status e por retirada/entrega. */
export function rotuloAvancar(p: { status: Status; tipo: Tipo }): string | null {
  if (p.status === "novo" || p.status === "preparo" || p.status === "pronto") {
    return p.tipo === "entrega" ? "Saiu p/ entrega" : "Cliente retirou";
  }
  return null;
}

/** Ainda não finalizados nem cancelados (o contador da aba). */
export function pedidosAtivos<T extends { status: Status }>(pedidos: readonly T[]): T[] {
  return pedidos.filter((p) => p.status === "novo" || p.status === "preparo" || p.status === "pronto");
}

export function naoCancelados<T extends { status: Status }>(pedidos: readonly T[]): T[] {
  return pedidos.filter((p) => p.status !== "cancelado");
}

/**
 * Atrasado: o dia do pedido é hoje, o horário combinado já passou
 * e ele ainda não foi finalizado.
 */
export function estaAtrasado(
  p: { dia: string; horario: string | null; status: Status },
  agora: Date = new Date(),
): boolean {
  if (!p.horario) return false;
  if (p.status !== "novo" && p.status !== "preparo" && p.status !== "pronto") return false;
  if (p.dia !== hoje(agora)) return false;
  return p.horario.slice(0, 5) < horaAgora(agora);
}

/** Ordem da coluna: horário combinado (sem horário no fim), depois número. Finalizados: mais recente primeiro. */
export function ordenarColuna<T extends Pick<PedidoCompleto, "horario" | "numero" | "status" | "atualizado_em">>(
  pedidos: readonly T[],
): T[] {
  return [...pedidos].sort((a, b) => {
    if (a.status === "finalizado" && b.status === "finalizado") {
      return b.atualizado_em.localeCompare(a.atualizado_em) || b.numero - a.numero;
    }
    if (a.horario && b.horario && a.horario !== b.horario) return a.horario.localeCompare(b.horario);
    if (a.horario && !b.horario) return -1;
    if (!a.horario && b.horario) return 1;
    return a.numero - b.numero;
  });
}

export type FiltroTipo = "todos" | Tipo;

/** Filtro do quadro: todos, só tele (entrega) ou só retirada. */
export function filtrarPorTipo<T extends { tipo: Tipo }>(pedidos: readonly T[], filtro: FiltroTipo): T[] {
  return filtro === "todos" ? [...pedidos] : pedidos.filter((p) => p.tipo === filtro);
}

/** Busca por nome, telefone ou número ("#12" ou "12"). */
export function filtrarPorBusca<T extends Pick<PedidoCompleto, "cliente_nome" | "cliente_telefone" | "numero">>(
  pedidos: readonly T[],
  termo: string,
): T[] {
  const t = termo.trim().toLowerCase();
  if (!t) return [...pedidos];
  const numero = t.match(/^#\s*(\d+)$/);
  if (numero) return pedidos.filter((p) => p.numero === Number(numero[1]));
  const digitos = t.replace(/\D/g, "");
  const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const tNorm = semAcento(t);
  return pedidos.filter((p) => {
    if (semAcento(p.cliente_nome).includes(tNorm)) return true;
    if (/^\d+$/.test(t) && p.numero === Number(t)) return true;
    if (digitos.length >= 3 && p.cliente_telefone && p.cliente_telefone.includes(digitos)) return true;
    return false;
  });
}

/** "64 pedidos · R$ 4.380,00 · 2 atrasados" (os números; o texto é montado na tela). */
export function resumoDoDia(pedidos: readonly PedidoCompleto[], agora: Date = new Date()) {
  const validos = naoCancelados(pedidos);
  return {
    pedidos: validos.length,
    total: centavos(validos.reduce((s, p) => s + p.total, 0)),
    atrasados: validos.filter((p) => estaAtrasado(p, agora)).length,
  };
}

/** Quanto de cada produto já foi vendido no dia (pedidos não cancelados). */
export function vendidoPorProduto(
  pedidos: readonly PedidoCompleto[],
  ignorarPedidoId?: string | null,
): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of pedidos) {
    if (p.status === "cancelado" || p.id === ignorarPedidoId) continue;
    for (const i of p.itens) {
      if (!i.produto_id) continue;
      m.set(i.produto_id, centavos((m.get(i.produto_id) ?? 0) + i.quantidade));
    }
  }
  return m;
}

/**
 * Restante de um produto no dia para a gaveta de pedido.
 * null = sem controle (sem linha de estoque no dia).
 * Ao editar, os itens do próprio pedido não contam como vendidos.
 */
export function restanteDoProduto(params: {
  produtoId: string;
  estoque: readonly EstoqueRestante[];
  pedidos: readonly PedidoCompleto[];
  ignorarPedidoId?: string | null;
}): number | null {
  const e = params.estoque.find((x) => x.produto_id === params.produtoId);
  if (!e) return null;
  if (!params.ignorarPedidoId) return centavos(e.restante);
  const vendido = vendidoPorProduto(params.pedidos, params.ignorarPedidoId).get(params.produtoId) ?? 0;
  return centavos(e.preparado - vendido);
}

export type LinhaFaltaEntregar = {
  produtoId: string;
  nome: string;
  unidade: Unidade;
  vendido: number;
  entregue: number;
  falta: number;
};

/**
 * "Falta entregar" (substitui o filtro VENDA RISOTO − ENTREGA RISOTO da planilha):
 * vendido = itens de pedidos não cancelados; entregue = pedidos finalizados; falta = o resto.
 */
export function faltaEntregar(
  pedidos: readonly PedidoCompleto[],
  produtos: readonly Pick<Produto, "id" | "nome" | "unidade" | "ordem">[],
): LinhaFaltaEntregar[] {
  const linhas = new Map<string, LinhaFaltaEntregar>();
  for (const p of pedidos) {
    if (p.status === "cancelado") continue;
    for (const i of p.itens) {
      const chave = i.produto_id ?? `nome:${i.nome}`;
      const l = linhas.get(chave) ?? {
        produtoId: chave,
        nome: i.nome,
        unidade: i.unidade,
        vendido: 0,
        entregue: 0,
        falta: 0,
      };
      l.vendido = centavos(l.vendido + i.quantidade);
      if (p.status === "finalizado") l.entregue = centavos(l.entregue + i.quantidade);
      else l.falta = centavos(l.falta + i.quantidade);
      linhas.set(chave, l);
    }
  }
  const ordem = new Map(produtos.map((p) => [p.id, p]));
  return [...linhas.values()]
    .map((l) => {
      const prod = ordem.get(l.produtoId);
      return prod ? { ...l, nome: prod.nome, unidade: prod.unidade } : l;
    })
    .sort((a, b) => (ordem.get(a.produtoId)?.ordem ?? 999) - (ordem.get(b.produtoId)?.ordem ?? 999) || a.nome.localeCompare(b.nome));
}

/**
 * Possível pedido duplicado: mesmo telefone ou mesmo nome, com pedido não cancelado no dia.
 * É aviso, não bloqueio.
 */
export function possiveisDuplicados(
  pedidos: readonly PedidoCompleto[],
  cliente: { nome: string; telefone: string },
  ignorarPedidoId?: string | null,
): PedidoCompleto[] {
  const tel = normalizarTelefone(cliente.telefone);
  const nome = cliente.nome.trim().toLowerCase();
  if (tel.length < 10 && nome.length < 3) return [];
  return pedidos.filter((p) => {
    if (p.status === "cancelado" || p.id === ignorarPedidoId) return false;
    if (tel.length >= 10 && p.cliente_telefone === tel) return true;
    return nome.length >= 3 && p.cliente_nome.trim().toLowerCase() === nome;
  });
}
