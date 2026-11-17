"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

type Acao = { rotulo: string; onClick: () => void };
type ToastItem = { id: number; texto: string; tipo: "normal" | "erro"; acao?: Acao };
type MostrarToast = (texto: string, opcoes?: { tipo?: "normal" | "erro"; acao?: Acao }) => void;

const ToastContext = createContext<MostrarToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ToastItem[]>([]);
  const proximo = useRef(1);

  const remover = useCallback((id: number) => setItens((l) => l.filter((t) => t.id !== id)), []);

  const mostrar = useCallback<MostrarToast>(
    (texto, opcoes) => {
      const id = proximo.current++;
      setItens((l) => [...l.slice(-3), { id, texto, tipo: opcoes?.tipo ?? "normal", acao: opcoes?.acao }]);
      window.setTimeout(() => remover(id), opcoes?.acao ? 9000 : 3500);
    },
    [remover],
  );

  const valor = useMemo(() => mostrar, [mostrar]);

  return (
    <ToastContext value={valor}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 left-4 z-70 flex w-[min(520px,calc(100%-32px))] flex-col items-start gap-2"
      >
        {itens.map((t) => (
          <div
            key={t.id}
            role={t.tipo === "erro" ? "alert" : "status"}
            className={cx(
              "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold shadow-card",
              t.tipo === "erro" ? "bg-erro text-white" : "bg-tinta text-fundo",
            )}
          >
            <span>{t.texto}</span>
            {t.acao ? (
              <button
                type="button"
                className="min-h-9 rounded-md border border-current px-2 font-semibold cursor-pointer"
                onClick={() => {
                  t.acao?.onClick();
                  remover(t.id);
                }}
              >
                {t.acao.rotulo}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): MostrarToast {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa de <ToastProvider>");
  return ctx;
}
