import { describe, expect, it } from "vitest";
import { ehErroDeNegocio, traduzirErro } from "./erros";

describe("traduzirErro", () => {
  it("estoque com produto e dia", () => {
    expect(traduzirErro("ESTOQUE_INSUFICIENTE:Frango assado", "2026-11-22")).toBe(
      "Sem estoque suficiente de Frango assado no domingo 22/11. Diminua a quantidade ou aumente o estoque na aba Estoque.",
    );
  });
  it("estoque sem dia", () => {
    expect(traduzirErro("ESTOQUE_INSUFICIENTE:Pudim")).toContain("Sem estoque suficiente de Pudim.");
  });
  it("demais códigos", () => {
    expect(traduzirErro("ENDERECO_OBRIGATORIO")).toBe("Pedido de entrega precisa de endereço.");
    expect(traduzirErro("SEM_ITENS")).toBe("Adicione pelo menos um item.");
    expect(traduzirErro("NOME_OBRIGATORIO")).toBe("Coloque o nome do cliente.");
    expect(traduzirErro("PEDIDO_NAO_ENCONTRADO")).toContain("não existe mais");
    expect(traduzirErro("ESTOQUE_ABAIXO_DO_VENDIDO:12.00")).toBe(
      "Já foram vendidos 12 nesse dia. O preparado não pode ser menor que isso.",
    );
  });
  it("erro desconhecido não mostra detalhe técnico", () => {
    expect(traduzirErro('relation "x" does not exist')).toBe("Não foi possível salvar. Confira a conexão e tente de novo.");
  });
  it("reconhece erro de negócio", () => {
    expect(ehErroDeNegocio("ESTOQUE_INSUFICIENTE:Pudim")).toBe(true);
    expect(ehErroDeNegocio("timeout")).toBe(false);
  });
});
