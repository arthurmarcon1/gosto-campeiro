import "server-only";
import {
  despesasEntre,
  estoqueDoDia,
  fiadoEmAberto,
  listarProdutos,
  pedidosDosDias,
  resumosEntre,
} from "@/lib/db/consultas";
import { limitesDoMes } from "@/lib/dominio/dia";
import {
  aReceber,
  produtosSemCusto,
  recebidoPorForma,
  resumoVazio,
  somarResumos,
  tabelaProdutos,
  textoResumoWhatsApp,
} from "@/lib/dominio/fechamento";
import type { FechamentoDia, FechamentoMes } from "@/lib/fechamento-tipos";

export async function fechamentoDoDia(dia: string): Promise<FechamentoDia> {
  const [pedidos, estoque, produtos, resumos, despesas, fiado] = await Promise.all([
    pedidosDosDias(dia),
    estoqueDoDia(dia),
    listarProdutos(),
    resumosEntre(dia, dia),
    despesasEntre(dia),
    fiadoEmAberto(),
  ]);
  const resumo = resumos[0] ?? resumoVazio(dia);
  const porForma = recebidoPorForma(pedidos);
  const receber = aReceber(pedidos);
  const tabela = tabelaProdutos(pedidos, estoque, produtos);
  return {
    modo: "dia",
    dia,
    resumo,
    porForma,
    aReceber: receber,
    produtos: tabela,
    despesas,
    semCusto: produtosSemCusto(pedidos),
    faltaReceber: pedidos.filter((p) => p.status !== "cancelado" && !p.pago),
    fiadoAberto: fiado,
    textoWhatsApp: textoResumoWhatsApp({ periodo: dia, resumo, porForma, fiadoAReceber: receber.fiado, produtos: tabela }),
  };
}

export async function fechamentoDoMes(mes: string): Promise<FechamentoMes & { pedidos: Awaited<ReturnType<typeof pedidosDosDias>> }> {
  const { inicio, fim } = limitesDoMes(mes);
  const [pedidos, produtos, dias, fiado] = await Promise.all([
    pedidosDosDias(inicio, fim),
    listarProdutos(),
    resumosEntre(inicio, fim),
    fiadoEmAberto(),
  ]);
  const total = somarResumos(dias);
  const porForma = recebidoPorForma(pedidos);
  const receber = aReceber(pedidos);
  const tabela = tabelaProdutos(pedidos, [], produtos);
  return {
    modo: "mes",
    mes,
    dias,
    total,
    porForma,
    aReceber: receber,
    produtos: tabela,
    semCusto: produtosSemCusto(pedidos),
    fiadoAberto: fiado,
    textoWhatsApp: textoResumoWhatsApp({ periodo: mes, resumo: total, porForma, fiadoAReceber: receber.fiado, produtos: tabela }),
    pedidos,
  };
}
