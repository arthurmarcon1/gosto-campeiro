import { describe, expect, it } from "vitest";
import type { PedidoCompleto, PedidoItem } from "@/lib/db/tipos";
import {
  COLUNAS,
  colunaDo,
  estaAtrasado,
  faltaEntregar,
  filtrarPorBusca,
  filtrarPorTipo,
  ordenarColuna,
  pedidosAtivos,
  possiveisDuplicados,
  restanteDoProduto,
  resumoDoDia,
  rotuloAvancar,
  statusAnterior,
  proximoStatus,
} from "./pedidos";

const DOMINGO = "2026-11-22";
// 22/11/2026 às 12:30 em São Paulo (15:30 UTC)
const AGORA = new Date("2026-11-22T15:30:00Z");

let seq = 0;
function item(produto_id: string, quantidade: number, extra: Partial<PedidoItem> = {}): PedidoItem {
  return {
    id: `i${++seq}`,
    pedido_id: "",
    produto_id,
    nome: produto_id === "risoto" ? "Risoto (prato)" : produto_id === "frango" ? "Frango assado" : "Costela desossada",
    preco: 10,
    custo: 0,
    quantidade,
    unidade: produto_id === "costela" ? "kg" : "un",
    ...extra,
  };
}

function pedido(extra: Partial<PedidoCompleto>): PedidoCompleto {
  const id = extra.id ?? `p${++seq}`;
  return {
    id,
    dia: DOMINGO,
    numero: 1,
    cliente_id: null,
    cliente_nome: "Maria",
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
    status: "novo",
    criado_por: null,
    criado_em: "2026-11-22T10:00:00-03:00",
    atualizado_em: "2026-11-22T10:00:00-03:00",
    criado_por_nome: "Rafaela",
    itens: [],
    ...extra,
  };
}

describe("status", () => {
  it("avança e volta", () => {
    expect(proximoStatus("novo")).toBe("finalizado");
    expect(proximoStatus("pronto")).toBe("finalizado");
    expect(proximoStatus("finalizado")).toBeNull();
    expect(statusAnterior("finalizado")).toBe("novo");
    expect(statusAnterior("novo")).toBeNull();
  });
  it("só duas colunas; preparo e pronto antigos aparecem em Novos", () => {
    expect(COLUNAS.map((c) => c.status)).toEqual(["novo", "finalizado"]);
    expect(colunaDo("preparo")).toBe("novo");
    expect(colunaDo("pronto")).toBe("novo");
    expect(colunaDo("finalizado")).toBe("finalizado");
    expect(colunaDo("cancelado")).toBe("cancelado");
  });
  it("rótulo muda por status e tipo", () => {
    expect(rotuloAvancar({ status: "novo", tipo: "retirada" })).toBe("Cliente retirou");
    expect(rotuloAvancar({ status: "novo", tipo: "entrega" })).toBe("Saiu p/ entrega");
    expect(rotuloAvancar({ status: "pronto", tipo: "retirada" })).toBe("Cliente retirou");
    expect(rotuloAvancar({ status: "pronto", tipo: "entrega" })).toBe("Saiu p/ entrega");
    expect(rotuloAvancar({ status: "finalizado", tipo: "entrega" })).toBeNull();
  });
  it("ativos = novos, em preparo e prontos", () => {
    const l = [pedido({ status: "novo" }), pedido({ status: "finalizado" }), pedido({ status: "cancelado" }), pedido({ status: "pronto" })];
    expect(pedidosAtivos(l)).toHaveLength(2);
  });
});

describe("filtrarPorTipo", () => {
  it("todos, só tele ou só retirada", () => {
    const l = [pedido({ tipo: "entrega" }), pedido({ tipo: "retirada" }), pedido({ tipo: "entrega" })];
    expect(filtrarPorTipo(l, "todos")).toHaveLength(3);
    expect(filtrarPorTipo(l, "entrega")).toHaveLength(2);
    expect(filtrarPorTipo(l, "retirada")).toHaveLength(1);
  });
});

describe("estaAtrasado", () => {
  it("horário de hoje que já passou", () => {
    expect(estaAtrasado(pedido({ horario: "12:00" }), AGORA)).toBe(true);
    expect(estaAtrasado(pedido({ horario: "12:30" }), AGORA)).toBe(false);
    expect(estaAtrasado(pedido({ horario: "13:00" }), AGORA)).toBe(false);
  });
  it("sem horário nunca atrasa", () => {
    expect(estaAtrasado(pedido({ horario: null }), AGORA)).toBe(false);
  });
  it("finalizado ou cancelado não atrasa", () => {
    expect(estaAtrasado(pedido({ horario: "11:00", status: "finalizado" }), AGORA)).toBe(false);
    expect(estaAtrasado(pedido({ horario: "11:00", status: "cancelado" }), AGORA)).toBe(false);
  });
  it("só conta no próprio dia", () => {
    expect(estaAtrasado(pedido({ horario: "11:00", dia: "2026-11-29" }), AGORA)).toBe(false);
    expect(estaAtrasado(pedido({ horario: "11:00", dia: "2026-11-15" }), AGORA)).toBe(false);
  });
  it("usa o fuso de São Paulo", () => {
    // 01:00 UTC de segunda = 22:00 de domingo em SP
    expect(estaAtrasado(pedido({ horario: "21:00" }), new Date("2026-11-23T01:00:00Z"))).toBe(true);
  });
});

