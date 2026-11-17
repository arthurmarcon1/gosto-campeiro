import { linhasEncomendas } from "@/lib/db/consultas";
import { hoje, proximosDomingos } from "@/lib/dominio/dia";
import { agruparEncomendas } from "@/lib/dominio/encomendas";
import { responder } from "@/lib/rota";

/** Próximos domingos (e outras datas com pedido): encomendado × base de produção. */
export async function GET() {
  return responder(async () => {
    const linhas = await linhasEncomendas(hoje());
    return { dias: agruparEncomendas(linhas, proximosDomingos(4)) };
  });
}
