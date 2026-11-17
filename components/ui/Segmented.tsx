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
  rolavel = false,
}: {
  opcoes: ReadonlyArray<Opcao<T>>;
  valor: T;
  onChange: (v: T) => void;
  rotulo?: string;
  className?: string;
  /** Uma linha só, com rolagem lateral (celular). */
  rolavel?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={rotulo}
      className={cx("flex gap-1.5", rolavel ? "flex-nowrap overflow-x-auto" : "flex-wrap", className)}
    >
      {opcoes.map((o) => {
        const on = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.valor)}
            className={cx(
              "min-h-11 sm:min-h-9 flex-none rounded-lg border px-3 text-sm font-semibold cursor-pointer whitespace-nowrap",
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
