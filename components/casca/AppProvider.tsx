"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, ToastProvider } from "@/components/ui";
import { NovoPedidoDrawer, type AberturaPedido } from "@/components/pedidos/NovoPedidoDrawer";
import type { DadosDia } from "@/lib/db/tipos";
import { formatarDia, hoje } from "@/lib/dominio/dia";
import { pedidosAtivos } from "@/lib/dominio/pedidos";
import { useDadosDoDia, type EstadoDados } from "@/lib/hooks/useDadosDoDia";
import { useDia } from "@/lib/hooks/useDia";
import { Abas } from "./Abas";
import { Cabecalho } from "./Cabecalho";
import { FaixaEstoque, type ItemFaixa } from "./FaixaEstoque";
import { StatusAtualizacao } from "./StatusAtualizacao";

type Usuario = { id: string; nome: string };

type AppContexto = EstadoDados & {
  usuario: Usuario;
  dia: string;
  setDia: (dia: string) => void;
  /** Abre a gaveta para criar (com valores iniciais opcionais) ou editar um pedido. */
  abrirPedido: (abertura?: AberturaPedido) => void;
};

const Contexto = createContext<AppContexto | null>(null);

export function useApp(): AppContexto {
  const c = useContext(Contexto);
  if (!c) throw new Error("useApp precisa de <AppProvider>");
  return c;
}

/** Faixa de estoque: produtos ativos com estoque definido no dia, na ordem do cardápio. */
function itensFaixa(dados: DadosDia | null): ItemFaixa[] {
  if (!dados) return [];
  const porProduto = new Map(dados.estoque.map((e) => [e.produto_id, e]));
  return dados.produtos
    .filter((p) => porProduto.has(p.id) && (p.ativo || (porProduto.get(p.id)?.vendido ?? 0) > 0))
    .map((p) => {
      const e = porProduto.get(p.id)!;
      return { produtoId: p.id, nome: p.nome, unidade: p.unidade, preparado: e.preparado, restante: e.restante };
    });
}

export function AppProvider({
  usuario,
  acessoLivre,
  children,
}: {
  usuario: Usuario;
  acessoLivre: boolean;
  children: ReactNode;
}) {
  const [dia, setDia] = useDia();
  const estado = useDadosDoDia(dia);
  const [abertura, setAbertura] = useState<AberturaPedido | null>(null);

  const abrirPedido = useCallback((a?: AberturaPedido) => setAbertura(a ?? { modo: "novo" }), []);

  // Atalho de teclado "N" para novo pedido (fora de campos de texto).
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "n" && e.key !== "N") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target as HTMLElement | null;
      if (alvo && (alvo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName))) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      abrirPedido();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abrirPedido]);

  const valor = useMemo<AppContexto>(
    () => ({ ...estado, usuario, dia, setDia, abrirPedido }),
    [estado, usuario, dia, setDia, abrirPedido],
  );

  const ativos = estado.dados ? pedidosAtivos(estado.dados.pedidos).length : null;
  const naoEhHoje = dia !== hoje();

  return (
    <ToastProvider>
      <Contexto value={valor}>
        <header className="z-20 border-b border-linha bg-superficie sm:sticky sm:top-0">
          <Cabecalho
            usuarioNome={usuario.nome}
            dia={dia}
            onMudarDia={setDia}
            onNovoPedido={() => abrirPedido()}
            atalhos={estado.dados?.datasComPedidos ?? []}
          />
          <Abas dia={dia} ativos={ativos} />
          <FaixaEstoque itens={itensFaixa(estado.dados)} carregando={estado.carregando} />
        </header>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-3 text-[13px] sm:px-5">
          {naoEhHoje ? (
            <p className="rounded-md bg-campo-suave px-2 py-1 font-semibold text-campo">
              Você está vendo o {formatarDia(dia)}
            </p>
          ) : null}
          <StatusAtualizacao
            atualizadoEm={estado.atualizadoEm}
            semConexao={estado.semConexao}
            onAtualizar={estado.recarregar}
          />
        </div>

        <main className="px-4 pb-28 pt-3 sm:px-5">{children}</main>

        {acessoLivre ? (
          <p className="px-5 pb-4 text-xs text-atencao">Acesso livre: LOJA_CODIGO está vazio. Use só em desenvolvimento.</p>
        ) : null}

        {/* Botão flutuante no celular */}
        <Button
          variant="primary"
          size="lg"
          onClick={() => abrirPedido()}
          className="fixed bottom-4 right-4 z-30 shadow-card sm:hidden"
          style={{ marginBottom: "env(safe-area-inset-bottom)" }}
        >
          + Novo pedido
        </Button>

        <NovoPedidoDrawer
          abertura={abertura}
          onFechar={() => setAbertura(null)}
          diaCabecalho={dia}
          dadosCabecalho={estado.dados}
          onSalvou={estado.recarregar}
        />
      </Contexto>
    </ToastProvider>
  );
}
