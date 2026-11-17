import type { EstoqueRestante, Pagamento, PedidoCompleto, Produto, ResumoDia, Unidade } from "@/lib/db/tipos";
import { centavos, formatarBRL } from "./dinheiro";
import { formatarDia, formatarMes } from "./dia";
import { linhaItem } from "./itens";

/**
 * Contas do fechamento que não vêm prontas da view resumo_dia.
 * Regra geral: pedidos cancelados não entram em nada.
 */

export type PorForma = Record<Pagamento, number>;

const zerado = (): PorForma => ({ pix: 0, dinheiro: 0, cartao: 0, fiado: 0 });

/** Dinheiro recebido (pedidos pagos) por forma de pagamento. "fiado" = fiado que já foi pago. */
export function recebidoPorForma(pedidos: readonly PedidoCompleto[]): PorForma {
  const r = zerado();
  for (const p of pedidos) if (p.status !== "cancelado" && p.pago) r[p.pagamento] = centavos(r[p.pagamento] + p.total);
  return r;
}

/** A receber (pedidos não pagos), com o fiado separado. */
export function aReceber(pedidos: readonly PedidoCompleto[]): { total: number; fiado: number } {
  let total = 0;
  let fiado = 0;
  for (const p of pedidos) {
    if (p.status === "cancelado" || p.pago) continue;
    total += p.total;
    if (p.pagamento === "fiado") fiado += p.total;
  }
  return { total: centavos(total), fiado: centavos(fiado) };
}

export type LinhaProdutoFechamento = {
  produtoId: string;
  nome: string;
  unidade: Unidade;
  vendido: number;
  preparado: number | null;
  sobrou: number | null;
  valor: number;
  custo: number;
};

/** Tabela por produto: vendido, preparado, sobrou, valor e custo (pelo preço/custo gravados no item). */
export function tabelaProdutos(
  pedidos: readonly PedidoCompleto[],
  estoque: readonly EstoqueRestante[],
  produtos: readonly Pick<Produto, "id" | "nome" | "unidade" | "ordem">[],
): LinhaProdutoFechamento[] {
  const linhas = new Map<string, LinhaProdutoFechamento>();
  const pegar = (id: string, nome: string, unidade: Unidade) => {
    let l = linhas.get(id);
    if (!l) {
      l = { produtoId: id, nome, unidade, vendido: 0, preparado: null, sobrou: null, valor: 0, custo: 0 };
      linhas.set(id, l);
    }
    return l;
  };
  for (const p of pedidos) {
    if (p.status === "cancelado") continue;
    for (const i of p.itens) {
      const l = pegar(i.produto_id ?? `nome:${i.nome}`, i.nome, i.unidade);
      l.vendido = centavos(l.vendido + i.quantidade);
      l.valor = centavos(l.valor + i.preco * i.quantidade);
      l.custo = centavos(l.custo + i.custo * i.quantidade);
    }
  }
  const porId = new Map(produtos.map((p) => [p.id, p]));
  for (const e of estoque) {
    const prod = porId.get(e.produto_id);
    const l = pegar(e.produto_id, prod?.nome ?? "Produto", prod?.unidade ?? "un");
    l.preparado = e.preparado;
    l.sobrou = centavos(e.preparado - l.vendido);
  }
  return [...linhas.values()]
    .map((l) => {
      const prod = porId.get(l.produtoId);
      return prod ? { ...l, nome: prod.nome, unidade: prod.unidade } : l;
    })
    .sort((a, b) => (porId.get(a.produtoId)?.ordem ?? 999) - (porId.get(b.produtoId)?.ordem ?? 999) || a.nome.localeCompare(b.nome));
}

/** Produtos vendidos com custo 0 no item (o lucro sai maior do que é). */
export function produtosSemCusto(pedidos: readonly PedidoCompleto[]): string[] {
  const nomes = new Set<string>();
  for (const p of pedidos) {
    if (p.status === "cancelado") continue;
    for (const i of p.itens) if (i.custo === 0) nomes.add(i.nome);
  }
  return [...nomes];
}

/** "Pudim", "Pudim e Torta", "A, B e C" */
export function listaComE(nomes: readonly string[]): string {
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

const CAMPOS_SOMA = [
  "pedidos",
  "faturamento",
  "receita_produtos",
  "taxas",
  "recebido",
  "a_receber",
  "custo_produtos",
  "despesas",
  "lucro_bruto",
  "lucro",
] as const;

/** Soma os dias do mês (o fechamento do mês tem que bater com a soma dos domingos). */
export function somarResumos(resumos: readonly ResumoDia[]): Omit<ResumoDia, "dia"> {
  const t = Object.fromEntries(CAMPOS_SOMA.map((c) => [c, 0])) as Omit<ResumoDia, "dia">;
  for (const r of resumos) for (const c of CAMPOS_SOMA) t[c] = centavos(t[c] + r[c]);
  return t;
}

export function resumoVazio(dia: string): ResumoDia {
  return { dia, ...somarResumos([]) };
}

/** "R$ 3.200" (sem centavos quando é redondo) para o resumo curto. */
function brlCurto(v: number): string {
  const s = formatarBRL(v);
  return s.endsWith(",00") ? s.slice(0, -3) : s;
}

/** Texto 6.3: resumo do fechamento para mandar no WhatsApp. `periodo` = dia "YYYY-MM-DD" ou mês "YYYY-MM". */
export function textoResumoWhatsApp(params: {
  periodo: string;
  resumo: Omit<ResumoDia, "dia">;
  porForma: PorForma;
  fiadoAReceber: number;
  produtos: readonly Pick<LinhaProdutoFechamento, "nome" | "unidade" | "vendido">[];
}): string {
  const { periodo, resumo: r, porForma, fiadoAReceber, produtos } = params;
  const titulo = periodo.length === 7 ? formatarMes(periodo) : formatarDia(periodo);
  const formas = [
    porForma.pix ? `Pix ${brlCurto(porForma.pix)}` : null,
    porForma.dinheiro ? `Dinheiro ${brlCurto(porForma.dinheiro)}` : null,
    porForma.cartao ? `Cartão ${brlCurto(porForma.cartao)}` : null,
    porForma.fiado ? `Fiado recebido ${brlCurto(porForma.fiado)}` : null,
  ].filter(Boolean);

  const linhas = [
    `Fechamento Gosto Campeiro – ${titulo}`,
    `${r.pedidos} ${r.pedidos === 1 ? "pedido" : "pedidos"} · ${formatarBRL(r.faturamento)}`,
    `Recebido: ${formatarBRL(r.recebido)}${formas.length ? ` (${formas.join(" · ")})` : ""}`,
    `A receber: ${formatarBRL(r.a_receber)}${fiadoAReceber ? ` (fiado ${formatarBRL(fiadoAReceber)})` : ""}`,
    `Custo: ${formatarBRL(r.custo_produtos)} · Despesas: ${formatarBRL(r.despesas)} · Lucro: ${formatarBRL(r.lucro)}`,
  ];
  if (r.taxas > 0) linhas.push(`Tele: ${formatarBRL(r.taxas)} (fora do lucro)`);
  const vendidos = produtos.filter((p) => p.vendido > 0);
  if (vendidos.length) {
    linhas.push("", "Vendido:");
    for (const p of vendidos) linhas.push(`• ${linhaItem({ nome: p.nome, quantidade: p.vendido, unidade: p.unidade })}`);
  }
  return linhas.join("\n");
}

