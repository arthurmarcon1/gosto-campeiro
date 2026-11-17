"use client";

import { useState } from "react";
import { Stepper } from "@/components/ui";
import type { Produto } from "@/lib/db/tipos";
import { cx } from "@/lib/cx";
import { formatarBRL, lerValor } from "@/lib/dominio/dinheiro";
import { formatarQuantidade, passoDe, podeAumentar, situacaoItem, sufixoUnidade } from "@/lib/dominio/itens";

export type Quantidades = Record<string, number>;

/** Agrupa os produtos por categoria, mantendo a ordem do cardápio. */
function agrupar(produtos: Produto[]): Array<[string, Produto[]]> {
  const grupos = new Map<string, Produto[]>();
  for (const p of produtos) {
    const c = p.categoria ?? "Outros";
    grupos.set(c, [...(grupos.get(c) ?? []), p]);
  }
  return [...grupos.entries()];
}

/** Grade de itens com − / +, situação do estoque e peso digitável para kg. */
export function GradeItens({
  produtos,
  quantidades,
  restante,
  onMudar,
}: {
  produtos: Produto[];
  quantidades: Quantidades;
  /** Restante do produto no dia (null = sem controle), já sem os itens deste pedido ao editar. */
  restante: (produtoId: string) => number | null;
  onMudar: (produtoId: string, quantidade: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {agrupar(produtos).map(([categoria, lista]) => (
        <div key={categoria}>
          <h3 className="mb-1.5 font-sans text-xs font-semibold uppercase tracking-wide text-mudo">{categoria}</h3>
          <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
            {lista.map((p) => (
              <CardItem
                key={p.id}
                produto={p}
                quantidade={quantidades[p.id] ?? 0}
                restante={restante(p.id)}
                onMudar={(q) => onMudar(p.id, q)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function CardItem({
  produto,
  quantidade,
  restante,
  onMudar,
}: {
  produto: Produto;
  quantidade: number;
  restante: number | null;
  onMudar: (q: number) => void;
}) {
  const passo = passoDe(produto.unidade);
  const sit = situacaoItem({ restante, noPedido: quantidade });
  const pode = podeAumentar({ restante, noPedido: quantidade, passo });
  const kg = produto.unidade === "kg";

  let meta: string;
  if (sit.tipo === "sem-controle") meta = "";
  else if (sit.tipo === "esgotado") meta = "esgotado";
  else if (sit.tipo === "passou") meta = `passa ${formatarQuantidade(sit.excesso)}${kg ? " kg" : ""} do estoque`;
  else meta = `restam ${formatarQuantidade(sit.quantidade)}${kg ? " kg" : ""}`;

  return (
    <div
      className={cx(
        "grid grid-cols-[1fr_auto] items-center gap-x-2.5 gap-y-0.5 rounded-lg border px-2.5 py-2",
        sit.tipo === "passou"
          ? "border-erro bg-erro-suave"
          : quantidade > 0
            ? "border-campo bg-campo-suave"
            : "border-linha bg-superficie",
        sit.tipo === "esgotado" && quantidade === 0 && "opacity-55",
      )}
    >
      <div className="min-w-0">
        <div className="text-sm font-semibold leading-tight">{produto.nome}</div>
        <div className="text-xs text-mudo">
          {formatarBRL(produto.preco)}
          {sufixoUnidade(produto.unidade)}
          {meta ? (
            <span className={cx(sit.tipo === "passou" || sit.tipo === "esgotado" ? "font-semibold text-erro" : "")}>
              {" · "}
              {meta}
            </span>
          ) : null}
        </div>
      </div>
      {kg ? (
        <PesoKg rotulo={produto.nome} valor={quantidade} passo={passo} podeAumentar={pode} onMudar={onMudar} />
      ) : (
        <Stepper rotulo={produto.nome} valor={quantidade} passo={passo} podeAumentar={pode} onChange={onMudar} />
      )}
    </div>
  );
}

/** − [peso] + para produtos por kg: anda de 0,5 e aceita digitar (ex.: 1,3). */
function PesoKg({
  rotulo,
  valor,
  passo,
  podeAumentar: pode,
  onMudar,
}: {
  rotulo: string;
  valor: number;
  passo: number;
  podeAumentar: boolean;
  onMudar: (q: number) => void;
}) {
  const [texto, setTexto] = useState<string | null>(null);
  const btn =
    "size-11 sm:size-9 rounded-lg border border-linha bg-superficie text-lg font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed hover:border-mudo";
  const arred = (n: number) => Math.round(n * 100) / 100;
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className={btn}
        aria-label={`Menos ${rotulo}`}
        disabled={valor <= 0}
        onClick={() => onMudar(Math.max(0, arred(valor - passo)))}
      >
        −
      </button>
      <input
        aria-label={`Peso em kg: ${rotulo}`}
        inputMode="decimal"
        value={texto ?? (valor ? formatarQuantidade(valor) : "0")}
        onFocus={(e) => {
          setTexto(valor ? formatarQuantidade(valor) : "");
          e.target.select();
        }}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          const n = lerValor(texto ?? "");
          if (texto !== null) onMudar(n && n > 0 ? arred(n) : 0);
          setTexto(null);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="h-11 w-14 rounded-md border border-linha bg-fundo text-center font-display text-xl tabular sm:h-9"
      />
      <button
        type="button"
        className={btn}
        aria-label={`Mais ${rotulo}`}
        disabled={!pode}
        onClick={() => onMudar(arred(valor + passo))}
      >
        +
      </button>
    </div>
  );
}
