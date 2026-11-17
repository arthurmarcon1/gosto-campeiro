import { Barra } from "@/components/ui";
import { cx } from "@/lib/cx";
import { estadoEstoque, fracaoRestante } from "@/lib/dominio/estoque";
import { formatarQuantidade } from "@/lib/dominio/itens";

export type ItemFaixa = { produtoId: string; nome: string; unidade: "un" | "kg"; preparado: number; restante: number };

/** Um bloco por produto com estoque definido no dia: nome, "restam X de Y", barrinha. */
export function FaixaEstoque({ itens, carregando }: { itens: ItemFaixa[]; carregando?: boolean }) {
  return (
    <div
      aria-label="Estoque do dia"
      className="flex gap-2 overflow-x-auto border-t border-linha bg-fundo px-4 py-2.5 sm:px-5"
    >
      {itens.length === 0 ? (
        <p className="py-1 text-[13px] text-mudo">
          {carregando ? "Carregando estoque…" : "Sem estoque definido para este dia. Defina na aba Estoque."}
        </p>
      ) : (
        itens.map((i) => {
          const estado = estadoEstoque(i.restante, i.preparado);
          return (
            <div
              key={i.produtoId}
              className={cx(
                "min-w-36 flex-none rounded-lg border bg-superficie px-2.5 py-1.5",
                estado === "normal" && "border-linha",
                estado === "acabando" && "border-atencao",
                estado === "esgotado" && "border-erro bg-erro-suave",
              )}
            >
              <b className="block max-w-44 truncate text-[13px] font-semibold">{i.nome}</b>
              <div className="flex items-baseline justify-between gap-2 text-xs text-mudo">
                <span
                  className={cx(
                    "font-display text-xl leading-tight tabular",
                    estado === "normal" && "text-tinta",
                    estado === "acabando" && "text-atencao",
                    estado === "esgotado" && "text-erro",
                  )}
                >
                  {estado === "esgotado" ? "Esgotado" : `restam ${formatarQuantidade(i.restante)}`}
                </span>
                <span className="tabular">
                  de {formatarQuantidade(i.preparado)}
                  {i.unidade === "kg" ? " kg" : ""}
                </span>
              </div>
              <Barra fracao={fracaoRestante(i.restante, i.preparado)} estado={estado} className="mt-1" />
            </div>
          );
        })
      )}
    </div>
  );
}