describe("ordenarColuna", () => {
  it("horário primeiro, sem horário no fim, depois número", () => {
    const l = [
      pedido({ numero: 3, horario: null }),
      pedido({ numero: 1, horario: "12:30" }),
      pedido({ numero: 2, horario: "11:00" }),
      pedido({ numero: 4, horario: "11:00" }),
      pedido({ numero: 0, horario: null }),
    ];
    expect(ordenarColuna(l).map((p) => p.numero)).toEqual([2, 4, 1, 0, 3]);
  });
  it("finalizados: mais recente primeiro", () => {
    const l = [
      pedido({ numero: 1, status: "finalizado", atualizado_em: "2026-11-22T11:00:00-03:00" }),
      pedido({ numero: 2, status: "finalizado", atualizado_em: "2026-11-22T12:00:00-03:00" }),
    ];
    expect(ordenarColuna(l).map((p) => p.numero)).toEqual([2, 1]);
  });
});

describe("filtrarPorBusca", () => {
  const l = [
    pedido({ numero: 12, cliente_nome: "João da Silva", cliente_telefone: "55999990001" }),
    pedido({ numero: 7, cliente_nome: "Maria", cliente_telefone: "55988887777" }),
  ];
  it("por nome sem acento", () => expect(filtrarPorBusca(l, "joao").map((p) => p.numero)).toEqual([12]));
  it("por #número", () => expect(filtrarPorBusca(l, "#7").map((p) => p.numero)).toEqual([7]));
  it("por número puro", () => expect(filtrarPorBusca(l, "12").map((p) => p.numero)).toEqual([12]));
  it("por telefone formatado", () => expect(filtrarPorBusca(l, "8888-7777").map((p) => p.numero)).toEqual([7]));
  it("vazio devolve tudo", () => expect(filtrarPorBusca(l, " ")).toHaveLength(2));
});

describe("resumoDoDia", () => {
  it("ignora cancelados e conta atrasados", () => {
    const l = [
      pedido({ total: 60, horario: "11:00" }),
      pedido({ total: 22.5, status: "finalizado", horario: "11:00" }),
      pedido({ total: 100, status: "cancelado" }),
    ];
    expect(resumoDoDia(l, AGORA)).toEqual({ pedidos: 2, total: 82.5, atrasados: 1 });
  });
});

describe("faltaEntregar", () => {
  const produtos = [
    { id: "frango", nome: "Frango assado", unidade: "un" as const, ordem: 1 },
    { id: "risoto", nome: "Risoto (prato)", unidade: "un" as const, ordem: 3 },
    { id: "costela", nome: "Costela desossada", unidade: "kg" as const, ordem: 4 },
  ];
  it("vendido · entregue · falta por produto", () => {
    const l = [
      pedido({ status: "finalizado", itens: [item("risoto", 3), item("frango", 1)] }),
      pedido({ status: "novo", itens: [item("risoto", 2), item("costela", 1.5)] }),
      pedido({ status: "pronto", itens: [item("risoto", 1)] }),
      pedido({ status: "cancelado", itens: [item("risoto", 10)] }),
    ];
    const r = faltaEntregar(l, produtos);
    expect(r.map((x) => x.produtoId)).toEqual(["frango", "risoto", "costela"]);
    expect(r.find((x) => x.produtoId === "risoto")).toMatchObject({ vendido: 6, entregue: 3, falta: 3 });
    expect(r.find((x) => x.produtoId === "frango")).toMatchObject({ vendido: 1, entregue: 1, falta: 0 });
    expect(r.find((x) => x.produtoId === "costela")).toMatchObject({ vendido: 1.5, entregue: 0, falta: 1.5, unidade: "kg" });
  });
  it("sem pedidos, sem linhas", () => expect(faltaEntregar([], produtos)).toEqual([]));
});

describe("restanteDoProduto", () => {
  const estoque = [{ dia: DOMINGO, produto_id: "frango", preparado: 5, vendido: 5, restante: 0 }];
  const editado = pedido({ id: "editado", itens: [item("frango", 3)] });
  const outro = pedido({ itens: [item("frango", 2)] });
  it("sem linha de estoque = sem controle", () => {
    expect(restanteDoProduto({ produtoId: "risoto", estoque, pedidos: [] })).toBeNull();
  });
  it("pedido novo vê o restante do banco", () => {
    expect(restanteDoProduto({ produtoId: "frango", estoque, pedidos: [editado, outro] })).toBe(0);
  });
  it("ao editar, os itens do próprio pedido voltam a ficar disponíveis", () => {
    expect(restanteDoProduto({ produtoId: "frango", estoque, pedidos: [editado, outro], ignorarPedidoId: "editado" })).toBe(3);
  });
});

describe("possiveisDuplicados", () => {
  const l = [
    pedido({ id: "a", numero: 7, cliente_nome: "Maria", cliente_telefone: "55999990001" }),
    pedido({ id: "b", numero: 8, cliente_nome: "José", status: "cancelado", cliente_telefone: "55988880000" }),
  ];
  it("mesmo telefone (digitado de qualquer jeito)", () => {
    expect(possiveisDuplicados(l, { nome: "", telefone: "(55) 99999-0001" }).map((p) => p.numero)).toEqual([7]);
  });
  it("mesmo nome, ignorando maiúsculas", () => {
    expect(possiveisDuplicados(l, { nome: " maria ", telefone: "" }).map((p) => p.numero)).toEqual([7]);
  });
  it("cancelado não conta", () => {
    expect(possiveisDuplicados(l, { nome: "José", telefone: "55988880000" })).toEqual([]);
  });
  it("o próprio pedido em edição não conta", () => {
    expect(possiveisDuplicados(l, { nome: "Maria", telefone: "" }, "a")).toEqual([]);
  });
  it("nome curto demais não dispara", () => {
    expect(possiveisDuplicados(l, { nome: "Ma", telefone: "" })).toEqual([]);
  });
});
