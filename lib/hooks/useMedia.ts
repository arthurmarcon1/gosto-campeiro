"use client";

import { useSyncExternalStore } from "react";

/** true quando a media query casa (ex.: "(min-width: 768px)"). No servidor, `padrao`. */
export function useMedia(query: string, padrao = false): boolean {
  return useSyncExternalStore(
    (avisar) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => window.matchMedia(query).matches,
    () => padrao,
  );
}

/** Hora atual que muda a cada `ms` (ex.: recalcular "Atrasado" a cada minuto). */
export function useAgora(ms: number): Date {
  return useSyncExternalStore(
    (avisar) => {
      const t = window.setInterval(avisar, ms);
      return () => window.clearInterval(t);
    },
    () => relogio(ms),
    () => relogio(ms),
  );
}

// Mesmo objeto Date dentro da mesma janela de `ms` (useSyncExternalStore exige valor estável).
const cache = new Map<number, Date>();
function relogio(ms: number): Date {
  const fatia = Math.floor(Date.now() / ms) * ms;
  const atual = cache.get(ms);
  if (atual && atual.getTime() === fatia) return atual;
  const novo = new Date(fatia);
  cache.set(ms, novo);
  return novo;
}
