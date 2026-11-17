const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** R$ 1.234,56 (o Intl usa espaço não separável; trocamos por espaço comum para copiar/colar). */
export function formatarBRL(valor: number): string {
  return brl.format(Number.isFinite(valor) ? valor : 0).replace(/ /g, " ");
}

/**
 * Lê valores digitados no padrão brasileiro: "12,50", "1.234,56", "R$ 10", "10.5".
 * Devolve null quando não dá para entender.
 */
export function lerValor(texto: string | number | null | undefined): number | null {
  if (typeof texto === "number") return Number.isFinite(texto) ? texto : null;
  if (texto == null) return null;
  let s = String(texto).replace(/R\$/gi, "").replace(/\s/g, "").trim();
  if (s === "") return null;
  if (s.includes(",")) {
    // vírgula é decimal; pontos são milhar
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.234" sem vírgula: ponto de milhar
    s = s.replace(/\./g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Arredonda para centavos (evita 0,1 + 0,2). */
export function centavos(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Valor para mostrar num campo editável: 10 → "10,00". */
export function valorParaCampo(valor: number | null | undefined): string {
  if (valor == null) return "";
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
}
