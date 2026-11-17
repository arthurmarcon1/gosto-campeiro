"use client";

import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { diaDeVendaPadrao, diaValido } from "@/lib/dominio/dia";

/**
 * Dia de venda selecionado, guardado na URL (?dia=2026-11-22).
 * Padrão: hoje se for domingo; senão, o próximo domingo.
 */
export function useDia(): [string, (dia: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const caminho = usePathname();
  const naUrl = params.get("dia");
  const dia = naUrl && diaValido(naUrl) ? naUrl : diaDeVendaPadrao();

  const mudar = useCallback(
    (novo: string) => {
      if (!diaValido(novo)) return;
      const p = new URLSearchParams(params.toString());
      p.set("dia", novo);
      router.replace(`${caminho}?${p.toString()}`, { scroll: false });
    },
    [params, router, caminho],
  );

  return [dia, mudar];
}
