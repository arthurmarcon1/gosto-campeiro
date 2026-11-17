"use client";

import type { DadosDia, PedidoCompleto } from "@/lib/db/tipos";

export type AberturaPedido =
  | { modo: "novo"; inicial?: { nome?: string; telefone?: string; endereco?: string; itens?: Array<{ produto_id: string; quantidade: number }> } }
  | { modo: "editar"; pedido: PedidoCompleto };

/** Gaveta de novo pedido / editar pedido (Prompt 5). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function PedidoDrawer(props: {
  abertura: AberturaPedido | null;
  onFechar: () => void;
  diaCabecalho: string;
  dadosCabecalho: DadosDia | null;
  onSalvou: () => Promise<void>;
}) {
  return null;
}
