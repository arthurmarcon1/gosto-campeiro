import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_ACESSO, COOKIE_USUARIO, cookieAcessoValido, lerCookieUsuario } from "@/lib/acesso/assinatura";
import { acessoLivre, codigoLoja, segredoSessao } from "@/lib/acesso/config";

/**
 * Sem cookie de acesso válido → /entrar (ou 401 nas rotas /api).
 * Sem nome escolhido → /quem-sou (ou 401 nas rotas /api).
 * As Server Actions e Route Handlers conferem de novo com exigirAcesso().
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const api = pathname.startsWith("/api/");
  const segredo = segredoSessao();

  const negar = (destino: "/entrar" | "/quem-sou") => {
    if (api) {
      return NextResponse.json(
        { erro: destino === "/entrar" ? "Digite o código da loja." : "Escolha quem está usando." },
        { status: 401 },
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = destino;
    url.search = "";
    return NextResponse.redirect(url);
  };

  const comAcesso =
    acessoLivre() || (await cookieAcessoValido(req.cookies.get(COOKIE_ACESSO)?.value, codigoLoja(), segredo));

  if (pathname === "/entrar") {
    if (comAcesso && !acessoLivre()) return negar("/quem-sou");
    return NextResponse.next();
  }
  if (!comAcesso) return negar("/entrar");
  if (pathname === "/quem-sou") return NextResponse.next();

  const usuario = await lerCookieUsuario(req.cookies.get(COOKIE_USUARIO)?.value, segredo);
  if (!usuario) return negar("/quem-sou");

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, ícones, manifest e a rota do cron (que tem a própria senha).
    "/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|icones/|manifest.webmanifest|api/manter-ativo).*)",
  ],
};
