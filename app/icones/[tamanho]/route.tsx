import { desenharIcone } from "@/lib/icone";

// Ícones do manifest (192 e 512), gerados no build. A margem deixa espaço para o recorte "maskable".
export function generateStaticParams() {
  return [{ tamanho: "192" }, { tamanho: "512" }];
}

export async function GET(_req: Request, ctx: RouteContext<"/icones/[tamanho]">) {
  const tamanho = (await ctx.params).tamanho === "512" ? 512 : 192;
  return desenharIcone(tamanho, Math.round(tamanho * 0.12));
}
