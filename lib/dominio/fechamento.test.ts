import { describe, expect, it } from "vitest";
import type { PedidoCompleto, PedidoItem, ResumoDia } from "@/lib/db/tipos";
import {
  aReceber,
  listaComE,
  produtosSemCusto,
  recebidoPorForma,
  somarResumos,
  tabelaProdutos,
  textoResumoWhatsApp,
} from "./fechamento";

let seq = 0;
const item = (produto_id: string, nome: string, quantidade: number, preco: number, custo: number, unidade: "un" | "kg" = "un"): PedidoItem => ({
  id: `i${++seq}`,
  pedido_id: "",
  produto_id,
  nome,
  preco,
  custo,
  quantidade,
  unidade,
});

const pedido = (x: Partial<PedidoCompleto>): PedidoCompleto => ({
  id: `p${++seq}`,
  dia: "2026-11-22",
  numero: seq,
  cliente_id: null,
  cliente_nome: "X",
  cliente_telefone: null,
  canal: "whatsapp",
  tipo: "retirada",
  endereco: null,
  horario: null,
  taxa_entrega: 0,
  total: 0,
  pagamento: "pix",
  pago: false,
  troco_para: null,
  observacoes: null,
  status: "finalizado",
  criado_por: null,
  criado_em: "",
  atualizado_em: "",
  criado_por_nome: null,
  itens: [],
  ...x,
});

const frango = (q: number) => item("frango", "Frango assado", q, 60, 30);
const pudim = (q: number) => item("pudim", "Pudim", q, 40, 0);
const costela = (q: number) => item("costela", "Costela desossada", q, 85, 50, "kg");

const PEDIDOS = [
  pedido({ total: 70, taxa_entrega: 10, tipo: "entrega", pago: true, pagamento: "pix", itens: [frango(1)] }),
  pedido({ total: 127.5, pago: true, pagamento: "dinheiro", itens: [costela(1.5)] }),
  pedido({ total: 40, pago: false, pagamento: "fiado", itens: [pudim(1)] }),
  pedido({ total: 60, pago: false, pagamento: "cartao", itens: [frango(1)] }),
  pedido({ total: 60, pago: true, pagamento: "fiado", itens: [frango(1)] }), // fiado já recebido
  pedido({ total: 999, pago: true, pagamento: "pix", status: "cancelado", itens: [frango(10), pudim(3)] }),
];

describe("recebido e a receber", () => {
  it("recebido por forma ignora cancelados e separa fiado recebido", () => {
    expect(recebidoPorForma(PEDIDOS)).toEqual({ pix: 70, dinheiro: 127.5, cartao: 0, fiado: 60 });
  });
  it("a receber inclui fiado em aberto, separado", () => {
    expect(aReceber(PEDIDOS)).toEqual({ total: 100, fiado: 40 });
  });
});

describe("tabelaProdutos", () => {
  it("vendido, preparado, sobrou, valor e custo; tele fora do valor dos produtos", () => {
    const t = tabelaProdutos(
      PEDIDOS,
      [{ dia: "2026-11-22", produto_id: "frango", preparado: 10, vendido: 3, restante: 7 }],
      [
        { id: "frango", nome: "Frango assado", unidade: "un", ordem: 1 },
        { id: "costela", nome: "Costela desossada", unidade: "kg", ordem: 4 },
        { id: "pudim", nome: "Pudim", unidade: "un", ordem: 9 },
      ],
    );
    expect(t.map((l) => l.produtoId)).toEqual(["frango", "costela", "pudim"]);
    expect(t[0]).toMatchObject({ vendido: 3, preparado: 10, sobrou: 7, valor: 180, custo: 90 });
    expect(t[1]).toMatchObject({ vendido: 1.5, preparado: null, sobrou: null, valor: 127.5, custo: 75 });
    expect(t[2]).toMatchObject({ vendido: 1, valor: 40, custo: 0 });
  });
  it("produto com estoque e sem venda sobra tudo", () => {
    const t = tabelaProdutos([], [{ dia: "d", produto_id: "pudim", preparado: 12, vendido: 0, restante: 12 }], [
      { id: "pudim", nome: "Pudim", unidade: "un", ordem: 9 },
    ]);
    expect(t[0]).toMatchObject({ vendido: 0, sobrou: 12, valor: 0 });
  });
});

