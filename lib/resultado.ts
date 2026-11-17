/** Resposta padrão das Server Actions (erros já em português para mostrar na tela). */
export type Resultado<T = null> = { ok: true; dados: T } | { ok: false; erro: string };

export function ok<T>(dados: T): Resultado<T> {
  return { ok: true, dados };
}

export function falha(erro: string): Resultado<never> {
  return { ok: false, erro };
}
