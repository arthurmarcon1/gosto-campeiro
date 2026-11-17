import type { NextRequest } from "next/server";
import { z } from "zod";
import { fechamentoDoDia, fechamentoDoMes } from "@/lib/fechamento-servidor";
import { responder, zDiaParam } from "@/lib/rota";

const zMes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido.");

/** Fechamento do dia (?dia=YYYY-MM-DD) ou do mês (?mes=YYYY-MM). */
export async function GET(req: NextRequest) {
  return responder(async () => {
    const p = req.nextUrl.searchParams;
    if (p.get("mes")) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { pedidos, ...resto } = await fechamentoDoMes(zMes.parse(p.get("mes")));
      return resto;
    }
    return fechamentoDoDia(zDiaParam.parse(p.get("dia")));
  });
}
