import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type PillTipo = "default" | "atencao" | "erro" | "mudo" | "brasa" | "ok" | "tele";

const tipos: Record<PillTipo, string> = {
  default: "bg-campo-suave text-campo",
  atencao: "bg-atencao-suave text-atencao",
  erro: "bg-erro-suave text-erro",
  mudo: "bg-fundo text-mudo",
  brasa: "bg-brasa-suave text-brasa",
  ok: "bg-ok-suave text-ok",
  /** Selo forte para pedido de tele (entrega). */
  tele: "bg-brasa text-campo-tinta uppercase tracking-wider",
};

export function Pill({ tipo = "default", children, className }: { tipo?: PillTipo; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold",
        tipos[tipo],
        className,
      )}
    >
      {children}
    </span>
  );
}
