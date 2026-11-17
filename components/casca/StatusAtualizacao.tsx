"use client";

import { useEffect, useState } from "react";

/** "Atualizado há X s" + botão Atualizar; aviso quando a consulta falha. */
export function StatusAtualizacao({
  atualizadoEm,
  semConexao,
  onAtualizar,
}: {
  atualizadoEm: number | null;
  semConexao: boolean;
  onAtualizar: () => Promise<void>;
}) {
  const [agora, setAgora] = useState(() => Date.now());
  const [atualizando, setAtualizando] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setAgora(Date.now());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const segundos = atualizadoEm ? Math.max(0, Math.round((agora - atualizadoEm) / 1000)) : null;
  const texto =
    segundos === null
      ? "Carregando…"
      : segundos < 60
        ? `Atualizado há ${segundos} s`
        : `Atualizado há ${Math.floor(segundos / 60)} min`;

  return (
    <div className="ml-auto flex items-center gap-2 text-mudo">
      {semConexao ? (
        <span role="status" className="rounded-md bg-atencao-suave px-2 py-1 font-semibold text-atencao">
          Sem conexão, os dados podem estar desatualizados
        </span>
      ) : (
        <span aria-live="off">{texto}</span>
      )}
      <button
        type="button"
        disabled={atualizando}
        onClick={async () => {
          setAtualizando(true);
          await onAtualizar();
          setAtualizando(false);
        }}
        className="min-h-11 sm:min-h-8 rounded-md border border-linha bg-superficie px-2.5 font-semibold text-tinta hover:border-mudo disabled:opacity-50 cursor-pointer"
      >
        {atualizando ? "Atualizando…" : "Atualizar"}
      </button>
    </div>
  );
}
