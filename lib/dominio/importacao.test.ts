import { describe, expect, it } from "vitest";
import { adivinharColunas, lerCsv, prepararClientes } from "./importacao";

describe("lerCsv", () => {
  it("ponto e vírgula do Excel brasileiro, com BOM", () => {
    expect(lerCsv("﻿Nome;Telefone\r\nMaria;(55) 99999-0001\r\n")).toEqual([
      ["Nome", "Telefone"],
      ["Maria", "(55) 99999-0001"],
    ]);
  });
  it("vírgula, aspas e quebra de linha dentro de aspas", () => {
    expect(lerCsv('nome,endereco\n"Silva, João","Rua A, 10\nfundos"\n')).toEqual([
      ["nome", "endereco"],
      ["Silva, João", "Rua A, 10\nfundos"],
    ]);
  });
  it("aspas duplicadas e linhas vazias", () => {
    expect(lerCsv('a;b\n"diz ""oi""";x\n\n;\n')).toEqual([
      ["a", "b"],
      ['diz "oi"', "x"],
    ]);
  });
});

describe("adivinharColunas", () => {
  it("acha pelo cabeçalho, com acento", () => {
    expect(adivinharColunas(["Endereço", "Cliente", "Celular"])).toEqual({ nome: 1, telefone: 2, endereco: 0 });
  });
  it("sem cabeçalho conhecido usa as duas primeiras", () => {
    expect(adivinharColunas(["a", "b"])).toEqual({ nome: 0, telefone: 1, endereco: null });
  });
});

describe("prepararClientes", () => {
  const m = { nome: 0, telefone: 1, endereco: 2 };
  it("normaliza telefone, ignora sem nome ou telefone inválido e repetidos", () => {
    const r = prepararClientes(
      [
        ["Maria", "+55 (55) 99999-0001", "Rua A, 1"],
        ["  João  da Silva ", "55 3251-0001", ""],
        ["", "55999990002", ""],
        ["Pedro", "123", ""],
        ["Maria Souza", "55999990001", "Rua B"],
      ],
      m,
    );
    expect(r.ignorados).toBe(3);
    expect(r.clientes).toEqual([
      { nome: "Maria Souza", telefone: "55999990001", endereco: "Rua B" },
      { nome: "João da Silva", telefone: "5532510001", endereco: null },
    ]);
  });
});
