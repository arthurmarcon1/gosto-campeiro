import { versaoDia } from "@/lib/db/consultas";
import { responder, zDiaParam } from "@/lib/rota";

/** Texto que muda sempre que algo muda no dia (consultado a cada 4 s). */
export async function GET(_req: Request, ctx: RouteContext<"/api/versao/[dia]">) {
  return responder(async () => ({ versao: await versaoDia(zDiaParam.parse((await ctx.params).dia)) }));
}
