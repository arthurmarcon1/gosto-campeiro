"use client";

import Link from "next/link";
import { Button } from "@/components/ui";
import { cx } from "@/lib/cx";
import { formatarDia, hoje, proximoDomingo } from "@/lib/dominio/dia";

export type AtalhoDia = { dia: string; pedidos: number };

export function Cabecalho({
  usuarioNome,
  dia,
  onMudarDia,
  onNovoPedido,
  atalhos,
}: {
  usuarioNome: string;
  dia: string;
  onMudarDia: (dia: string) => void;
  onNovoPedido: () => void;
  atalhos: AtalhoDia[];
}) {
  const h = hoje();
  const prox = proximoDomingo(h);
  const atalhoBtn = (ativo: boolean) =>
    cx(
      "min-h-11 sm:min-h-8 rounded-md border px-2.5 text-[13px] font-semibold cursor-pointer whitespace-nowrap",
      ativo ? "border-campo bg-campo-suave text-campo" : "border-linha bg-superficie text-tinta hover:border-mudo",
    );
  const outrasDatas = atalhos.filter((a) => a.dia !== h && a.dia !== prox).slice(0, 4);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
      <div className="mr-auto flex items-baseline gap-2.5">
        <h1 className="text-[26px] uppercase leading-none text-campo">Gosto Campeiro</h1>
        <span className="hidden text-[13px] text-mudo sm:inline">Central de pedidos</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="dia-venda" className="text-sm text-mudo">
          Dia de venda
        </label>
        <input
          id="dia-venda"
          type="date"
          value={dia}
          onChange={(e) => e.target.value && onMudarDia(e.target.value)}
          className="min-h-11 sm:min-h-9 rounded-lg border border-linha bg-fundo px-2"
        />
        <button type="button" className={atalhoBtn(dia === h)} onClick={() => onMudarDia(h)}>
          Hoje
        </button>
        <button type="button" className={atalhoBtn(dia === prox)} onClick={() => onMudarDia(prox)}>
          Próximo domingo
        </button>
        {outrasDatas.map((a) => (
          <button
            key={a.dia}
            type="button"
            className={atalhoBtn(dia === a.dia)}
            onClick={() => onMudarDia(a.dia)}
            title={`${a.pedidos} pedido(s) em ${formatarDia(a.dia)}`}
          >
            {formatarDia(a.dia).replace("domingo ", "dom ")}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2 text-sm">
        <span className="text-mudo">
          Usando: <b className="text-tinta">{usuarioNome}</b>
        </span>
        <Link href="/quem-sou" className="min-h-11 sm:min-h-0 inline-flex items-center font-semibold text-campo underline-offset-2 hover:underline">
          Trocar
        </Link>
      </div>

      <Button variant="primary" size="lg" onClick={onNovoPedido} className="hidden sm:inline-flex" aria-keyshortcuts="N">
        + Novo pedido
      </Button>
    </div>
  );
}
