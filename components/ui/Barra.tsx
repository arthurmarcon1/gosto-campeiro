import { cx } from "@/lib/cx";

export type BarraEstado = "normal" | "acabando" | "esgotado";

/** Barrinha de "quanto resta" (0 a 1). */
export function Barra({ fracao, estado = "normal", className }: { fracao: number; estado?: BarraEstado; className?: string }) {
  const pct = Math.max(0, Math.min(1, fracao)) * 100;
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-sm bg-linha", className)} aria-hidden="true">
      <i
        className={cx(
          "block h-full",
          estado === "normal" && "bg-campo",
          estado === "acabando" && "bg-atencao",
          estado === "esgotado" && "bg-erro",
        )}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
