import { describe, expect, it } from "vitest";
import { agruparEncomendas, type LinhaEncomenda } from "./encomendas";

const l = (x: Partial<LinhaEncomenda>): LinhaEncomenda => ({
  dia: "2026-11-29",
  pedidos: 0,
  total: 0,
  produto_id: null,
  nome: null,
  unidade: null,
  ordem: null,
  encomendado: 0,
  preparado: null,
  ...x,
});

describe("agruparEncomendas", () => {
  it("agrupa por dia, ordena produtos pelo cardápio e calcula o disponível", () => {
    const r = agruparEncomendas(
      [
        l({ pedidos: 3, total: 250, produto_id: "risoto", nome: "Risoto", unidade: "un", ordem: 3, encomendado: 5, preparado: 120 }),
        l({ pedidos: 3, total: 250, produto_id: "frango", nome: "Frango", unidade: "un", ordem: 1, encomendado: 2, preparado: 40 }),
        l({ pedidos: 3, total: 250, produto_id: "costela", nome: "Costela", unidade: "kg", ordem: 4, encomendado: 1.5, preparado: null }),
      ],
      ["2026-11-22", "2026-11-29"],
    );
    expect(r.map((d) => d.dia)).toEqual(["2026-11-22", "2026-11-29"]);
    const d = r[1];
    expect(d).toMatchObject({ pedidos: 3, total: 250, semBase: ["Costela"] });
    expect(d.produtos.map((p) => p.produtoId)).toEqual(["frango", "risoto", "costela"]);
    expect(d.produtos[1]).toMatchObject({ encomendado: 5, base: 120, disponivel: 115 });
    expect(d.produtos[2]).toMatchObject({ encomendado: 1.5, base: null, disponivel: null });
  });

  it("domingo sem nada aparece vazio", () => {
    const r = agruparEncomendas([], ["2026-11-22"]);
    expect(r).toEqual([{ dia: "2026-11-22", pedidos: 0, total: 0, produtos: [], semBase: [] }]);
  });

  it("data fora de domingo com pedido entra na lista, na ordem", () => {
    const r = agruparEncomendas(
      [l({ dia: "2026-11-25", pedidos: 1, total: 60, produto_id: "frango", nome: "Frango", unidade: "un", ordem: 1, encomendado: 1 })],
      ["2026-11-22", "2026-11-29"],
    );
    expect(r.map((d) => d.dia)).toEqual(["2026-11-22", "2026-11-25", "2026-11-29"]);
    expect(r[1].semBase).toEqual(["Frango"]);
  });

  it("produto só com base (sem encomenda) aparece com tudo disponível", () => {
    const r = agruparEncomendas(
      [l({ produto_id: "pudim", nome: "Pudim", unidade: "un", ordem: 9, encomendado: 0, preparado: 12 })],
      [],
    );
    expect(r[0].produtos[0]).toMatchObject({ encomendado: 0, base: 12, disponivel: 12 });
    expect(r[0].semBase).toEqual([]);
  });
});
