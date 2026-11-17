import type { Pagamento, PedidoCompleto } from "@/lib/db/tipos";
import { formatarDiaComVirgula } from "./dia";
import { formatarBRL } from "./dinheiro";
import { linhaItem } from "./itens";
import { normalizarTelefone } from "./telefone";

export const NOME_PAGAMENTO: Record<Pagamento, string> = {
  pix: "Pix",
  dinheiro: "Dinheiro",
  cartao: "Cartão",
  fiado: "Fiado",
};

type PedidoMensagem = Pick<
  PedidoCompleto,
  | "numero"
  | "dia"
  | "cliente_nome"
  | "tipo"
  | "horario"
  | "endereco"
  | "taxa_entrega"
  | "total"
  | "pagamento"
  | "pago"
  | "troco_para"
> & { itens: ReadonlyArray<Pick<PedidoCompleto["itens"][number], "nome" | "quantidade" | "unidade" | "preco">> };

const TRATAMENTOS = new Set(["dona", "dna", "seu", "sr", "sr.", "sra", "sra.", "dr", "dr.", "dra", "dra.", "tia", "tio"]);

/** Primeiro nome para a saudação ("Maria da Silva" → "Maria"; "Dona Teresa Lima" → "Dona Teresa"). */
function primeiroNome(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  if (partes.length > 1 && TRATAMENTOS.has(partes[0].toLowerCase())) return `${partes[0]} ${partes[1]}`;
  return partes[0] ?? nome;
}

/** Texto 6.2: confirmação para o cliente (WhatsApp). */
export function mensagemConfirmacao(p: PedidoMensagem): string {
  const linhas: string[] = [
    `Olá, ${primeiroNome(p.cliente_nome)}! Seu pedido nº ${p.numero} no Gosto Campeiro está anotado para ${formatarDiaComVirgula(p.dia)}:`,
    "",
  ];
  for (const i of p.itens) linhas.push(`• ${linhaItem(i)} – ${formatarBRL(i.preco * i.quantidade)}`);
  if (p.tipo === "entrega" && p.taxa_entrega > 0) linhas.push(`• Tele – ${formatarBRL(p.taxa_entrega)}`);
  linhas.push("", `Total: ${formatarBRL(p.total)}`);

  const hora = p.horario ? p.horario.slice(0, 5) : null;
  if (p.tipo === "entrega") {
    linhas.push(`Entrega${hora ? ` por volta das ${hora}` : ""}${p.endereco ? ` em ${p.endereco}` : ""}`);
  } else {
    linhas.push(hora ? `Retirada às ${hora}` : "Retirada no local");
  }

  let pagamento = `Pagamento: ${NOME_PAGAMENTO[p.pagamento]}`;
  if (p.pago && p.pagamento !== "fiado") pagamento += " (já pago, obrigado!)";
  else if (p.pagamento === "dinheiro" && p.troco_para) pagamento += ` – troco para ${formatarBRL(p.troco_para)}`;
  linhas.push(pagamento, "", "Obrigado pela preferência!");
  return linhas.join("\n");
}

/** Link do WhatsApp com a mensagem pronta (null se não houver telefone completo). */
export function linkWhatsApp(telefone: string | null | undefined, texto: string): string | null {
  const t = normalizarTelefone(telefone);
  if (t.length !== 10 && t.length !== 11) return null;
  return `https://wa.me/55${t}?text=${encodeURIComponent(texto)}`;
}
