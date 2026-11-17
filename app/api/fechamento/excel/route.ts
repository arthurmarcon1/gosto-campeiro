import { unstable_rethrow } from "next/navigation";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { exigirAcesso, respostaSemAcesso } from "@/lib/acesso/sessao";
import { pedidosDosDias } from "@/lib/db/consultas";
import { gerarExcel } from "@/lib/excel";
import { fechamentoDoMes } from "@/lib/fechamento-servidor";
import { zDiaParam } from "@/lib/rota";

const zMes = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Mês inválido.");

/** "Baixar Excel" do Fechamento: ?dia=YYYY-MM-DD ou ?mes=YYYY-MM. */
export async function GET(req: NextRequest) {
  try {
    await exigirAcesso();
    const p = req.nextUrl.searchParams;
    let arquivo: Buffer;
    let nome: string;
    if (p.get("mes")) {
      const mes = zMes.parse(p.get("mes"));
      const f = await fechamentoDoMes(mes);
      arquivo = await gerarExcel(f.pedidos, f.dias);
      nome = `gosto-campeiro-${mes}.xlsx`;
    } else {
      const dia = zDiaParam.parse(p.get("dia"));
      arquivo = await gerarExcel(await pedidosDosDias(dia));
      nome = `gosto-campeiro-${dia}.xlsx`;
    }
    return new Response(new Uint8Array(arquivo), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${nome}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    unstable_rethrow(e);
    const negado = respostaSemAcesso(e);
    if (negado) return negado;
    if (e instanceof z.ZodError) return Response.json({ erro: "Período inválido." }, { status: 400 });
    console.error("[excel]", e);
    return Response.json({ erro: "Erro ao gerar a planilha." }, { status: 500 });
  }
}
