import type { Despesa, PedidoCompleto, ResumoDia } from "@/lib/db/tipos";
import type { LinhaProdutoFechamento, PorForma } from "@/lib/dominio/fechamento";

/** Resposta de GET /api/fechamento?dia=... */
export type FechamentoDia = {
  modo: "dia";
  dia: string;
  resumo: ResumoDia;
  porForma: PorForma;
  aReceber: { total: number; fiado: number };
  produtos: LinhaProdutoFechamento[];
  despesas: Despesa[];
  semCusto: string[];
  faltaReceber: PedidoCompleto[];
  fiadoAberto: PedidoCompleto[];
  textoWhatsApp: string;
};

/** Resposta de GET /api/fechamento?mes=... */
export type FechamentoMes = {
  modo: "mes";
  mes: string;
  dias: ResumoDia[];
  total: Omit<ResumoDia, "dia">;
  porForma: PorForma;
  aReceber: { total: number; fiado: number };
  produtos: LinhaProdutoFechamento[];
  semCusto: string[];
  fiadoAberto: PedidoCompleto[];
  textoWhatsApp: string;
};
