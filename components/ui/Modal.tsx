"use client";

import { useId, type ReactNode } from "react";
import { useSobreposicao } from "./sobreposicao";

export function Modal({
  aberto,
  onFechar,
  titulo,
  children,
  acoes,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: ReactNode;
  children?: ReactNode;
  acoes?: ReactNode;
}) {
  const id = useId();
  const ref = useSobreposicao<HTMLDivElement>(aberto, onFechar);
  if (!aberto) return null;
  return (
    <div
      className="fixed inset-0 z-60 grid place-items-center bg-black/45 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-lg bg-superficie p-4.5 shadow-card"
      >
        <h2 id={id} className="text-2xl uppercase">
          {titulo}
        </h2>
        {children ? <div className="flex flex-col gap-3">{children}</div> : null}
        {acoes ? <div className="flex flex-wrap justify-end gap-2">{acoes}</div> : null}
      </div>
    </div>
  );
}
