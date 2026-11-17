import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { db } from "@/lib/db";
import type { Usuario } from "@/lib/db/tipos";
import {
  COOKIE_ACESSO,
  COOKIE_USUARIO,
  UM_ANO_SEGUNDOS,
  cookieAcessoValido,
  criarCookieAcesso,
  criarCookieUsuario,
  lerCookieUsuario,
} from "./assinatura";
import { acessoLivre, codigoLoja, cookieSeguro, segredoSessao } from "./config";

export class ErroAcesso extends Error {
  constructor(public motivo: "sem-acesso" | "sem-usuario") {
    super(motivo === "sem-acesso" ? "Digite o código da loja." : "Escolha quem está usando.");
  }
}

const opcoesCookie = () => ({
  httpOnly: true,
  secure: cookieSeguro(),
  sameSite: "lax" as const,
  path: "/",
  maxAge: UM_ANO_SEGUNDOS,
});

export async function temAcesso(): Promise<boolean> {
  // A conferência usa a hora atual (validade do cookie): sempre na hora da requisição.
  await connection();
  if (acessoLivre()) return true;
  const valor = (await cookies()).get(COOKIE_ACESSO)?.value;
  return cookieAcessoValido(valor, codigoLoja(), segredoSessao());
}

export async function usuarioIdDoCookie(): Promise<string | null> {
  return lerCookieUsuario((await cookies()).get(COOKIE_USUARIO)?.value, segredoSessao());
}

/**
 * Usar no começo de toda Server Action e Route Handler.
 * Por padrão exige também que a pessoa tenha escolhido o nome.
 */
export async function exigirAcesso(opcoes: { usuario?: boolean } = {}): Promise<{ usuarioId: string | null }> {
  if (!(await temAcesso())) throw new ErroAcesso("sem-acesso");
  const usuarioId = await usuarioIdDoCookie();
  if ((opcoes.usuario ?? true) && !usuarioId) throw new ErroAcesso("sem-usuario");
  return { usuarioId };
}

/** Quem está usando (null se o cookie não vale ou o nome foi desativado). */
export async function usuarioAtual(): Promise<Pick<Usuario, "id" | "nome"> | null> {
  if (!(await temAcesso())) return null;
  const id = await usuarioIdDoCookie();
  if (!id) return null;
  const [u] = await db()<Pick<Usuario, "id" | "nome">[]>`select id, nome from usuarios where id = ${id} and ativo`;
  return u ?? null;
}

export async function gravarAcesso() {
  (await cookies()).set(COOKIE_ACESSO, await criarCookieAcesso(codigoLoja(), segredoSessao()), opcoesCookie());
}

export async function gravarUsuario(usuarioId: string) {
  (await cookies()).set(COOKIE_USUARIO, await criarCookieUsuario(usuarioId, segredoSessao()), opcoesCookie());
}

export async function esquecerUsuario() {
  (await cookies()).delete(COOKIE_USUARIO);
}

/** Resposta 401 padrão para Route Handlers. */
export function respostaSemAcesso(e: unknown): Response | null {
  if (e instanceof ErroAcesso) return Response.json({ erro: e.message, motivo: e.motivo }, { status: 401 });
  return null;
}
