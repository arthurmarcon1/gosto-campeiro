/**
 * Tipos das linhas do banco, escritos à mão.
 * As conversões (numeric → number, date → "YYYY-MM-DD", time → "HH:MM")
 * são feitas pelo driver em lib/db/conexao.ts.
 * Só tipos aqui: pode ser importado (com `import type`) por componentes do navegador.
 */

export type Unidade = "un" | "kg";
export type Canal = "whatsapp" | "ligacao" | "instagram" | "balcao";
export type Tipo = "retirada" | "entrega";
export type Pagamento = "pix" | "dinheiro" | "cartao" | "fiado";
export type Status = "novo" | "preparo" | "pronto" | "finalizado" | "cancelado";

export type Usuario = {
  id: string;
  nome: string;
  ativo: boolean;
};

export type Produto = {
  id: string;
  nome: string;
  preco: number;
  custo: number;
  unidade: Unidade;
  categoria: string | null;
  ordem: number;
  ativo: boolean;
  /** Já apareceu em algum pedido (não pode ser excluído, só desligado). */
  vendido_alguma_vez: boolean;
};

export type EstoqueRestante = {
  dia: string;
  produto_id: string;
  preparado: number;
  vendido: number;
  restante: number;
};

export type Cliente = {
  id: string;
  telefone: string | null;
  nome: string;
  endereco: string | null;
  observacoes: string | null;
};

export type Pedido = {
  id: string;
  dia: string;
  numero: number;
  cliente_id: string | null;
  cliente_nome: string;
  cliente_telefone: string | null;
  canal: Canal;
  tipo: Tipo;
  endereco: string | null;
  horario: string | null;
  taxa_entrega: number;
  total: number;
  pagamento: Pagamento;
  pago: boolean;
  troco_para: number | null;
  observacoes: string | null;
  status: Status;
  criado_por: string | null;
  criado_em: string;
  atualizado_em: string;
};

export type PedidoItem = {
  id: string;
  pedido_id: string;
  produto_id: string | null;
  nome: string;
  preco: number;
  custo: number;
  quantidade: number;
  /** Vem do produto; itens de produto apagado contam como "un". */
  unidade: Unidade;
};

/** Pedido com itens e o nome de quem anotou (formato de /api/dia). */
export type PedidoCompleto = Pedido & {
  itens: PedidoItem[];
  criado_por_nome: string | null;
};

export type Despesa = {
  id: string;
  dia: string;
  descricao: string;
  categoria: string | null;
  valor: number;
  criado_por: string | null;
  criado_por_nome: string | null;
};

export type ResumoDia = {
  dia: string;
  pedidos: number;
  faturamento: number;
  receita_produtos: number;
  taxas: number;
  recebido: number;
  a_receber: number;
  custo_produtos: number;
  despesas: number;
  lucro_bruto: number;
  lucro: number;
};

/** Datas (de hoje em diante) que já têm pedido, para os atalhos do cabeçalho. */
export type DataComPedidos = { dia: string; pedidos: number };

/** Tudo o que as telas precisam de um dia de venda (GET /api/dia/[dia]). */
export type DadosDia = {
  dia: string;
  versao: string;
  produtos: Produto[];
  estoque: EstoqueRestante[];
  pedidos: PedidoCompleto[];
  datasComPedidos: DataComPedidos[];
};

/** Cliente com o último pedido (busca na gaveta e aba Clientes). */
export type ClienteComUltimo = Cliente & {
  ultimo_pedido: {
    id: string;
    dia: string;
    numero: number;
    itens: Array<{ produto_id: string | null; nome: string; quantidade: number; unidade: Unidade }>;
    tipo: Tipo;
    endereco: string | null;
    pagamento: Pagamento;
  } | null;
  fiado_aberto: number;
  pedidos_fiado_aberto: number;
  fiado_pedidos: Array<{ id: string; dia: string; numero: number; total: number }>;
};
