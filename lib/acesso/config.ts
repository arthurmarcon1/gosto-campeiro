/** Lê a configuração de acesso das variáveis de ambiente (só no servidor/proxy). */

/** Código da loja. Vazio = acesso livre (só para desenvolvimento). */
export function codigoLoja(): string {
  return (process.env.LOJA_CODIGO ?? "").trim();
}

export function acessoLivre(): boolean {
  return codigoLoja() === "";
}

export function segredoSessao(): string {
  const s = process.env.SESSAO_SEGREDO ?? "";
  if (s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSAO_SEGREDO precisa ter 32+ caracteres (gere com: openssl rand -base64 32).");
  }
  return "segredo-de-desenvolvimento-nao-use-em-producao";
}

export function cookieSeguro(): boolean {
  return process.env.NODE_ENV === "production";
}
