export type EstadoEstoque = "normal" | "acabando" | "esgotado";

/**
 * Situação de um produto com estoque definido no dia.
 * Esgotado em 0; acabando quando restam ≤ 15% do preparado (mínimo 2).
 */
export function estadoEstoque(restante: number, preparado: number): EstadoEstoque {
  if (restante <= 0) return "esgotado";
  const limite = Math.max(2, preparado * 0.15);
  return restante <= limite ? "acabando" : "normal";
}

/** Fração restante (0 a 1) para a barrinha. */
export function fracaoRestante(restante: number, preparado: number): number {
  if (preparado <= 0) return 0;
  return Math.max(0, Math.min(1, restante / preparado));
}
