"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Campo, Input } from "@/components/ui";
import type { ClienteComUltimo } from "@/lib/db/tipos";
import { formatarTelefone, pareceTelefone } from "@/lib/dominio/telefone";

/**
 * Campo único "Cliente: nome ou telefone".
 * Letras sugerem clientes pelo nome; números procuram pelo telefone.
 * O outro dado aparece logo abaixo, opcional.
 */
export function BuscaCliente({
  principal,
  outro,
  onPrincipal,
  onOutro,
  onEscolher,
  autoFocus,
}: {
  principal: string;
  outro: string;
  onPrincipal: (v: string) => void;
  onOutro: (v: string) => void;
  onEscolher: (c: ClienteComUltimo) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const [sugestoes, setSugestoes] = useState<ClienteComUltimo[]>([]);
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState<string | null>(null);
  const ultimaBusca = useRef("");
  const ehTelefone = pareceTelefone(principal);

  // Busca com espera de 250 ms entre teclas; só depois que a pessoa digita.
  useEffect(() => {
    if (busca === null) return;
    const termo = busca.trim();
    const minimo = pareceTelefone(termo) ? 4 : 2;
    if (termo.replace(ehTelefoneRegex, "").length < minimo) return;
    const t = window.setTimeout(async () => {
      ultimaBusca.current = termo;
      try {
        const r = await fetch(`/api/clientes?q=${encodeURIComponent(termo)}&limite=6`, { cache: "no-store" });
        if (!r.ok || ultimaBusca.current !== termo) return;
        const { clientes } = (await r.json()) as { clientes: ClienteComUltimo[] };
        setSugestoes(clientes);
        setAberto(clientes.length > 0);
      } catch {
        // sem sugestões quando a rede falha; o lançamento continua
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [busca]);

  const escolher = (c: ClienteComUltimo) => {
    setAberto(false);
    setSugestoes([]);
    setBusca(null);
    onEscolher(c);
  };

  return (
    <div className="flex flex-col gap-3">
      <Campo rotulo="Cliente: nome ou telefone" htmlFor={`${id}-cli`}>
        <div className="relative">
          <Input
            id={`${id}-cli`}
            data-autofocus={autoFocus ? "" : undefined}
            autoComplete="off"
            role="combobox"
            aria-expanded={aberto}
            aria-controls={`${id}-lista`}
            aria-autocomplete="list"
            value={principal}
            placeholder="Maria ou (55) 99999-0001"
            onChange={(e) => {
              onPrincipal(e.target.value);
              setBusca(e.target.value);
              if (e.target.value.trim().length < 2) setAberto(false);
            }}
            onBlur={() => window.setTimeout(() => setAberto(false), 150)}
            onFocus={() => sugestoes.length > 0 && busca !== null && setAberto(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && aberto) {
                e.stopPropagation();
                setAberto(false);
              }
            }}
          />
          {aberto ? (
            <ul
              id={`${id}-lista`}
              role="listbox"
              className="absolute left-0 right-0 top-full z-10 mt-1 max-h-72 overflow-y-auto rounded-lg border border-linha bg-superficie shadow-card"
            >
              {sugestoes.map((c) => (
                <li key={c.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => escolher(c)}
                    className="flex w-full min-h-11 flex-col items-start px-3 py-2 text-left hover:bg-campo-suave cursor-pointer"
                  >
                    <span className="font-semibold">
                      {c.nome}
                      {c.fiado_aberto > 0 ? <span className="ml-2 text-xs font-semibold text-atencao">fiado em aberto</span> : null}
                    </span>
                    <span className="text-xs text-mudo">
                      {[c.telefone ? formatarTelefone(c.telefone) : null, c.endereco].filter(Boolean).join(" · ") || "Sem telefone"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Campo>

      {principal.trim() ? (
        ehTelefone ? (
          <Campo rotulo="Nome" htmlFor={`${id}-nome`}>
            <Input id={`${id}-nome`} value={outro} onChange={(e) => onOutro(e.target.value)} autoComplete="off" />
          </Campo>
        ) : (
          <Campo rotulo="Telefone (opcional)" htmlFor={`${id}-tel`}>
            <Input
              id={`${id}-tel`}
              value={outro}
              onChange={(e) => onOutro(e.target.value)}
              inputMode="tel"
              autoComplete="off"
              placeholder="(55) 99999-0001"
            />
          </Campo>
        )
      ) : null}
    </div>
  );
}

const ehTelefoneRegex = /[\s()+.-]/g;
