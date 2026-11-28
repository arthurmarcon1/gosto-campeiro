"use client";

import { useEffect, useRef } from "react";

/**
 * Comportamento comum de Modal e Drawer: Esc fecha, trava a rolagem do fundo,
 * põe o foco no primeiro campo e devolve o foco ao sair.
 */
export function useSobreposicao<T extends HTMLElement>(aberto: boolean, onFechar: () => void, focarPrimeiro = true) {
  const ref = useRef<T>(null);
  const fecharRef = useRef(onFechar);
  useEffect(() => {
    fecharRef.current = onFechar;
  });

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Com gaveta + modal abertos, só a camada de cima (a última no DOM) fecha.
      const camadas = document.querySelectorAll('[aria-modal="true"]');
      if (camadas.length && camadas[camadas.length - 1] !== ref.current) return;
      e.stopPropagation();
      fecharRef.current();
    };
    document.addEventListener("keydown", tecla);

    const t = window.setTimeout(() => {
      const el = ref.current;
      if (!el || el.contains(document.activeElement)) return;
      // Primeiro o campo marcado com data-autofocus; senão o primeiro campo; o botão (×) só em último caso.
      // (querySelector com lista de seletores devolve o primeiro na ordem da página, e o × vem antes.)
      const alvo = focarPrimeiro
        ? (el.querySelector<HTMLElement>("[data-autofocus]") ??
          el.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea") ??
          el.querySelector<HTMLElement>("button"))
        : el;
      alvo?.focus();
    }, 0);

    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, [aberto, focarPrimeiro]);

  return ref;
}
