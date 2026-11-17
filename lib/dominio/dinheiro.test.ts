import { describe, expect, it } from "vitest";
import { centavos, formatarBRL, lerValor, valorParaCampo } from "./dinheiro";

describe("formatarBRL", () => {
  it("formata em reais com espaço comum", () => {
    expect(formatarBRL(0)).toBe("R$ 0,00");
    expect(formatarBRL(12.5)).toBe("R$ 12,50");
    expect(formatarBRL(1234.56)).toBe("R$ 1.234,56");
  });
  it("valor inválido vira zero", () => {
    expect(formatarBRL(Number.NaN)).toBe("R$ 0,00");
  });
});

describe("lerValor", () => {
  it("lê o padrão brasileiro", () => {
    expect(lerValor("12,50")).toBe(12.5);
    expect(lerValor("1.234,56")).toBe(1234.56);
    expect(lerValor("R$ 10")).toBe(10);
    expect(lerValor("1.234")).toBe(1234);
  });
  it("aceita ponto decimal", () => {
    expect(lerValor("10.5")).toBe(10.5);
  });
  it("vazio ou lixo é null", () => {
    expect(lerValor("")).toBeNull();
    expect(lerValor("abc")).toBeNull();
    expect(lerValor(null)).toBeNull();
  });
  it("número passa direto", () => {
    expect(lerValor(3)).toBe(3);
  });
});

describe("apoio", () => {
  it("centavos arredonda", () => expect(centavos(0.1 + 0.2)).toBe(0.3));
  it("valorParaCampo", () => {
    expect(valorParaCampo(10)).toBe("10,00");
    expect(valorParaCampo(null)).toBe("");
  });
});
