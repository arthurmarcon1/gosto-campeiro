"use client";

import { useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/ui";
import { diaDeVendaPadrao } from "@/lib/dominio/dia";
import { Abas } from "./Abas";
import { Cabecalho } from "./Cabecalho";
import { FaixaEstoque } from "./FaixaEstoque";

// Dados falsos só para conferir o visual (Prompt 1).
const FAIXA = [
  { produtoId: "1", nome: "Frango assado", unidade: "un" as const, preparado: 40, restante: 22 },
  { produtoId: "2", nome: "Risoto (prato)", unidade: "un" as const, preparado: 120, restante: 12 },
  { produtoId: "3", nome: "Costela desossada", unidade: "kg" as const, preparado: 20, restante: 0 },
];

export function CascaDemo({
  children,
  usuario,
  acessoLivre,
}: {
  children: ReactNode;
  usuario: { id: string; nome: string };
  acessoLivre: boolean;
}) {
  const [dia, setDia] = useState(diaDeVendaPadrao());
  return (
    <ToastProvider>
      <header className="sticky top-0 z-20 border-b border-linha bg-superficie">
        <Cabecalho usuarioNome={usuario.nome} dia={dia} onMudarDia={setDia} onNovoPedido={() => {}} atalhos={[]} />
        <Abas dia={dia} ativos={12} />
        <FaixaEstoque itens={FAIXA} />
      </header>
      <main className="px-4 pb-24 pt-4 sm:px-5">{children}</main>
      {acessoLivre ? (
        <p className="px-5 pb-4 text-xs text-atencao">Acesso livre: LOJA_CODIGO está vazio. Use só em desenvolvimento.</p>
      ) : null}
    </ToastProvider>
  );
}
