"use client";

import { cx } from "@/lib/cx";

export type Opcao<T extends string> = { valor: T; rotulo: string };

/** Botões segmentados: um só fica marcado (aria-pressed). */
export function Segmented<T extends string>({
  opcoes,
  valor,
  onChange,
  rotulo,
  className,
}: {
  opcoes: ReadonlyArray<Opcao<T>>;
  valor: T;
  onChange: (v: T) => void;
  rotulo?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={rotulo} className={cx("flex flex-wrap gap-1.5", className)}>
      {opcoes.map((o) => {
        const on = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.valor)}
            className={cx(
              "min-h-11 sm:min-h-9 rounded-lg border px-3 text-sm font-semibold cursor-pointer",
              on ? "bg-campo border-campo text-campo-tinta" : "bg-fundo border-linha text-tinta hover:border-mudo",
            )}
          >
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}
