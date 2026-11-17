"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { definirEstoque, definirProdutoAtivo, usarBaseDeProducao } from "@/app/_acoes/estoque";
import { useApp } from "@/components/casca/AppProvider";
import { Barra, Button, useToast } from "@/components/ui";
import type { Produto } from "@/lib/db/tipos";
import { cx } from "@/lib/cx";
import { formatarDia } from "@/lib/dominio/dia";
import { formatarBRL } from "@/lib/dominio/dinheiro";
import { estadoEstoque, fracaoRestante } from "@/lib/dominio/estoque";
import { formatarQuantidade } from "@/lib/dominio/itens";
import { vendidoPorProduto } from "@/lib/dominio/pedidos";
import { ProdutoModal } from "./ProdutoModal";

export function TelaEstoque() {
  const { dia, dados, carregando, recarregar } = useApp();
  const toast = useToast();
  const [modal, setModal] = useState<{ produto: Produto | null } | null>(null);
  const [pendente, iniciar] = useTransition();

  const produtos = useMemo(() => dados?.produtos ?? [], [dados]);
  const estoque = useMemo(() => new Map((dados?.estoque ?? []).map((e) => [e.produto_id, e])), [dados]);
  const vendidos = useMemo(() => vendidoPorProduto(dados?.pedidos ?? []), [dados]);
  const categorias = [...new Set(produtos.map((p) => p.categoria).filter((c): c is string => !!c))];

  const usarBase = () =>
    iniciar(async () => {
      const r = await usarBaseDeProducao(dia);
      if (!r.ok) return toast(r.erro, { tipo: "erro" });
      await recarregar();
      const extra = r.dados.mantidos.length ? ` (mantido: ${r.dados.mantidos.join(", ")}, já vendeu mais)` : "";
      toast(`Base de ${r.dados.origem} copiada: ${r.dados.copiados} produto(s)${extra}`);
    });

  const alternarAtivo = (p: Produto) =>
    iniciar(async () => {
      const r = await definirProdutoAtivo(p.id, !p.ativo);
      if (!r.ok) return toast(r.erro, { tipo: "erro" });
      await recarregar();
    });

  if (!dados) {
    return <p className="text-mudo">{carregando ? "Carregando…" : "Não foi possível carregar o estoque."}</p>;
  }

  const semCusto = produtos.filter((p) => p.ativo && p.custo === 0);

  return (
    <section className="rounded-lg border border-linha bg-superficie p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[22px] uppercase">Cardápio e estoque · {formatarDia(dia)}</h2>
          <p className="max-w-[65ch] text-[13px] text-mudo">
            &quot;Preparado no dia&quot; salva ao sair do campo. Vazio = sem controle (vende à vontade).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={usarBase} disabled={pendente}>
            Usar a base de produção
          </Button>
          <Button variant="primary" onClick={() => setModal({ produto: null })}>
            + Produto
          </Button>
        </div>
      </div>

      {semCusto.length > 0 ? (
        <p className="mb-3 rounded-lg bg-atencao-suave px-3 py-2 text-sm text-atencao">
          Falta o custo de {semCusto.map((p) => p.nome).join(", ")}. Sem ele o lucro sai errado.
        </p>
      ) : null}

      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-mudo">
              <th className="border-b border-linha px-2 py-1.5 font-semibold">Produto</th>
              <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Preço</th>
              <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Custo</th>
              <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Preparado no dia</th>
              <th className="border-b border-linha px-2 py-1.5 text-right font-semibold">Vendido</th>
              <th className="border-b border-linha px-2 py-1.5 font-semibold">Restam</th>
              <th className="border-b border-linha px-2 py-1.5 font-semibold">No cardápio</th>
              <th className="border-b border-linha px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {produtos.map((p) => {
              const e = estoque.get(p.id);
              const vendido = e?.vendido ?? vendidos.get(p.id) ?? 0;
              const estado = e ? estadoEstoque(e.restante, e.preparado) : null;
              const kg = p.unidade === "kg" ? " kg" : "";
              return (
                <tr key={p.id} className={cx("border-b border-linha last:border-0", !p.ativo && "opacity-55")}>
                  <td className="px-2 py-2">
                    <b className="font-semibold">{p.nome}</b>
                    <div className="text-xs text-mudo">{p.categoria ?? "Sem categoria"}</div>
                  </td>
                  <td className="px-2 py-2 text-right tabular whitespace-nowrap">
                    {formatarBRL(p.preco)}
                    {p.unidade === "kg" ? "/kg" : ""}
                  </td>
                  <td className={cx("px-2 py-2 text-right tabular whitespace-nowrap", p.custo === 0 && "font-semibold text-atencao")}>
                    {formatarBRL(p.custo)}
                  </td>
                  <td className="px-2 py-2 text-right">
                    <CampoPreparado
                      key={`${dia}:${p.id}`}
                      dia={dia}
                      produto={p}
                      valorServidor={e ? e.preparado : null}
                      onSalvou={recarregar}
                    />
                  </td>
                  <td className="px-2 py-2 text-right tabular">
                    {formatarQuantidade(vendido)}
                    {kg}
                  </td>
                  <td className="px-2 py-2">
                    {e && estado ? (
                      <div className="flex items-center gap-2">
                        <span
                          className={cx(
                            "min-w-12 font-semibold tabular",
                            estado === "acabando" && "text-atencao",
                            estado === "esgotado" && "text-erro",
                          )}
                        >
                          {estado === "esgotado" ? "Esgotado" : `${formatarQuantidade(e.restante)}${kg}`}
                        </span>
                        <Barra fracao={fracaoRestante(e.restante, e.preparado)} estado={estado} className="w-20" />
                      </div>
                    ) : (
                      <span className="text-mudo">sem controle</span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <label className="inline-flex min-h-11 items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={p.ativo}
                        disabled={pendente}
                        onChange={() => alternarAtivo(p)}
                        className="size-5 accent-campo"
                      />
                      <span className="text-[13px]">{p.ativo ? "Sim" : "Não"}</span>
                    </label>
                  </td>
                  <td className="px-2 py-2 text-right">
                    <Button size="sm" onClick={() => setModal({ produto: p })}>
                      Editar
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modal ? (
        <ProdutoModal
          produto={modal.produto}
          proximaOrdem={Math.max(0, ...produtos.map((p) => p.ordem)) + 1}
          categorias={categorias}
          onFechar={() => setModal(null)}
          onSalvou={async (msg) => {
            setModal(null);
            await recarregar();
            toast(msg);
          }}
        />
      ) : null}
    </section>
  );
}

/** Campo "Preparado no dia": salva ao sair do campo (ou Enter). */
function CampoPreparado({
  dia,
  produto,
  valorServidor,
  onSalvou,
}: {
  dia: string;
  produto: Produto;
  valorServidor: number | null;
  onSalvou: () => Promise<void>;
}) {
  const toast = useToast();
  const [editando, setEditando] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const descartar = useRef(false);
  const textoServidor = valorServidor === null ? "" : formatarQuantidade(valorServidor);
  const valor = editando ?? textoServidor;

  const salvar = async () => {
    if (editando === null) return;
    if (descartar.current) {
      descartar.current = false;
      setEditando(null);
      return;
    }
    const texto = editando.trim();
    if (texto === textoServidor) {
      setEditando(null);
      return;
    }
    setSalvando(true);
    const r = await definirEstoque(dia, produto.id, texto);
    if (!r.ok) {
      toast(r.erro, { tipo: "erro" });
    } else {
      await onSalvou();
    }
    setSalvando(false);
    setEditando(null);
  };

  return (
    <input
      aria-label={`Preparado no dia: ${produto.nome}`}
      inputMode="decimal"
      value={valor}
      placeholder="—"
      disabled={salvando}
      onFocus={() => setEditando(textoServidor)}
      onChange={(e) => setEditando(e.target.value)}
      onBlur={salvar}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") {
          descartar.current = true;
          (e.target as HTMLInputElement).blur();
        }
      }}
      className="min-h-11 sm:min-h-9 w-24 rounded-md border border-linha bg-fundo px-2 text-right tabular focus:border-campo focus:outline-none disabled:opacity-60"
    />
  );
}
