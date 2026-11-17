"use client";

import { useId, type ReactNode } from "react";
import { useSobreposicao } from "./sobreposicao";

/** Gaveta lateral no computador, tela cheia no celular. Rodapé fixo para o botão de salvar. */
export function Drawer({
  aberto,
  onFechar,
  titulo,
  children,
  rodape,
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: ReactNode;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  const id = useId();
  const ref = useSobreposicao<HTMLElement>(aberto, onFechar);
  if (!aberto) return null;
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40" onMouseDown={onFechar} aria-hidden="true" />
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className="anim-gaveta fixed inset-0 z-41 flex flex-col bg-superficie sm:left-auto sm:w-[min(560px,100%)] sm:shadow-[-8px_0_30px_rgb(0_0_0/0.18)]"
        style={{ height: "100dvh" }}
      >
        <div className="flex items-center justify-between border-b border-linha px-4.5 py-3">
          <h2 id={id} className="text-[26px] uppercase leading-none">
            {titulo}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar"
            className="grid size-11 place-items-center rounded-md text-[26px] leading-none text-mudo hover:text-tinta cursor-pointer"
          >
            ×
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4.5 py-4">{children}</div>
        {rodape ? (
          <div className="flex flex-col gap-2 border-t border-linha px-4.5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            {rodape}
          </div>
        ) : null}
      </aside>
    </>
  );
}
