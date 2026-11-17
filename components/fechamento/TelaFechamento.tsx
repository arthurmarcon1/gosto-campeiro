"use client";

import { useState, useTransition } from "react";
import { apagarDespesa, salvarDespesa } from "@/app/_acoes/despesas";
import { marcarRecebido } from "@/app/_acoes/pedidos";
import { useApp } from "@/components/casca/AppProvider";
import { Button, Campo, Input, Modal, Segmented, buttonClasses, useToast } from "@/components/ui";
import type { Despesa, PedidoCompleto } from "@/lib/db/tipos";
import { copiarTexto } from "@/lib/copiar";
import { cx } from "@/lib/cx";
import { formatarDia, formatarDiaCurto, formatarMes } from "@/lib/dominio/dia";
import { formatarBRL, lerValor, valorParaCampo } from "@/lib/dominio/dinheiro";
import { listaComE, type LinhaProdutoFechamento, type PorForma } from "@/lib/dominio/fechamento";
import { formatarQuantidade, linhaItem } from "@/lib/dominio/itens";
import type { FechamentoDia, FechamentoMes } from "@/lib/fechamento-tipos";
import { useBuscaJson } from "@/lib/hooks/useBuscaJson";

type Modo = "dia" | "mes";

export function TelaFechamento() {
  const { dia, setDia, dados, recarregar: recarregarDia } = useApp();
  const toast = useToast();
  const [modo, setModo] = useState<Modo>("dia");
  const [mesEscolhido, setMes] = useState<string | null>(null);
  const mes = mesEscolhido ?? dia.slice(0, 7);

  const url = modo === "dia" ? `/api/fechamento?dia=${dia}` : `/api/fechamento?mes=${mes}`;
  // `dados` muda sempre que algo muda no dia do cabeçalho: o fechamento acompanha.
  const { dados: f, erro, recarregar } = useBuscaJson<FechamentoDia | FechamentoMes>(url, dados);
  const atual = f && ((f.modo === "dia" && modo === "dia" && f.dia === dia) || (f.modo === "mes" && modo === "mes" && f.mes === mes)) ? f : null;

  const atualizarTudo = async () => {
    recarregar();
    await recarregarDia();
  };

  const excel = modo === "dia" ? `/api/fechamento/excel?dia=${dia}` : `/api/fechamento/excel?mes=${mes}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          rotulo="Período"
          valor={modo}
          onChange={setModo}
          opcoes={[
            { valor: "dia", rotulo: "Dia" },
            { valor: "mes", rotulo: "Mês" },
          ]}
        />
        {modo === "dia" ? (
          <h2 className="text-[22px] uppercase">{formatarDia(dia)}</h2>
        ) : (
          <label className="flex items-center gap-2">
            <span className="sr-only">Mês</span>
            <input
              type="month"
              value={mes}
              onChange={(e) => e.target.value && setMes(e.target.value)}
              className="min-h-11 sm:min-h-9 rounded-lg border border-linha bg-fundo px-2"
            />
            <span className="font-display text-[22px] font-bold uppercase">{formatarMes(mes)}</span>
          </label>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <a href={excel} download className={buttonClasses("default", "md")}>
            Baixar Excel
          </a>
          <Button
            disabled={!atual}
            onClick={async () => {
              if (!atual) return;
              const ok = await copiarTexto(atual.textoWhatsApp);
              toast(ok ? "Resumo copiado" : "Não deu para copiar neste aparelho", ok ? undefined : { tipo: "erro" });
            }}
          >
            Copiar resumo para WhatsApp
          </Button>
        </div>
      </div>

      {!atual ? (
        <p className="text-mudo">{erro ? "Não foi possível carregar o fechamento." : "Carregando…"}</p>
      ) : (
        <>
          <Blocos
            pedidos={atual.modo === "dia" ? atual.resumo.pedidos : atual.total.pedidos}
            resumo={atual.modo === "dia" ? atual.resumo : atual.total}
            porForma={atual.porForma}
            fiado={atual.aReceber.fiado}
          />

          {atual.semCusto.length > 0 ? (
            <p className="rounded-lg bg-atencao-suave px-3 py-2 text-sm text-atencao">
              Lucro incompleto: falta o custo de {listaComE(atual.semCusto)}. Preencha na aba Estoque (vale para as próximas
              vendas).
            </p>
          ) : null}

          {atual.modo === "mes" ? (
            <TabelaMes f={atual} onAbrirDia={(d) => { setDia(d); setModo("dia"); }} />
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <TabelaProdutos linhas={atual.produtos} mostrarEstoque={atual.modo === "dia"} />
            {atual.modo === "dia" ? <Despesas dia={atual.dia} despesas={atual.despesas} onMudou={atualizarTudo} /> : null}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {atual.modo === "dia" ? (
              <ListaReceber
                titulo="Falta receber"
                vazio="Tudo recebido neste dia."
                pedidos={atual.faltaReceber}
                onMudou={atualizarTudo}
              />
            ) : null}
            <ListaReceber
              titulo="Fiado em aberto"
              subtitulo="De todos os dias"
              vazio="Nenhum fiado em aberto."
              pedidos={atual.fiadoAberto}
              mostrarDia
              onMudou={atualizarTudo}
            />
          </div>
        </>
      )}
    </div>
  );
}

function Bloco({ rotulo, valor, detalhe, destaque }: { rotulo: string; valor: string; detalhe?: string; destaque?: "brasa" | "erro" }) {
  return (
    <div className="rounded-lg border border-linha bg-superficie px-3.5 py-3">
      <span className="text-[13px] text-mudo">{rotulo}</span>
      <b
        className={cx(
          "block font-display text-[30px] leading-tight tabular",
          destaque === "brasa" && "text-brasa",
          destaque === "erro" && "text-erro",
        )}
      >
        {valor}
      </b>
      {detalhe ? <span className="block text-xs text-mudo">{detalhe}</span> : null}
    </div>
  );
}

function Blocos({
  pedidos,
  resumo: r,
  porForma,
  fiado,
}: {
  pedidos: number;
  resumo: FechamentoDia["resumo"] | FechamentoMes["total"];
  porForma: PorForma;
  fiado: number;
}) {
  const formas = [
    ["Pix", porForma.pix],
    ["Dinheiro", porForma.dinheiro],
    ["Cartão", porForma.cartao],
    ["Fiado recebido", porForma.fiado],
  ]
    .filter(([, v]) => (v as number) > 0)
    .map(([n, v]) => `${n} ${formatarBRL(v as number)}`)
    .join(" · ");
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
      <Bloco rotulo="Pedidos" valor={String(pedidos)} />
      <Bloco
        rotulo="Total vendido"
        valor={formatarBRL(r.faturamento)}
        detalhe={r.taxas > 0 ? `inclui ${formatarBRL(r.taxas)} de tele` : undefined}
      />
      <Bloco rotulo="Dinheiro recebido" valor={formatarBRL(r.recebido)} detalhe={formas || undefined} />
      <Bloco rotulo="A receber" valor={formatarBRL(r.a_receber)} detalhe={fiado > 0 ? `fiado ${formatarBRL(fiado)}` : undefined} />
      <Bloco rotulo="Custo" valor={formatarBRL(r.custo_produtos)} />
      <Bloco rotulo="Despesas" valor={formatarBRL(r.despesas)} />
      <Bloco
        rotulo="Lucro"
        valor={formatarBRL(r.lucro)}
        detalhe="produtos − custo − despesas (sem a tele)"
        destaque={r.lucro < 0 ? "erro" : "brasa"}
      />
    </div>
  );
}

const th = "border-b border-linha px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-mudo";
const td = "border-b border-linha px-2 py-2";

function Painel({ titulo, subtitulo, acao, children }: { titulo: string; subtitulo?: string; acao?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-linha bg-superficie p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xl uppercase">{titulo}</h3>
          {subtitulo ? <p className="text-[13px] text-mudo">{subtitulo}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

function TabelaMes({ f, onAbrirDia }: { f: FechamentoMes; onAbrirDia: (dia: string) => void }) {
  if (f.dias.length === 0) return <p className="text-mudo">Nenhuma venda neste mês.</p>;
  const col = (v: number) => <td className={cx(td, "text-right tabular")}>{formatarBRL(v)}</td>;
  return (
    <Painel titulo="Por dia">
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="text-left">
              <th className={th}>Dia</th>
              <th className={cx(th, "text-right")}>Pedidos</th>
              <th className={cx(th, "text-right")}>Total vendido</th>
              <th className={cx(th, "text-right")}>Recebido</th>
              <th className={cx(th, "text-right")}>A receber</th>
              <th className={cx(th, "text-right")}>Custo</th>
              <th className={cx(th, "text-right")}>Despesas</th>
              <th className={cx(th, "text-right")}>Lucro</th>
            </tr>
          </thead>
          <tbody>
            {f.dias.map((d) => (
              <tr key={d.dia}>
                <td className={td}>
                  <button type="button" onClick={() => onAbrirDia(d.dia)} className="min-h-11 sm:min-h-0 font-semibold text-campo underline-offset-2 hover:underline cursor-pointer">
                    {formatarDia(d.dia)}
                  </button>
                </td>
                <td className={cx(td, "text-right tabular")}>{d.pedidos}</td>
                {col(d.faturamento)}
                {col(d.recebido)}
                {col(d.a_receber)}
                {col(d.custo_produtos)}
                {col(d.despesas)}
                {col(d.lucro)}
              </tr>
            ))}
            <tr className="font-bold">
              <td className={td}>Total</td>
              <td className={cx(td, "text-right tabular")}>{f.total.pedidos}</td>
              {col(f.total.faturamento)}
              {col(f.total.recebido)}
              {col(f.total.a_receber)}
              {col(f.total.custo_produtos)}
              {col(f.total.despesas)}
              {col(f.total.lucro)}
            </tr>
          </tbody>
        </table>
      </div>
    </Painel>
  );
}

function TabelaProdutos({ linhas, mostrarEstoque }: { linhas: LinhaProdutoFechamento[]; mostrarEstoque: boolean }) {
  return (
    <Painel titulo="Por produto">
      {linhas.length === 0 ? (
        <p className="text-sm text-mudo">Nada vendido.</p>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4">
          <table className="w-full min-w-[440px] border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th className={th}>Produto</th>
                <th className={cx(th, "text-right")}>Vendido</th>
                {mostrarEstoque ? <th className={cx(th, "text-right")}>Preparado</th> : null}
                {mostrarEstoque ? <th className={cx(th, "text-right")}>Sobrou</th> : null}
                <th className={cx(th, "text-right")}>Valor</th>
                <th className={cx(th, "text-right")}>Custo</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const kg = l.unidade === "kg" ? " kg" : "";
                return (
                  <tr key={l.produtoId}>
                    <td className={cx(td, "font-semibold")}>{l.nome}</td>
                    <td className={cx(td, "text-right tabular")}>{formatarQuantidade(l.vendido)}{kg}</td>
                    {mostrarEstoque ? (
                      <td className={cx(td, "text-right tabular text-mudo")}>
                        {l.preparado === null ? "—" : `${formatarQuantidade(l.preparado)}${kg}`}
                      </td>
                    ) : null}
                    {mostrarEstoque ? (
                      <td className={cx(td, "text-right tabular")}>{l.sobrou === null ? "—" : `${formatarQuantidade(l.sobrou)}${kg}`}</td>
                    ) : null}
                    <td className={cx(td, "text-right tabular")}>{formatarBRL(l.valor)}</td>
                    <td className={cx(td, "text-right tabular", l.vendido > 0 && l.custo === 0 && "text-atencao")}>
                      {formatarBRL(l.custo)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Painel>
  );
}

function Despesas({ dia, despesas, onMudou }: { dia: string; despesas: Despesa[]; onMudou: () => Promise<void> }) {
  const toast = useToast();
  const [editando, setEditando] = useState<Despesa | "nova" | null>(null);
  const [pendente, iniciar] = useTransition();
  const total = despesas.reduce((s, d) => s + d.valor, 0);

  return (
    <Painel
      titulo="Despesas do dia"
      subtitulo={despesas.length ? `Total ${formatarBRL(total)}` : "Gás, carvão, embalagens, motoboy…"}
      acao={
        <Button size="sm" variant="primary" onClick={() => setEditando("nova")}>
          + Despesa
        </Button>
      }
    >
      {despesas.length === 0 ? (
        <p className="text-sm text-mudo">Nenhuma despesa lançada.</p>
      ) : (
        <ul className="divide-y divide-linha text-sm">
          {despesas.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <span className="mr-auto">
                <b className="font-semibold">{d.descricao}</b>
                {d.categoria ? <span className="text-mudo"> · {d.categoria}</span> : null}
              </span>
              <span className="tabular">{formatarBRL(d.valor)}</span>
              <Button size="sm" onClick={() => setEditando(d)}>
                Editar
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={pendente}
                onClick={() =>
                  iniciar(async () => {
                    const r = await apagarDespesa(d.id);
                    if (!r.ok) return toast(r.erro, { tipo: "erro" });
                    await onMudou();
                    toast("Despesa apagada");
                  })
                }
              >
                Apagar
              </Button>
            </li>
          ))}
        </ul>
      )}
      {editando ? (
        <ModalDespesa
          dia={dia}
          despesa={editando === "nova" ? null : editando}
          onFechar={() => setEditando(null)}
          onSalvou={async () => {
            setEditando(null);
            await onMudou();
            toast("Despesa salva");
          }}
        />
      ) : null}
    </Painel>
  );
}

function ModalDespesa({
  dia,
  despesa,
  onFechar,
  onSalvou,
}: {
  dia: string;
  despesa: Despesa | null;
  onFechar: () => void;
  onSalvou: () => Promise<void>;
}) {
  const [descricao, setDescricao] = useState(despesa?.descricao ?? "");
  const [categoria, setCategoria] = useState(despesa?.categoria ?? "");
  const [valor, setValor] = useState(despesa ? valorParaCampo(despesa.valor) : "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  const salvar = () =>
    iniciar(async () => {
      const v = lerValor(valor);
      if (v === null) return setErro("Digite o valor (ex.: 120,00).");
      const r = await salvarDespesa({ id: despesa?.id ?? null, dia, descricao, categoria, valor: v });
      if (!r.ok) return setErro(r.erro);
      await onSalvou();
    });

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo={despesa ? "Editar despesa" : `Despesa · ${formatarDiaCurto(dia)}`}
      acoes={
        <>
          <Button onClick={onFechar}>Voltar</Button>
          <Button variant="primary" onClick={salvar} disabled={pendente}>
            {pendente ? "Salvando…" : "Salvar"}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          salvar();
        }}
      >
        <Campo rotulo="Descrição" htmlFor="desp-desc">
          <Input id="desp-desc" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={80} placeholder="Gás" />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Categoria (opcional)" htmlFor="desp-cat">
            <Input id="desp-cat" list="cat-despesa" value={categoria} onChange={(e) => setCategoria(e.target.value)} />
            <datalist id="cat-despesa">
              {["Gás", "Carvão", "Embalagens", "Motoboy", "Ingredientes", "Outros"].map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Campo>
          <Campo rotulo="Valor" htmlFor="desp-valor">
            <Input id="desp-valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          </Campo>
        </div>
        {erro ? (
          <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro">
            {erro}
          </p>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function ListaReceber({
  titulo,
  subtitulo,
  vazio,
  pedidos,
  mostrarDia,
  onMudou,
}: {
  titulo: string;
  subtitulo?: string;
  vazio: string;
  pedidos: PedidoCompleto[];
  mostrarDia?: boolean;
  onMudou: () => Promise<void>;
}) {
  const toast = useToast();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const total = pedidos.reduce((s, p) => s + p.total, 0);

  // Fiado: total por cliente (somando domingos diferentes)
  const porCliente = new Map<string, number>();
  if (mostrarDia) for (const p of pedidos) porCliente.set(p.cliente_nome, (porCliente.get(p.cliente_nome) ?? 0) + p.total);

  return (
    <Painel titulo={titulo} subtitulo={[subtitulo, pedidos.length ? `Total ${formatarBRL(total)}` : null].filter(Boolean).join(" · ")}>
      {pedidos.length === 0 ? (
        <p className="text-sm text-mudo">{vazio}</p>
      ) : (
        <>
          {mostrarDia && porCliente.size > 0 ? (
            <p className="mb-2 text-[13px] text-mudo">
              {[...porCliente.entries()].map(([n, v]) => `${n}: ${formatarBRL(v)}`).join(" · ")}
            </p>
          ) : null}
          <ul className="divide-y divide-linha text-sm">
            {pedidos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 py-1.5">
                <span className="mr-auto min-w-0">
                  <b className="font-display text-lg tabular">#{p.numero}</b> <b className="font-semibold">{p.cliente_nome}</b>
                  {mostrarDia ? <span className="text-mudo"> · {formatarDia(p.dia)}</span> : null}
                  <span className="block truncate text-xs text-mudo">{p.itens.map((i) => linhaItem(i)).join(", ")}</span>
                </span>
                <span className="font-semibold tabular">{formatarBRL(p.total)}</span>
                <Button
                  size="sm"
                  disabled={ocupado === p.id}
                  onClick={async () => {
                    setOcupado(p.id);
                    const r = await marcarRecebido(p.id);
                    if (!r.ok) toast(r.erro, { tipo: "erro" });
                    else toast(`Pedido #${p.numero}: recebido ${formatarBRL(p.total)}`);
                    await onMudou();
                    setOcupado(null);
                  }}
                >
                  Recebi
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Painel>
  );
}
