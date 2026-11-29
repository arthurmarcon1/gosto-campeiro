"use client";

import { memo, useState } from "react";
import { Button, Pill, buttonClasses } from "@/components/ui";
import type { Canal, PedidoCompleto, Status } from "@/lib/db/tipos";
import { cx } from "@/lib/cx";
import { formatarBRL } from "@/lib/dominio/dinheiro";
import { linhaItem } from "@/lib/dominio/itens";
import { NOME_PAGAMENTO, linkWhatsApp, mensagemConfirmacao } from "@/lib/dominio/mensagens";
import { proximoStatus, rotuloAvancar, statusAnterior } from "@/lib/dominio/pedidos";
import { formatarTelefone } from "@/lib/dominio/telefone";

const NOME_CANAL: Record<Canal, string> = {
  whatsapp: "WhatsApp",
  ligacao: "Ligação",
  instagram: "Instagram",
  balcao: "Balcão",
};

const FAIXA: Record<Status, string> = {
  novo: "border-l-brasa",
  preparo: "border-l-campo",
  pronto: "border-l-ok",
  finalizado: "border-l-linha opacity-85",
  cancelado: "border-l-erro opacity-70",
};

export type AcoesCard = {
  onMudarStatus: (p: PedidoCompleto, para: Status) => void;
  onEditar: (p: PedidoCompleto) => void;
  onRecebi: (p: PedidoCompleto) => void;
  onCancelar: (p: PedidoCompleto) => void;
  onReativar: (p: PedidoCompleto) => void;
  onApagar: (p: PedidoCompleto) => void;
};

/** Card compacto de pedido (pensado para 80 num domingo). */
export const PedidoCard = memo(function PedidoCard({
  pedido: p,
  atrasado,
  ocupado,
  acoes,
}: {
  pedido: PedidoCompleto;
  atrasado: boolean;
  ocupado: boolean;
  acoes: AcoesCard;
}) {
  const avancar = rotuloAvancar(p);
  const proximo = proximoStatus(p.status);
  const anterior = statusAnterior(p.status);
  const zap = linkWhatsApp(p.cliente_telefone, mensagemConfirmacao(p));
  const cancelado = p.status === "cancelado";
  // As ações menos usadas ficam atrás de "Mais" para o card ficar simples e evitar cancelar sem querer.
  const [mais, setMais] = useState(false);

  return (
    <article
      aria-label={`Pedido ${p.numero} de ${p.cliente_nome}`}
      className={cx(
        "flex flex-col gap-1.5 rounded-lg border-l-[5px] bg-superficie px-3 py-2.5 shadow-card",
        FAIXA[p.status],
        atrasado && "ring-2 ring-erro",
      )}
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="font-display text-2xl leading-none tabular">#{p.numero}</span>
        {p.horario ? <span className="font-display text-xl leading-none text-mudo tabular">{p.horario}</span> : null}
        <div className="ml-auto flex flex-wrap justify-end gap-1">
          {atrasado ? <Pill tipo="erro">Atrasado</Pill> : null}
          <Pill tipo={p.tipo === "entrega" ? "brasa" : "mudo"}>{p.tipo === "entrega" ? "Entrega" : "Retirada"}</Pill>
          {p.pagamento === "fiado" && !p.pago ? (
            <Pill tipo="atencao">Fiado</Pill>
          ) : p.pago ? (
            <Pill tipo="ok">Pago · {NOME_PAGAMENTO[p.pagamento]}</Pill>
          ) : (
            <Pill tipo="atencao">A receber · {NOME_PAGAMENTO[p.pagamento]}</Pill>
          )}
        </div>
      </header>

      <div className="font-semibold leading-tight">
        {p.cliente_nome}
        {p.cliente_telefone ? (
          <small className="ml-1.5 font-normal text-mudo tabular">{formatarTelefone(p.cliente_telefone)}</small>
        ) : null}
      </div>

      <ul className="text-sm">
        {p.itens.map((i) => (
          <li key={i.id}>{linhaItem(i)}</li>
        ))}
      </ul>

      {p.tipo === "entrega" && p.endereco ? <p className="text-[13px] text-mudo">{p.endereco}</p> : null}
      {p.observacoes ? <p className="rounded-md bg-atencao-suave px-2 py-1 text-[13px]">{p.observacoes}</p> : null}
      {p.pagamento === "dinheiro" && !p.pago && p.troco_para ? (
        <p className="text-[13px] text-mudo">Troco para {formatarBRL(p.troco_para)}</p>
      ) : null}

      <footer className="flex items-center justify-between gap-2 text-[13px] text-mudo">
        <span>
          {NOME_CANAL[p.canal]}
          {p.criado_por_nome ? ` · ${p.criado_por_nome}` : ""}
        </span>
        <span className="text-[15px] font-bold text-tinta tabular">{formatarBRL(p.total)}</span>
      </footer>

      <div className="flex flex-wrap gap-1.5 border-t border-dashed border-linha pt-2">
        {cancelado ? (
          <>
            <Button size="sm" variant="primary" disabled={ocupado} onClick={() => acoes.onReativar(p)} className="flex-1">
              Reativar
            </Button>
            <Button size="sm" variant="danger" disabled={ocupado} onClick={() => acoes.onApagar(p)}>
              Apagar de vez
            </Button>
          </>
        ) : (
          <>
            {avancar && proximo ? (
              <Button
                size="sm"
                variant="primary"
                disabled={ocupado}
                onClick={() => acoes.onMudarStatus(p, proximo)}
                className="flex-1"
              >
                {avancar}
              </Button>
            ) : null}
            {!p.pago ? (
              <Button size="sm" disabled={ocupado} onClick={() => acoes.onRecebi(p)} className={avancar ? undefined : "flex-1"}>
                Recebi
              </Button>
            ) : null}
            <Button size="sm" aria-expanded={mais} onClick={() => setMais((m) => !m)} className="ml-auto">
              {mais ? "Menos" : "Mais"}
            </Button>
            {mais ? (
              <div className="flex w-full flex-wrap gap-1.5">
                {anterior ? (
                  <Button size="sm" disabled={ocupado} onClick={() => acoes.onMudarStatus(p, anterior)}>
                    Voltar para Novos
                  </Button>
                ) : null}
                <Button size="sm" onClick={() => acoes.onEditar(p)}>
                  Editar
                </Button>
                {zap ? (
                  <a href={zap} target="_blank" rel="noopener noreferrer" className={buttonClasses("default", "sm")}>
                    WhatsApp
                  </a>
                ) : null}
                <Button size="sm" variant="danger" disabled={ocupado} onClick={() => acoes.onCancelar(p)}>
                  Cancelar pedido
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </article>
  );
});