describe("custo 0", () => {
  it("lista produtos vendidos sem custo (cancelado não conta)", () => {
    expect(produtosSemCusto(PEDIDOS)).toEqual(["Pudim"]);
    expect(produtosSemCusto([pedido({ status: "cancelado", itens: [pudim(1)] })])).toEqual([]);
  });
  it("lista com 'e'", () => {
    expect(listaComE(["Pudim"])).toBe("Pudim");
    expect(listaComE(["Pudim", "Torta de bolacha"])).toBe("Pudim e Torta de bolacha");
    expect(listaComE(["A", "B", "C"])).toBe("A, B e C");
  });
});

const resumo = (x: Partial<ResumoDia>): ResumoDia => ({
  dia: "2026-11-22",
  pedidos: 0,
  faturamento: 0,
  receita_produtos: 0,
  taxas: 0,
  recebido: 0,
  a_receber: 0,
  custo_produtos: 0,
  despesas: 0,
  lucro_bruto: 0,
  lucro: 0,
  ...x,
});

describe("mês", () => {
  it("é a soma dos domingos", () => {
    const t = somarResumos([
      resumo({ pedidos: 78, faturamento: 5240, lucro: 2330.1, despesas: 310 }),
      resumo({ dia: "2026-11-29", pedidos: 60, faturamento: 4000.2, lucro: 1800.2, despesas: 200 }),
    ]);
    expect(t).toMatchObject({ pedidos: 138, faturamento: 9240.2, lucro: 4130.3, despesas: 510 });
  });
});

describe("textoResumoWhatsApp (6.3)", () => {
  it("bate com o formato da especificação", () => {
    const texto = textoResumoWhatsApp({
      periodo: "2026-11-22",
      resumo: resumo({
        pedidos: 78,
        faturamento: 5240,
        recebido: 4910,
        a_receber: 330,
        custo_produtos: 2400,
        despesas: 310,
        lucro: 2330,
      }),
      porForma: { pix: 3200, dinheiro: 1050, cartao: 660, fiado: 0 },
      fiadoAReceber: 180,
      produtos: [
        { nome: "Frango assado", unidade: "un", vendido: 42 },
        { nome: "Costela desossada", unidade: "kg", vendido: 18.5 },
        { nome: "Pudim", unidade: "un", vendido: 0 },
      ],
    });
    expect(texto).toBe(
      [
        "Fechamento Gosto Campeiro – domingo 22/11",
        "78 pedidos · R$ 5.240,00",
        "Recebido: R$ 4.910,00 (Pix R$ 3.200 · Dinheiro R$ 1.050 · Cartão R$ 660)",
        "A receber: R$ 330,00 (fiado R$ 180,00)",
        "Custo: R$ 2.400,00 · Despesas: R$ 310,00 · Lucro: R$ 2.330,00",
        "",
        "Vendido:",
        "• 42x Frango assado",
        "• 18,5 kg Costela desossada",
      ].join("\n"),
    );
  });
  it("mês e tele", () => {
    const texto = textoResumoWhatsApp({
      periodo: "2026-11",
      resumo: resumo({ pedidos: 1, faturamento: 70, taxas: 10, recebido: 70 }),
      porForma: { pix: 70, dinheiro: 0, cartao: 0, fiado: 0 },
      fiadoAReceber: 0,
      produtos: [],
    });
    expect(texto).toContain("Fechamento Gosto Campeiro – novembro de 2026");
    expect(texto).toContain("1 pedido · R$ 70,00");
    expect(texto).toContain("Tele: R$ 10,00 (fora do lucro)");
  });
});
