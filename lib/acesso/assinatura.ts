/**
 * Cookies assinados com HMAC-SHA256 (Web Crypto: roda no proxy e no servidor).
 * Sem `server-only` de propósito, porque o proxy.ts também usa.
 */

export const COOKIE_ACESSO = "gc_acesso";
export const COOKIE_USUARIO = "gc_usuario";
export const UM_ANO_SEGUNDOS = 60 * 60 * 24 * 365;

const enc = new TextEncoder();

function base64url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64url(texto: string): Uint8Array<ArrayBuffer> | null {
  try {
    const b64 = texto.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((texto.length + 3) % 4);
    const bin = atob(b64);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function chave(segredo: string) {
  return crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function assinar(conteudo: string, segredo: string): Promise<string> {
  return base64url(await crypto.subtle.sign("HMAC", await chave(segredo), enc.encode(conteudo)));
}

/** Confere a assinatura em tempo constante (crypto.subtle.verify). */
export async function conferir(conteudo: string, assinatura: string, segredo: string): Promise<boolean> {
  const bytes = deBase64url(assinatura);
  if (!bytes) return false;
  return crypto.subtle.verify("HMAC", await chave(segredo), bytes, enc.encode(conteudo));
}

/**
 * Compara o código digitado com o da loja sem vazar tempo:
 * assina o código certo e confere a assinatura contra o digitado.
 */
export async function codigoConfere(digitado: string, codigoLoja: string, segredo: string): Promise<boolean> {
  const esperado = await assinar(`codigo|${codigoLoja}`, segredo);
  return conferir(`codigo|${digitado}`, esperado, segredo);
}

// ---------- cookie de acesso ("este aparelho sabe o código") ----------
// valor: <expiraEmSegundos>.<assinatura>; a assinatura inclui o código da loja,
// então trocar LOJA_CODIGO desconecta todos os aparelhos.

export async function criarCookieAcesso(codigoLoja: string, segredo: string, agora = Date.now()): Promise<string> {
  const expira = Math.floor(agora / 1000) + UM_ANO_SEGUNDOS;
  return `${expira}.${await assinar(`acesso|${expira}|${codigoLoja}`, segredo)}`;
}

export async function cookieAcessoValido(
  valor: string | undefined,
  codigoLoja: string,
  segredo: string,
  agora = Date.now(),
): Promise<boolean> {
  if (!valor) return false;
  const [expiraTxt, assinatura] = valor.split(".");
  const expira = Number(expiraTxt);
  if (!assinatura || !Number.isInteger(expira) || expira * 1000 < agora) return false;
  return conferir(`acesso|${expira}|${codigoLoja}`, assinatura, segredo);
}

// ---------- cookie de quem está usando ----------
// valor: <usuario_id>.<assinatura>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function criarCookieUsuario(usuarioId: string, segredo: string): Promise<string> {
  return `${usuarioId}.${await assinar(`usuario|${usuarioId}`, segredo)}`;
}

/** Devolve o id se o cookie for válido. */
export async function lerCookieUsuario(valor: string | undefined, segredo: string): Promise<string | null> {
  if (!valor) return null;
  const i = valor.indexOf(".");
  if (i < 0) return null;
  const id = valor.slice(0, i);
  if (!UUID.test(id)) return null;
  return (await conferir(`usuario|${id}`, valor.slice(i + 1), segredo)) ? id : null;
}
