/**
 * Telefone guardado só com dígitos, com DDD e sem o 55 do país.
 * Ex.: "+55 (55) 99999-0001" → "55999990001".
 */
export function normalizarTelefone(texto: string | null | undefined): string {
  let d = String(texto ?? "").replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  // "0" de operadora/interurbano na frente: 055 99999-0001
  if ((d.length === 11 || d.length === 12) && d.startsWith("0")) d = d.slice(1);
  return d;
}

/** 10 dígitos (fixo) ou 11 (celular), já normalizado. */
export function telefoneValido(texto: string | null | undefined): boolean {
  const d = normalizarTelefone(texto);
  return d.length === 10 || d.length === 11;
}

/** "(55) 99999-0001" ou "(55) 3251-0001". Devolve o que der se estiver incompleto. */
export function formatarTelefone(texto: string | null | undefined): string {
  const d = normalizarTelefone(texto);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

/** Normaliza e devolve null quando não é um telefone completo. */
export function telefoneOuNulo(texto: string | null | undefined): string | null {
  const d = normalizarTelefone(texto);
  return d.length === 10 || d.length === 11 ? d : null;
}

/** O texto digitado parece um telefone (só números, espaços, traço, parênteses e +)? */
export function pareceTelefone(texto: string): boolean {
  const t = texto.trim();
  return t !== "" && /^[\d\s()+.-]+$/.test(t) && /\d{2,}/.test(t);
}
