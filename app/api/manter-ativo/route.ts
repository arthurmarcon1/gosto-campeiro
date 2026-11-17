import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

/**
 * Chamada uma vez por dia pelo cron da Vercel (vercel.json) para o Supabase
 * gratuito não pausar o projeto numa semana sem vendas.
 * A Vercel manda "Authorization: Bearer ${CRON_SECRET}".
 */
export async function GET(req: Request) {
  const segredo = process.env.CRON_SECRET ?? "";
  const recebido = req.headers.get("authorization") ?? "";
  if (!segredo || !iguais(recebido, `Bearer ${segredo}`)) {
    return Response.json({ ok: false }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
  try {
    await db()`select 1`;
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[manter-ativo]", e);
    return Response.json({ ok: false }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

/** Comparação em tempo constante (compara os hashes, que têm o mesmo tamanho). */
function iguais(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
