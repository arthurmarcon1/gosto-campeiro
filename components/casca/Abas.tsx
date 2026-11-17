"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";

const ABAS = [
  { href: "/pedidos", rotulo: "Pedidos" },
  { href: "/encomendas", rotulo: "Encomendas" },
  { href: "/estoque", rotulo: "Estoque" },
  { href: "/clientes", rotulo: "Clientes" },
  { href: "/fechamento", rotulo: "Fechamento" },
] as const;

export function Abas({ dia, ativos }: { dia: string; ativos: number | null }) {
  const caminho = usePathname();
  return (
    <nav aria-label="Seções" className="flex gap-1 overflow-x-auto px-4 sm:px-5">
      {ABAS.map((a) => {
        const on = caminho === a.href || caminho.startsWith(a.href + "/");
        return (
          <Link
            key={a.href}
            href={`${a.href}?dia=${dia}`}
            aria-current={on ? "page" : undefined}
            className={cx(
              "flex min-h-11 items-center whitespace-nowrap border-b-3 px-3 font-semibold",
              on ? "border-campo text-tinta" : "border-transparent text-mudo hover:text-tinta",
            )}
          >
            {a.rotulo}
            {a.href === "/pedidos" && ativos !== null ? (
              <span className="ml-1 rounded-md bg-fundo px-1.5 text-xs text-mudo tabular">{ativos}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
