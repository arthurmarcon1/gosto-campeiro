import type { NextRequest } from "next/server";
import { z } from "zod";
import { buscarClientes } from "@/lib/db/consultas";
import { responder } from "@/lib/rota";

const zBusca = z.object({
  q: z.string().max(80).default(""),
  fiado: z.enum(["0", "1"]).default("0"),
  limite: z.coerce.number().int().min(1).max(200).default(50),
  pagina: z.coerce.number().int().min(0).max(10000).default(0),
});

/** Busca de clientes (gaveta de pedido e aba Clientes). */
export async function GET(req: NextRequest) {
  return responder(async () => {
    const p = zBusca.parse(Object.fromEntries(req.nextUrl.searchParams));
    return buscarClientes({ termo: p.q, soFiado: p.fiado === "1", limite: p.limite, pagina: p.pagina });
  });
}
