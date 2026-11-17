"use client";

import { useActionState } from "react";
import { entrar, type EstadoEntrar } from "@/app/_acoes/acesso";
import { Button, Campo, Input } from "@/components/ui";

export function FormEntrar() {
  const [estado, acao, enviando] = useActionState<EstadoEntrar, FormData>(entrar, { erro: null });
  return (
    <form action={acao} className="flex flex-col gap-4">
      <Campo rotulo="Código da loja" htmlFor="codigo">
        <Input
          id="codigo"
          name="codigo"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={estado.erro ? true : undefined}
          aria-describedby={estado.erro ? "erro-codigo" : undefined}
        />
      </Campo>
      {estado.erro ? (
        <p id="erro-codigo" role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro">
          {estado.erro}
        </p>
      ) : null}
      <Button type="submit" variant="primary" size="lg" disabled={enviando}>
        {enviando ? "Conferindo…" : "Entrar"}
      </Button>
      <p className="text-xs text-mudo">Este aparelho fica liberado por 1 ano.</p>
    </form>
  );
}
