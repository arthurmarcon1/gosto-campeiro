import type { Unidade } from "@/lib/db/tipos";
import { centavos } from "./dinheiro";

/** Uma linha da consulta: um produto num dia (encomendado e/ou com estoque definido). */
export type LinhaEncomenda = {
  dia: string;
  pedidos: number;
  total: number;
  produto_id: string | null;
  nome: string | null;
  unidade: Unidade | null;
  ordem: number | null;
  encomendado: number;
  preparado: number | null;
};

export type ProdutoEncomenda = {
  produtoId: string;
  nome: string;
  unidade: Unidade;
  encomendado: number;
  /** Base de produção (estoque do dia); null = não definida. */
  base: number | null;
  /** base − encomendado; null quando não há base. */
  disponivel: number | null;
};

export type DiaEncomenda = {
  dia: string;
  pedidos: number;
  total: number;
  produtos: ProdutoEncomenda[];
  /** Produtos encomendados sem base de produção definida naquele dia. */
  semBase: string[];
};

/**
 * Agrupa as linhas por dia (em ordem) e inclui os próximos domingos mesmo sem pedido.
 * Produtos sem encomenda e sem base não aparecem.
 */
export function agruparEncomendas(linhas: readonly LinhaEncomenda[], domingos: readonly string[]): DiaEncomenda[] {
  const dias = new Map<string, DiaEncomenda & { ordem: Map<string, number> }>();
  const pegar = (dia: string) => {
    let d = dias.get(dia);
    if (!d) {
      d = { dia, pedidos: 0, total: 0, produtos: [], semBase: [], ordem: new Map() };
      dias.set(dia, d);
    }
    return d;
  };

  for (const dia of domingos) pegar(dia);

  for (const l of linhas) {
    const d = pegar(l.dia);
    d.pedidos = l.pedidos;
    d.total = centavos(l.total);
    if (!l.produto_id || !l.nome || !l.unidade) continue;
    if (l.encomendado <= 0 && l.preparado === null) continue;
    const base = l.preparado;
    d.produtos.push({
      produtoId: l.produto_id,
      nome: l.nome,
      unidade: l.unidade,
      encomendado: centavos(l.encomendado),
      base,
      disponivel: base === null ? null : centavos(base - l.encomendado),
    });
    d.ordem.set(l.produto_id, l.ordem ?? 999);
    if (base === null && l.encomendado > 0) d.semBase.push(l.nome);
  }

  return [...dias.values()]
    .sort((a, b) => a.dia.localeCompare(b.dia))
    .map(({ ordem, ...d }) => ({
      ...d,
      produtos: d.produtos.sort((a, b) => (ordem.get(a.produtoId) ?? 999) - (ordem.get(b.produtoId) ?? 999)),
    }));
}
