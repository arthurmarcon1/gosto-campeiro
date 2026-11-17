import { describe, expect, it } from "vitest";
import { linkWhatsApp, mensagemConfirmacao } from "./mensagens";

const base = {
  numero: 12,
  dia: "2026-11-22",
  cliente_nome: "Maria",
  tipo: "entrega" as const,
  horario: "12:00",
  endereco: "Rua Exemplo, 120",
  taxa_entrega: 10,
  total: 209.5,
  pagamento: "pix" as const,
  pago: false,
  troco_para: null,
  itens: [
    { nome: "Frango assado", quantidade: 1, unidade: "un" as const, preco: 60 },
    { nome: "Costela desossada", quantidade: 1.5, unidade: "kg" as const, preco: 85 },
    { nome: "Maionese (porção)", quantidade: 1, unidade: "un" as const, preco: 12 },
  ],
};

describe("mensagemConfirmacao", () => {
  it("bate com o texto 6.2 da especificação", () => {
    expect(mensagemConfirmacao(base)).toBe(
      [
        "Olá, Maria! Seu pedido nº 12 no Gosto Campeiro está anotado para domingo, 22/11:",
        "",
        "• 1x Frango assado – R$ 60,00",
        "• 1,5 kg Costela desossada – R$ 127,50",
        "• 1x Maionese (porção) – R$ 12,00",
        "• Tele – R$ 10,00",
        "",
        "Total: R$ 209,50",
        "Entrega por volta das 12:00 em Rua Exemplo, 120",
        "Pagamento: Pix",
        "",
        "Obrigado pela preferência!",
      ].join("\n"),
    );
  });

  it("retirada sem horário e sem tele", () => {
    const m = mensagemConfirmacao({ ...base, tipo: "retirada", horario: null, taxa_entrega: 0, total: 199.5 });
    expect(m).toContain("Retirada no local");
    expect(m).not.toContain("Tele");
  });

  it("retirada com horário", () => {
    expect(mensagemConfirmacao({ ...base, tipo: "retirada", horario: "11:30" })).toContain("Retirada às 11:30");
  });

  it("usa só o primeiro nome", () => {
    expect(mensagemConfirmacao({ ...base, cliente_nome: "Maria da Silva" })).toMatch(/^Olá, Maria!/);
    expect(mensagemConfirmacao({ ...base, cliente_nome: "Dona Teresa Lima" })).toMatch(/^Olá, Dona Teresa!/);
  });

  it("pago, troco e fiado", () => {
    expect(mensagemConfirmacao({ ...base, pago: true })).toContain("Pagamento: Pix (já pago, obrigado!)");
    expect(mensagemConfirmacao({ ...base, pagamento: "dinheiro", troco_para: 250 })).toContain(
      "Pagamento: Dinheiro – troco para R$ 250,00",
    );
    expect(mensagemConfirmacao({ ...base, pagamento: "fiado" })).toContain("Pagamento: Fiado\n");
  });
});

describe("linkWhatsApp", () => {
  it("monta o link com 55 do país e o texto codificado", () => {
    expect(linkWhatsApp("(55) 99999-0001", "Olá, Maria!")).toBe("https://wa.me/5555999990001?text=Ol%C3%A1%2C%20Maria!");
  });
  it("sem telefone completo não tem link", () => {
    expect(linkWhatsApp("", "x")).toBeNull();
    expect(linkWhatsApp("9999", "x")).toBeNull();
  });
});
