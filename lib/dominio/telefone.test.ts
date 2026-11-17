import { describe, expect, it } from "vitest";
import { formatarTelefone, normalizarTelefone, pareceTelefone, telefoneOuNulo, telefoneValido } from "./telefone";

describe("normalizarTelefone", () => {
  it("deixa só dígitos", () => {
    expect(normalizarTelefone("(55) 99999-0001")).toBe("55999990001");
  });
  it("remove o 55 do país com 12 ou 13 dígitos", () => {
    expect(normalizarTelefone("+55 55 99999-0001")).toBe("55999990001");
    expect(normalizarTelefone("555532510001")).toBe("5532510001");
  });
  it("não remove o DDD 55 de Santiago num número de 11 dígitos", () => {
    expect(normalizarTelefone("55999990001")).toBe("55999990001");
  });
  it("remove o zero de interurbano", () => {
    expect(normalizarTelefone("055 99999-0001")).toBe("55999990001");
  });
  it("aceita vazio e nulo", () => {
    expect(normalizarTelefone("")).toBe("");
    expect(normalizarTelefone(null)).toBe("");
  });
});

describe("formatarTelefone", () => {
  it("celular", () => expect(formatarTelefone("55999990001")).toBe("(55) 99999-0001"));
  it("fixo", () => expect(formatarTelefone("5532510001")).toBe("(55) 3251-0001"));
  it("incompleto fica como está", () => expect(formatarTelefone("5599")).toBe("5599"));
});

describe("validação", () => {
  it("10 ou 11 dígitos", () => {
    expect(telefoneValido("(55) 99999-0001")).toBe(true);
    expect(telefoneValido("(55) 3251-0001")).toBe(true);
    expect(telefoneValido("99999-0001")).toBe(false);
  });
  it("telefoneOuNulo", () => {
    expect(telefoneOuNulo("+55 (55) 99999-0001")).toBe("55999990001");
    expect(telefoneOuNulo("123")).toBeNull();
  });
  it("pareceTelefone separa nome de número", () => {
    expect(pareceTelefone("55 9999")).toBe(true);
    expect(pareceTelefone("(55) 9")).toBe(true);
    expect(pareceTelefone("Maria")).toBe(false);
    expect(pareceTelefone("Maria 2")).toBe(false);
    expect(pareceTelefone("")).toBe(false);
  });
});
