import "server-only";
import ExcelJS from "exceljs";
import type { PedidoCompleto, ResumoDia } from "@/lib/db/tipos";
import { linhaItem } from "@/lib/dominio/itens";
import { NOME_PAGAMENTO } from "@/lib/dominio/mensagens";
import { formatarTelefone } from "@/lib/dominio/telefone";

const DINHEIRO = '"R$" #,##0.00';
const NOME_STATUS = { novo: "Novo", preparo: "Em preparo", pronto: "Pronto", finalizado: "Finalizado", cancelado: "Cancelado" };
const NOME_CANAL = { whatsapp: "WhatsApp", ligacao: "Ligação", instagram: "Instagram", balcao: "Balcão" };

/** "YYYY-MM-DD" → Date que o Excel mostra como esse mesmo dia (sem pular por fuso). */
function dataExcel(dia: string): Date {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

function cabecalho(aba: ExcelJS.Worksheet) {
  const linha = aba.getRow(1);
  linha.font = { bold: true };
  linha.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDCE8DB" } };
  aba.views = [{ state: "frozen", ySplit: 1 }];
}

/** Planilha do fechamento: uma linha por pedido; no mês, aba extra com o resumo por domingo. */
export async function gerarExcel(pedidos: readonly PedidoCompleto[], resumos?: readonly ResumoDia[]): Promise<Buffer> {
  const livro = new ExcelJS.Workbook();
  livro.creator = "Gosto Campeiro";
  livro.created = new Date();

  const aba = livro.addWorksheet("Pedidos");
  aba.columns = [
    { header: "Nº", key: "numero", width: 6 },
    { header: "Dia", key: "dia", width: 12, style: { numFmt: "dd/mm/yyyy" } },
    { header: "Horário", key: "horario", width: 9 },
    { header: "Cliente", key: "cliente", width: 24 },
    { header: "Telefone", key: "telefone", width: 17 },
    { header: "Tipo", key: "tipo", width: 10 },
    { header: "Endereço", key: "endereco", width: 30 },
    { header: "Itens", key: "itens", width: 48 },
    { header: "Tele", key: "tele", width: 10, style: { numFmt: DINHEIRO } },
    { header: "Total", key: "total", width: 12, style: { numFmt: DINHEIRO } },
    { header: "Pagamento", key: "pagamento", width: 11 },
    { header: "Pago", key: "pago", width: 6 },
    { header: "Status", key: "status", width: 11 },
    { header: "Canal", key: "canal", width: 11 },
    { header: "Anotado por", key: "anotado", width: 13 },
    { header: "Observações", key: "obs", width: 30 },
  ];
  for (const p of pedidos) {
    aba.addRow({
      numero: p.numero,
      dia: dataExcel(p.dia),
      horario: p.horario ?? "",
      cliente: p.cliente_nome,
      telefone: p.cliente_telefone ? formatarTelefone(p.cliente_telefone) : "",
      tipo: p.tipo === "entrega" ? "Entrega" : "Retirada",
      endereco: p.endereco ?? "",
      itens: p.itens.map((i) => linhaItem(i)).join("; "),
      tele: p.taxa_entrega,
      total: p.total,
      pagamento: NOME_PAGAMENTO[p.pagamento],
      pago: p.pago ? "Sim" : "Não",
      status: NOME_STATUS[p.status],
      canal: NOME_CANAL[p.canal],
      anotado: p.criado_por_nome ?? "",
      obs: p.observacoes ?? "",
    });
  }
  cabecalho(aba);
  aba.autoFilter = { from: "A1", to: "P1" };

  if (resumos) {
    const r = livro.addWorksheet("Resumo por domingo");
    const dinheiro = (key: string, header: string) => ({ header, key, width: 14, style: { numFmt: DINHEIRO } });
    r.columns = [
      { header: "Dia", key: "dia", width: 12, style: { numFmt: "dd/mm/yyyy" } },
      { header: "Pedidos", key: "pedidos", width: 9 },
      dinheiro("faturamento", "Total vendido"),
      dinheiro("taxas", "Tele"),
      dinheiro("recebido", "Recebido"),
      dinheiro("a_receber", "A receber"),
      dinheiro("custo", "Custo"),
      dinheiro("despesas", "Despesas"),
      dinheiro("lucro", "Lucro"),
    ];
    for (const d of resumos) {
      r.addRow({
        dia: dataExcel(d.dia),
        pedidos: d.pedidos,
        faturamento: d.faturamento,
        taxas: d.taxas,
        recebido: d.recebido,
        a_receber: d.a_receber,
        custo: d.custo_produtos,
        despesas: d.despesas,
        lucro: d.lucro,
      });
    }
    const n = resumos.length;
    if (n > 0) {
      // Fórmula + resultado já calculado (visualizadores de celular não recalculam).
      const soma = (col: string, campo: keyof ResumoDia) => ({
        formula: `SUM(${col}2:${col}${n + 1})`,
        result: Math.round(resumos.reduce((t, d) => t + Number(d[campo]), 0) * 100) / 100,
      });
      const total = r.addRow({
        dia: "Total",
        pedidos: soma("B", "pedidos"),
        faturamento: soma("C", "faturamento"),
        taxas: soma("D", "taxas"),
        recebido: soma("E", "recebido"),
        a_receber: soma("F", "a_receber"),
        custo: soma("G", "custo_produtos"),
        despesas: soma("H", "despesas"),
        lucro: soma("I", "lucro"),
      });
      total.font = { bold: true };
    }
    cabecalho(r);
  }

  return Buffer.from(await livro.xlsx.writeBuffer());
}
