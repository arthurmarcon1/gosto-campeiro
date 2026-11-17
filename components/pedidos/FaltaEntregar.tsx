import type { LinhaFaltaEntregar } from "@/lib/dominio/pedidos";
import { formatarQuantidade } from "@/lib/dominio/itens";
import { cx } from "@/lib/cx";

/** "Risoto: 120 vendidos · 75 entregues · 45 faltam" — sempre visível no topo do quadro. */
export function FaltaEntregar({ linhas }: { linhas: LinhaFaltaEntregar[] }) {
  if (linhas.length === 0) return null;
  return (
    <section aria-label="Falta entregar" className="mb-3 rounded-lg border border-linha bg-superficie px-3 py-2">
      <h2 className="mb-1 font-sans text-xs font-semibold uppercase tracking-wide text-mudo">Falta entregar</h2>
      <ul className="flex gap-x-5 gap-y-1 overflow-x-auto text-sm sm:flex-wrap">
        {linhas.map((l) => {
          const kg = l.unidade === "kg" ? " kg" : "";
          // "1 entregue", "2 entregues"; com kg fica sempre no plural ("1,5 kg vendidos")
          const pl = (n: number) => (kg || n !== 1 ? "s" : "");
          return (
            <li key={l.produtoId} className="flex-none whitespace-nowrap">
              <span className="font-semibold">{l.nome}:</span>{" "}
              <span className="hidden text-mudo sm:inline tabular">
                {formatarQuantidade(l.vendido)}
                {kg} vendido{pl(l.vendido)} · {formatarQuantidade(l.entregue)}
                {kg} entregue{pl(l.entregue)} ·{" "}
              </span>
              <b className={cx("tabular", l.falta > 0 ? "text-brasa" : "text-ok")}>
                {l.falta > 0 ? `${formatarQuantidade(l.falta)}${kg} ${l.falta === 1 && !kg ? "falta" : "faltam"}` : "tudo entregue"}
              </b>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
