import { dadosDoDia } from "@/lib/db/consultas";
import { responder, zDiaParam } from "@/lib/rota";

/** Produtos, estoque restante e pedidos (com itens) de um dia de venda. */
export async function GET(_req: Request, ctx: RouteContext<"/api/dia/[dia]">) {
  return responder(async () => dadosDoDia(zDiaParam.parse((await ctx.params).dia)));
}
