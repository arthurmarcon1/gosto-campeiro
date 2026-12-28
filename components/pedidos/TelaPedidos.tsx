"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  apagarPedido,
  cancelarPedido,
  marcarRecebido,
  mudarStatus,
  reativarPedido,
} from "@/app/_acoes/pedidos";
import { useApp } from "@/components/casca/AppProvider";
import { cx } from "@/lib/cx";
import { Button, Input, Modal, Segmented, useToast } from "@/components/ui";
import type { PedidoCompleto, Status } from "@/lib/db/tipos";
import { formatarDiaCurto } from "@/lib/dominio/dia";
import { formatarBRL } from "@/lib/dominio/dinheiro";
import {
  COLUNAS,
  colunaDo,
  estaAtrasado,
  faltaEntregar,
  filtrarPorBusca,
  filtrarPorTipo,
  naoCancelados,
  type FiltroTipo,
  ordenarColuna,
  resumoDoDia,
} from "@/lib/dominio/pedidos";
import { useAgora, useMedia } from "@/lib/hooks/useMedia";
import type { Resultado } from "@/lib/resultado";
import { FaltaEntregar } from "./FaltaEntregar";
import { PedidoCard, type AcoesCard } from "./PedidoCard";

type Confirmacao = { tipo: "cancelar" | "apagar"; pedido: PedidoCompleto } | null;

