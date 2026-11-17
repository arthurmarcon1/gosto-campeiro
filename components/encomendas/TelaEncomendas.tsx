"use client";

import Link from "next/link";
import { useApp } from "@/components/casca/AppProvider";
import { buttonClasses } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatarDia } from "@/lib/dominio/dia";
import { formatarBRL } from "@/lib/dominio/dinheiro";
import type { DiaEncomenda } from "@/lib/dominio/encomendas";
import { formatarQuantidade } from "@/lib/dominio/itens";
import { useBuscaJson } from "@/lib/hooks/useBuscaJson";

/** Próximos domingos: o que já foi encomendado × base de produção (5.4). */
export function TelaEncomendas() {
  const { dados, setDia } = useApp();
  // Recarrega ao abrir a aba e sempre que os dados do dia são baixados de novo
  // (algo mudou no dia, ou tocaram em "Atualizar").
  const { dados: resposta, erro } = useBuscaJson<{ dias: DiaEncomenda[] }>("/api/encomendas", dados);
  const dias = resposta?.dias ?? null;

  if (!dias) return <p className="text-mudo">{erro ? "Não foi possível carregar as encomendas." : "Carregando…"}</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-[65ch] text-sm text-mudo">
        O que já está vendido para os próximos dias, para planejar a produção. Toque no dia para abrir o quadro.
      </p>

      {dias.map((d) => (
        <section key={d.dia} className="rounded-lg border border-linha bg-superficie p-4">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <Link
              href={`/pedidos?dia=${d.dia}`}
              onClick={() => setDia(d.dia)}
              className="inline-flex min-h-11 items-center font-display text-[22px] font-bold uppercase text-campo underline-offset-4 hover:underline"
            >
              {formatarDia(d.dia)}
            </Link>
            <span className="text-sm text-mudo">
              <b className="text-tinta tabular">{d.pedidos}</b> {d.pedidos === 1 ? "pedido" : "pedidos"} ·{" "}
              <b className="text-tinta tabular">{formatarBRL(d.total)}</b>
            </span>
          </div>

          {d.semBase.length > 0 ? (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg bg-atencao-suave px-3 py-2 text-sm text-atencao">
              <span className="flex-[1_1_220px]">
                Defina a base de produção do {formatarDia(d.dia)}: {d.semBase.join(", ")} sem estoque definido.
              </span>
              <Link href={`/estoque?dia=${d.dia}`} className={buttonClasses("default", "sm")}>
                Abrir Estoque nesse dia
              </Link>
            </div>
          ) : null}

          {d.produtos.length === 0 ? (
            <p className="text-sm text-mudo">Nada encomendado nem base definida ainda.</p>
          ) : (
            <div className="-mx-4 overflow-x-auto px-4">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-mudo">
                    <th className="border-b border-linha px-2 py-1.5 font-semibold">Produto</th>
                    <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Já encomendado</th>
                    <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Base de produção</th>
                    <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Ainda disponível</th>
                  </tr>
                </thead>
                <tbody>
                  {d.produtos.map((p) => {
                    const kg = p.unidade === "kg" ? " kg" : "";
                    return (
                      <tr key={p.produtoId} className="border-b border-linha last:border-0">
                        <td className="px-2 py-2 font-semibold">{p.nome}</td>
                        <td className="px-2 py-2 text-right tabular">
                          {formatarQuantidade(p.encomendado)}
                          {kg}
                        </td>
                        <td className={cx("px-2 py-2 text-right tabular", p.base === null && "text-atencao")}>
                          {p.base === null ? "não definida" : `${formatarQuantidade(p.base)}${kg}`}
                        </td>
                        <td
                          className={cx(
                            "px-2 py-2 text-right font-semibold tabular",
                            p.disponivel !== null && p.disponivel <= 0 && "text-erro",
                          )}
                        >
                          {p.disponivel === null ? "—" : `${formatarQuantidade(p.disponivel)}${kg}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
