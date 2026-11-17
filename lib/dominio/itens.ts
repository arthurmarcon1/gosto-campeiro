import { centavos } from "./dinheiro";

export type Unidade = "un" | "kg";

/** 1 → "1", 1.5 → "1,5", 0.25 → "0,25". */
export function formatarQuantidade(qtd: number): string {
  return qtd.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** "2x Frango assado" ou "1,5 kg Costela desossada" (texto 6.1 da especificação). */
export function linhaItem(item: { nome: string; quantidade: number; unidade: Unidade }): string {
  return item.unidade === "kg"
    ? `${formatarQuantidade(item.quantidade)} kg ${item.nome}`
    : `${formatarQuantidade(item.quantidade)}x ${item.nome}`;
}

/** Passo do − / +: unidade anda de 1 em 1; kg de 0,5 em 0,5. */
export function passoDe(unidade: Unidade): number {
  return unidade === "kg" ? 0.5 : 1;
}

/** "R$ 85,00/kg" ou "R$ 60,00". */
export function sufixoUnidade(unidade: Unidade): string {
  return unidade === "kg" ? "/kg" : "";
}

/** Subtotal dos itens (só para exibir; o valor oficial é calculado no banco). */
export function subtotalItens(itens: ReadonlyArray<{ preco: number; quantidade: number }>): number {
  return centavos(itens.reduce((s, i) => s + i.preco * i.quantidade, 0));
}

/** Quantidade válida para um produto: > 0, máximo 2 casas; un precisa ser inteiro. */
export function quantidadeValida(qtd: number, unidade: Unidade): boolean {
  if (!Number.isFinite(qtd) || qtd <= 0) return false;
  if (unidade === "un") return Number.isInteger(qtd);
  return Math.abs(qtd * 100 - Math.round(qtd * 100)) < 1e-9;
}

/**
 * Pode aumentar a quantidade de um item no pedido?
 * - sem controle de estoque (restante null): sempre pode
 * - com controle: só se a quantidade nova não passar do disponível.
 * `restante` já deve descontar os itens do próprio pedido (ao editar, eles voltam como disponíveis).
 */
export function podeAumentar(params: {
  restante: number | null;
  noPedido: number;
  passo: number;
}): boolean {
  const { restante, noPedido, passo } = params;
  if (restante === null) return true;
  return centavos(noPedido + passo) <= centavos(restante) + 1e-9;
}

/** Situação do estoque de um item na gaveta de pedido. */
export function situacaoItem(params: { restante: number | null; noPedido: number }):
  | { tipo: "sem-controle" }
  | { tipo: "esgotado" }
  | { tipo: "passou"; excesso: number }
  | { tipo: "restam"; quantidade: number } {
  const { restante, noPedido } = params;
  if (restante === null) return { tipo: "sem-controle" };
  const sobra = centavos(restante - noPedido);
  if (sobra < 0) return { tipo: "passou", excesso: -sobra };
  if (restante <= 0) return { tipo: "esgotado" };
  return { tipo: "restam", quantidade: sobra };
}
