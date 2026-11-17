import { describe, expect, it } from "vitest";
import { linhaItem, passoDe, podeAumentar, quantidadeValida, situacaoItem, subtotalItens } from "./itens";

describe("linhaItem", () => {
  it("por unidade", () => {
    expect(linhaItem({ nome: "Frango assado", quantidade: 2, unidade: "un" })).toBe("2x Frango assado");
  });
  it("por kg com vírgula", () => {
    expect(linhaItem({ nome: "Costela desossada", quantidade: 1.5, unidade: "kg" })).toBe("1,5 kg Costela desossada");
  });
});

describe("passo", () => {
  it("un anda de 1, kg de 0,5", () => {
    expect(passoDe("un")).toBe(1);
    expect(passoDe("kg")).toBe(0.5);
  });
});

describe("quantidadeValida", () => {
  it("un precisa ser inteiro", () => {
    expect(quantidadeValida(2, "un")).toBe(true);
    expect(quantidadeValida(1.5, "un")).toBe(false);
  });
  it("kg aceita peso digitado com 2 casas", () => {
    expect(quantidadeValida(1.3, "kg")).toBe(true);
    expect(quantidadeValida(1.25, "kg")).toBe(true);
    expect(quantidadeValida(1.255, "kg")).toBe(false);
  });
  it("zero ou negativo não vale", () => {
    expect(quantidadeValida(0, "un")).toBe(false);
    expect(quantidadeValida(-1, "kg")).toBe(false);
  });
});

describe("podeAumentar", () => {
  it("sem controle de estoque sempre pode", () => {
    expect(podeAumentar({ restante: null, noPedido: 99, passo: 1 })).toBe(true);
  });
  it("pode até chegar no restante", () => {
    expect(podeAumentar({ restante: 3, noPedido: 2, passo: 1 })).toBe(true);
    expect(podeAumentar({ restante: 3, noPedido: 3, passo: 1 })).toBe(false);
  });
  it("esgotado não pode", () => {
    expect(podeAumentar({ restante: 0, noPedido: 0, passo: 1 })).toBe(false);
  });
  it("kg com meio quilo", () => {
    expect(podeAumentar({ restante: 2, noPedido: 1.5, passo: 0.5 })).toBe(true);
    expect(podeAumentar({ restante: 2, noPedido: 1.6, passo: 0.5 })).toBe(false);
  });
  it("ao editar, os itens do próprio pedido já voltaram ao restante", () => {
    // preparado 5, vendido 5 (3 deste pedido) → restante sem este pedido = 3
    expect(podeAumentar({ restante: 3, noPedido: 3, passo: 1 })).toBe(false);
    expect(podeAumentar({ restante: 3, noPedido: 2, passo: 1 })).toBe(true);
  });
});

describe("situacaoItem", () => {
  it("sem controle", () => expect(situacaoItem({ restante: null, noPedido: 1 })).toEqual({ tipo: "sem-controle" }));
  it("esgotado", () => expect(situacaoItem({ restante: 0, noPedido: 0 })).toEqual({ tipo: "esgotado" }));
  it("restam descontando o que está no pedido", () =>
    expect(situacaoItem({ restante: 7, noPedido: 2 })).toEqual({ tipo: "restam", quantidade: 5 }));
  it("passou do estoque", () =>
    expect(situacaoItem({ restante: 2, noPedido: 3 })).toEqual({ tipo: "passou", excesso: 1 }));
});

describe("subtotalItens", () => {
  it("soma preço × quantidade em centavos", () => {
    expect(subtotalItens([{ preco: 60, quantidade: 1 }, { preco: 85, quantidade: 1.5 }, { preco: 12, quantidade: 1 }])).toBe(199.5);
  });
});