export function TelaPedidos() {
  const { dia, dados, carregando, recarregar, abrirPedido } = useApp();
  const toast = useToast();
  const largo = useMedia("(min-width: 768px)", true);
  // Arrastar cards entre colunas: só no computador (mouse). No celular/tablet ficam os botões.
  const comMouse = useMedia("(pointer: fine)", false);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Status | null>(null);
  const agora = useAgora(60_000); // "Atrasado" recalcula a cada minuto
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("todos");
  const [confirmacao, setConfirmacao] = useState<Confirmacao>(null);
  // Mudança de status otimista: o card muda na hora; se o servidor recusar, volta.
  const [otimista, setOtimista] = useState<Record<string, Status>>({});
  const [ocupados, setOcupados] = useState<Set<string>>(new Set());

  const pedidos = useMemo(
    () => (dados?.pedidos ?? []).map((p) => (otimista[p.id] ? { ...p, status: otimista[p.id] } : p)),
    [dados, otimista],
  );
  const filtrados = useMemo(
    () => filtrarPorTipo(filtrarPorBusca(pedidos, busca), filtroTipo),
    [pedidos, busca, filtroTipo],
  );
  const contagemTipo = useMemo(() => {
    const ativos = naoCancelados(pedidos);
    return { todos: ativos.length, entrega: filtrarPorTipo(ativos, "entrega").length, retirada: filtrarPorTipo(ativos, "retirada").length };
  }, [pedidos]);
  const porStatus = useMemo(() => {
    const m = new Map<Status, PedidoCompleto[]>();
    for (const p of filtrados) {
      const c = colunaDo(p.status);
      m.set(c, [...(m.get(c) ?? []), p]);
    }
    for (const [s, l] of m) m.set(s, ordenarColuna(l));
    return m;
  }, [filtrados]);
  const resumo = useMemo(() => resumoDoDia(pedidos, agora), [pedidos, agora]);
  const falta = useMemo(() => faltaEntregar(pedidos, dados?.produtos ?? []), [pedidos, dados]);

  // ---- ações (estáveis, para o memo dos cards) ----
  const refs = useRef({ recarregar, toast, dia });
  useEffect(() => {
    refs.current = { recarregar, toast, dia };
  });

  const rodar = useCallback(async (id: string, fn: () => Promise<Resultado>, sucesso?: string) => {
    setOcupados((s) => new Set(s).add(id));
    const r = await fn();
    if (!r.ok) refs.current.toast(r.erro, { tipo: "erro" });
    else if (sucesso) refs.current.toast(sucesso);
    await refs.current.recarregar();
    setOcupados((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });
    return r.ok;
  }, []);

  const acoes = useMemo<AcoesCard>(
    () => ({
      onMudarStatus: (p, para) => {
        setOtimista((o) => ({ ...o, [p.id]: para }));
        void rodar(p.id, () => mudarStatus(p.id, p.status, para)).then(() =>
          setOtimista((o) => {
            const n = { ...o };
            delete n[p.id];
            return n;
          }),
        );
      },
      onEditar: (p) => abrirPedido({ modo: "editar", pedido: p }),
      onRecebi: (p) => void rodar(p.id, () => marcarRecebido(p.id), `Pedido #${p.numero}: recebido ${formatarBRL(p.total)}`),
      onCancelar: (p) => setConfirmacao({ tipo: "cancelar", pedido: p }),
      onReativar: (p) => void rodar(p.id, () => reativarPedido(p.id, refs.current.dia), `Pedido #${p.numero} reativado`),
      onApagar: (p) => setConfirmacao({ tipo: "apagar", pedido: p }),
    }),
    [abrirPedido, rodar],
  );

  const confirmar = async () => {
    if (!confirmacao) return;
    const { tipo, pedido: p } = confirmacao;
    setConfirmacao(null);
    if (tipo === "cancelar") await rodar(p.id, () => cancelarPedido(p.id), `Pedido #${p.numero} cancelado`);
    else await rodar(p.id, () => apagarPedido(p.id), `Pedido #${p.numero} apagado`);
  };

  if (!dados) {
    return <p className="text-mudo">{carregando ? "Carregando pedidos…" : "Não foi possível carregar os pedidos."}</p>;
  }

  const lista = (status: Status) => porStatus.get(status) ?? [];
  const cards = (l: PedidoCompleto[]) =>
    l.map((p) => (
      <PedidoCard key={p.id} pedido={p} atrasado={estaAtrasado(p, agora)} ocupado={ocupados.has(p.id)} acoes={acoes} />
    ));
  const cancelados = lista("cancelado");
  const podeArrastar = largo && comMouse;

  const soltar = (para: Status, id: string) => {
    setSobre(null);
    setArrastando(null);
    const p = pedidos.find((x) => x.id === id);
    if (!p || colunaDo(p.status) === para || p.status === "cancelado" || ocupados.has(p.id)) return;
    acoes.onMudarStatus(p, para);
  };
  const cardsArrastaveis = (l: PedidoCompleto[]) =>
    l.map((p) => {
      const pode = !ocupados.has(p.id);
      return (
        <div
          key={p.id}
          draggable={pode}
          title={pode ? "Arraste para outra coluna" : undefined}
          onDragStart={(e) => {
            e.dataTransfer.setData("text/plain", p.id);
            e.dataTransfer.effectAllowed = "move";
            setArrastando(p.id);
          }}
          onDragEnd={() => {
            setArrastando(null);
            setSobre(null);
          }}
          className={cx(pode && "cursor-grab active:cursor-grabbing", arrastando === p.id && "opacity-40")}
        >
          <PedidoCard pedido={p} atrasado={estaAtrasado(p, agora)} ocupado={ocupados.has(p.id)} acoes={acoes} />
        </div>
      );
    });

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, telefone ou #número"
          aria-label="Buscar pedido"
          className="max-w-sm flex-[1_1_220px] bg-superficie"
        />
        <Segmented
          rotulo="Filtrar por tele ou retirada"
          valor={filtroTipo}
          onChange={setFiltroTipo}
          opcoes={[
            { valor: "todos", rotulo: `Todos (${contagemTipo.todos})` },
            { valor: "entrega", rotulo: `Tele (${contagemTipo.entrega})` },
            { valor: "retirada", rotulo: `Retirada (${contagemTipo.retirada})` },
          ]}
        />
        <p className="text-sm text-mudo">
          <b className="text-tinta tabular">{resumo.pedidos}</b> {resumo.pedidos === 1 ? "pedido" : "pedidos"} em{" "}
          {formatarDiaCurto(dia)} · <b className="text-tinta tabular">{formatarBRL(resumo.total)}</b>
          {resumo.atrasados > 0 ? (
            <>
              {" · "}
              <b className="text-erro">
                {resumo.atrasados} {resumo.atrasados === 1 ? "atrasado" : "atrasados"}
              </b>
            </>
          ) : null}
        </p>
      </div>

      <FaltaEntregar linhas={falta} />

      {pedidos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-linha p-6 text-center text-mudo">
          <p className="mb-3">Nenhum pedido neste dia ainda.</p>
          <Button variant="primary" onClick={() => abrirPedido()}>
            + Novo pedido
          </Button>
        </div>
      ) : largo ? (
        <div className="grid grid-cols-2 items-start gap-3.5">
          {COLUNAS.map((c) => (
            <Coluna
              key={c.status}
              titulo={c.rotulo}
              total={lista(c.status).length}
              destacada={podeArrastar && sobre === c.status}
              alvo={
                podeArrastar && arrastando
                  ? {
                      onDragOver: (e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (sobre !== c.status) setSobre(c.status);
                      },
                      onDragLeave: (e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSobre(null);
                      },
                      onDrop: (e) => {
                        e.preventDefault();
                        soltar(c.status, e.dataTransfer.getData("text/plain") || arrastando);
                      },
                    }
                  : undefined
              }
            >
              {podeArrastar ? cardsArrastaveis(lista(c.status)) : cards(lista(c.status))}
            </Coluna>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <Coluna titulo="Novos" total={lista("novo").length}>
            {cards(lista("novo"))}
          </Coluna>
          <Recolhido titulo={`Finalizados (${lista("finalizado").length})`}>{cards(lista("finalizado"))}</Recolhido>
        </div>
      )}

      {cancelados.length > 0 ? (
        <Recolhido titulo={`Cancelados (${cancelados.length})`}>{cards(cancelados)}</Recolhido>
      ) : null}

      <Modal
        aberto={confirmacao !== null}
        onFechar={() => setConfirmacao(null)}
        titulo={
          confirmacao?.tipo === "apagar"
            ? `Apagar de vez o pedido #${confirmacao.pedido.numero}?`
            : `Cancelar pedido #${confirmacao?.pedido.numero ?? ""}?`
        }
        acoes={
          <>
            <Button onClick={() => setConfirmacao(null)}>Voltar</Button>
            <Button variant="danger" onClick={confirmar} data-autofocus="">
              {confirmacao?.tipo === "apagar" ? "Apagar de vez" : "Cancelar pedido"}
            </Button>
          </>
        }
      >
        <p>
          {confirmacao?.tipo === "apagar"
            ? "O pedido some do sistema e não dá para desfazer."
            : `${confirmacao?.pedido.cliente_nome ?? ""}: os itens voltam para o estoque do dia.`}
        </p>
      </Modal>
    </>
  );
}

function Coluna({
  titulo,
  total,
  destacada = false,
  alvo,
  children,
}: {
  titulo: string;
  total: number;
  destacada?: boolean;
  alvo?: Pick<React.HTMLAttributes<HTMLElement>, "onDragOver" | "onDragLeave" | "onDrop">;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      {...alvo}
      className={cx(
        "flex min-h-28 flex-col gap-2.5 rounded-lg bg-linha/35 p-2.5 outline-2 outline-offset-2 outline-transparent transition-colors",
        destacada && "bg-campo/10 outline-campo",
      )}
    >
      <h2 className="flex items-baseline justify-between px-1 text-xl uppercase">
        {titulo}
        <span className="font-display text-xl text-mudo tabular">{total}</span>
      </h2>
      {total === 0 ? (
        <p className="px-1 py-2.5 text-[13px] text-mudo">Nenhum pedido aqui.</p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">{children}</div>
      )}
    </section>
  );
}

function Recolhido({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="mt-4">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-mudo">{titulo}</summary>
      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(260px,1fr))]">{children}</div>
    </details>
  );
}
