import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { ErroAcesso } from "@/lib/acesso/sessao";
import { traduzirErro } from "@/lib/dominio/erros";
import { falha, type Resultado } from "@/lib/resultado";

/**
 * Roda o corpo de uma Server Action convertendo qualquer erro em Resultado:
 * - acesso negado → mensagem de acesso
 * - zod → primeira mensagem de validação
 * - erro do banco (raise exception) → traduzido por lib/dominio/erros.ts
 */
export async function executar<T>(corpo: () => Promise<Resultado<T>>, dia?: string): Promise<Resultado<T>> {
  try {
    return await corpo();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ErroAcesso) return falha(e.message);
    if (e instanceof z.ZodError) return falha(e.issues[0]?.message ?? "Dados inválidos.");
    const mensagem = e instanceof Error ? e.message : String(e);
    if (!/^[A-Z_]+(:|$)/.test(mensagem)) console.error("[acao]", e);
    return falha(traduzirErro(mensagem, dia));
  }
}

export const zUuid = z.uuid({ message: "Identificador inválido." });
export const zDia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");
