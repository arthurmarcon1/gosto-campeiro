import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { exigirAcesso, respostaSemAcesso } from "@/lib/acesso/sessao";
import { diaValido } from "@/lib/dominio/dia";

const SEM_CACHE = { "Cache-Control": "no-store" };

/** Envolve um Route Handler: confere acesso, trata erro e nunca deixa cachear. */
export async function responder(corpo: () => Promise<unknown>): Promise<Response> {
  try {
    await exigirAcesso();
    return Response.json(await corpo(), { headers: SEM_CACHE });
  } catch (e) {
    unstable_rethrow(e); // sinais internos do Next (pré-render, redirect) seguem adiante
    const negado = respostaSemAcesso(e);
    if (negado) return negado;
    if (e instanceof z.ZodError) {
      return Response.json({ erro: e.issues[0]?.message ?? "Parâmetro inválido." }, { status: 400, headers: SEM_CACHE });
    }
    console.error("[api]", e);
    return Response.json({ erro: "Erro no servidor." }, { status: 500, headers: SEM_CACHE });
  }
}

export const zDiaParam = z.string().refine(diaValido, "Data inválida.");
