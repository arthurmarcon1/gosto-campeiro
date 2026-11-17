"use client";

import { cx } from "@/lib/cx";

function arredondar(n: number) {
  return Math.round(n * 100) / 100;
}

/** − valor + com passo configurável. */
export function Stepper({
  valor,
  onChange,
  passo = 1,
  min = 0,
  podeAumentar = true,
  rotulo,
  formatar = (n) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 }),
  className,
}: {
  valor: number;
  onChange: (v: number) => void;
  passo?: number;
  min?: number;
  podeAumentar?: boolean;
  rotulo: string;
  formatar?: (n: number) => string;
  className?: string;
}) {
  const btn =
    "size-11 sm:size-9 rounded-lg border border-linha bg-superficie text-lg font-bold cursor-pointer " +
    "disabled:opacity-35 disabled:cursor-not-allowed hover:border-mudo";
  return (
    <div className={cx("flex items-center gap-1.5", className)}>
      <button
        type="button"
        className={btn}
        aria-label={`Menos ${rotulo}`}
        disabled={valor <= min}
        onClick={() => onChange(Math.max(min, arredondar(valor - passo)))}
      >
        −
      </button>
      <span className="min-w-8 text-center font-display text-[22px] leading-none tabular" aria-live="polite">
        {formatar(valor)}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`Mais ${rotulo}`}
        disabled={!podeAumentar}
        onClick={() => onChange(arredondar(valor + passo))}
      >
        +
      </button>
    </div>
  );
}
