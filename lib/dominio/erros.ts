import { formatarDia } from "./dia";

/** Códigos que as funções do banco levantam (raise exception '...'). */
export const CODIGOS_BANCO = [
  "ESTOQUE_INSUFICIENTE",
  "ENDERECO_OBRIGATORIO",
  "SEM_ITENS",
  "NOME_OBRIGATORIO",
  "PEDIDO_NAO_ENCONTRADO",
] as const;

/**
 * Traduz a mensagem de erro do banco para português simples.
 * `dia` deixa a mensagem de estoque mais clara ("no domingo 22/11").
 * Erros desconhecidos viram uma mensagem genérica (nunca mostra SQL para quem usa).
 */
export function traduzirErro(mensagem: string | null | undefined, dia?: string): string {
  const m = String(mensagem ?? "");
  const estoque = m.match(/ESTOQUE_INSUFICIENTE:(.*)$/m);
  if (estoque) {
    const produto = estoque[1].trim() || "um dos produtos";
    const quando = dia ? ` no ${formatarDia(dia)}` : "";
    return `Sem estoque suficiente de ${produto}${quando}. Diminua a quantidade ou aumente o estoque na aba Estoque.`;
  }
  const abaixo = m.match(/ESTOQUE_ABAIXO_DO_VENDIDO:([\d.]+)/);
  if (abaixo) {
    const vendido = Number(abaixo[1]).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
    return `Já foram vendidos ${vendido} nesse dia. O preparado não pode ser menor que isso.`;
  }
  if (m.includes("QUANTIDADE_INVALIDA")) return "Quantidade inválida.";
  if (m.includes("ENDERECO_OBRIGATORIO")) return "Pedido de entrega precisa de endereço.";
  if (m.includes("SEM_ITENS")) return "Adicione pelo menos um item.";
  if (m.includes("NOME_OBRIGATORIO")) return "Coloque o nome do cliente.";
  if (m.includes("PEDIDO_NAO_ENCONTRADO")) return "Esse pedido não existe mais. Atualize a tela.";
  if (m.includes("PRODUTO_JA_VENDIDO")) return "Esse produto já foi vendido. Desligue \"No cardápio\" em vez de excluir.";
  if (m.includes("SO_CANCELADO")) return "Só dá para apagar de vez um pedido cancelado.";
  if (m.includes("NOME_JA_EXISTE")) return "Já existe alguém com esse nome.";
  return "Não foi possível salvar. Confira a conexão e tente de novo.";
}

/** O erro veio de uma regra do banco (e não de rede/programação)? */
export function ehErroDeNegocio(mensagem: string | null | undefined): boolean {
  const m = String(mensagem ?? "");
  return CODIGOS_BANCO.some((c) => m.includes(c));
}
