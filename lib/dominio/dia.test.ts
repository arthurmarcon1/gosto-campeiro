import { describe, expect, it } from "vitest";
import {
  diaDeVendaPadrao,
  diaValido,
  domingoAnterior,
  formatarDia,
  formatarDiaComVirgula,
  formatarMes,
  hoje,
  horaAgora,
  limitesDoMes,
  proximoDomingo,
  proximosDomingos,
  somarDias,
} from "./dia";

// 22/11/2026 é domingo.
describe("hoje em America/Sao_Paulo", () => {
  it("usa a data local, não UTC", () => {
    // 02:30 UTC de segunda = 23:30 de domingo em São Paulo
    expect(hoje(new Date("2026-11-23T02:30:00Z"))).toBe("2026-11-22");
    expect(horaAgora(new Date("2026-11-23T02:30:00Z"))).toBe("23:30");
  });
});

describe("domingos", () => {
  it("próximo domingo a partir de uma terça", () => {
    expect(proximoDomingo("2026-11-17")).toBe("2026-11-22");
  });
  it("próximo domingo a partir de um domingo é o da semana seguinte", () => {
    expect(proximoDomingo("2026-11-22")).toBe("2026-11-29");
  });
  it("domingo anterior", () => {
    expect(domingoAnterior("2026-11-22")).toBe("2026-11-15");
    expect(domingoAnterior("2026-11-25")).toBe("2026-11-22");
  });
  it("dia de venda padrão: hoje se domingo, senão o próximo", () => {
    expect(diaDeVendaPadrao(new Date("2026-11-22T15:00:00Z"))).toBe("2026-11-22");
    expect(diaDeVendaPadrao(new Date("2026-11-17T15:00:00Z"))).toBe("2026-11-22");
    // sábado 23:30 em SP ainda é sábado → domingo seguinte é o dia 22
    expect(diaDeVendaPadrao(new Date("2026-11-22T02:30:00Z"))).toBe("2026-11-22");
  });
  it("lista dos próximos domingos", () => {
    expect(proximosDomingos(3, new Date("2026-11-17T15:00:00Z"))).toEqual(["2026-11-22", "2026-11-29", "2026-12-06"]);
  });
});

describe("contas de data", () => {
  it("vira o mês e o ano", () => {
    expect(somarDias("2026-11-29", 7)).toBe("2026-12-06");
    expect(somarDias("2026-12-27", 7)).toBe("2027-01-03");
  });
  it("valida", () => {
    expect(diaValido("2026-11-22")).toBe(true);
    expect(diaValido("2026-02-30")).toBe(false);
    expect(diaValido("22/11/2026")).toBe(false);
  });
  it("limites do mês", () => {
    expect(limitesDoMes("2026-02")).toEqual({ inicio: "2026-02-01", fim: "2026-02-28" });
    expect(limitesDoMes("2026-11")).toEqual({ inicio: "2026-11-01", fim: "2026-11-30" });
  });
});

describe("formatação", () => {
  it("domingo 22/11", () => expect(formatarDia("2026-11-22")).toBe("domingo 22/11"));
  it("domingo, 22/11", () => expect(formatarDiaComVirgula("2026-11-22")).toBe("domingo, 22/11"));
  it("mês por extenso", () => expect(formatarMes("2026-11")).toBe("novembro de 2026"));
});
