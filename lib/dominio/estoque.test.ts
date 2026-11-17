import { describe, expect, it } from "vitest";
import { estadoEstoque, fracaoRestante } from "./estoque";

describe("estadoEstoque", () => {
  it("esgotado em 0", () => expect(estadoEstoque(0, 40)).toBe("esgotado"));
  it("acabando com até 15%", () => {
    expect(estadoEstoque(6, 40)).toBe("acabando");
    expect(estadoEstoque(7, 40)).toBe("normal");
  });
  it("mínimo de 2 para estoques pequenos", () => {
    expect(estadoEstoque(2, 5)).toBe("acabando");
    expect(estadoEstoque(3, 5)).toBe("normal");
  });
  it("fração para a barra", () => {
    expect(fracaoRestante(10, 40)).toBe(0.25);
    expect(fracaoRestante(5, 0)).toBe(0);
  });
});
