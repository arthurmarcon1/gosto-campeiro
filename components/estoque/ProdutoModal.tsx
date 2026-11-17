"use client";

import { useState, useTransition } from "react";
import { excluirProduto, salvarProduto } from "@/app/_acoes/estoque";
import { Button, Campo, Input, Modal, Segmented } from "@/components/ui";
import type { Produto, Unidade } from "@/lib/db/tipos";
import { lerValor, valorParaCampo } from "@/lib/dominio/dinheiro";

export const CATEGORIAS = ["Frango", "Risoto", "Costela", "Acompanhamento", "Sobremesa"];

/** Criar ou editar produto do cardápio. `produto` null = novo. */
export function ProdutoModal({
  produto,
  proximaOrdem,
  categorias,
  onFechar,
  onSalvou,
}: {
  produto: Produto | null;
  proximaOrdem: number;
  categorias: string[];
  onFechar: () => void;
  onSalvou: (mensagem: string) => void;
}) {
  const [nome, setNome] = useState(produto?.nome ?? "");
  const [preco, setPreco] = useState(produto ? valorParaCampo(produto.preco) : "");
  const [custo, setCusto] = useState(produto ? valorParaCampo(produto.custo) : "");
  const [unidade, setUnidade] = useState<Unidade>(produto?.unidade ?? "un");
  const [categoria, setCategoria] = useState(produto?.categoria ?? "");
  const [ordem, setOrdem] = useState(String(produto?.ordem ?? proximaOrdem));
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [confirmarExcluir, setConfirmarExcluir] = useState(false);

  const salvar = () =>
    iniciar(async () => {
      setErro(null);
      const p = lerValor(preco);
      const c = custo.trim() === "" ? 0 : lerValor(custo);
      if (p === null) return setErro("Digite o preço (ex.: 60,00).");
      if (c === null) return setErro("Custo inválido.");
      const r = await salvarProduto({
        id: produto?.id ?? null,
        nome,
        preco: p,
        custo: c,
        unidade,
        categoria,
        ordem: Number.parseInt(ordem, 10) || 0,
      });
      if (!r.ok) return setErro(r.erro);
      onSalvou(produto ? "Produto atualizado" : "Produto criado");
    });

  const excluir = () =>
    iniciar(async () => {
      if (!produto) return;
      const r = await excluirProduto(produto.id);
      if (!r.ok) return setErro(r.erro);
      onSalvou("Produto excluído");
    });

  const listaCategorias = [...new Set([...CATEGORIAS, ...categorias])];

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo={produto ? "Editar produto" : "Novo produto"}
      acoes={
        <>
          {produto && !produto.vendido_alguma_vez ? (
            confirmarExcluir ? (
              <Button variant="danger" onClick={excluir} disabled={pendente}>
                Excluir de vez
              </Button>
            ) : (
              <Button variant="danger" onClick={() => setConfirmarExcluir(true)} className="mr-auto">
                Excluir
              </Button>
            )
          ) : null}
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
        <Campo rotulo="Nome" htmlFor="p-nome">
          <Input id="p-nome" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} required />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo={unidade === "kg" ? "Preço por kg" : "Preço"} htmlFor="p-preco">
            <Input id="p-preco" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="0,00" />
          </Campo>
          <Campo rotulo={unidade === "kg" ? "Custo por kg" : "Custo"} htmlFor="p-custo" dica="Usado no lucro">
            <Input id="p-custo" inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} placeholder="0,00" />
          </Campo>
        </div>
        <Campo rotulo="Vende por">
          <Segmented
            rotulo="Vende por"
            valor={unidade}
            onChange={setUnidade}
            opcoes={[
              { valor: "un", rotulo: "Unidade" },
              { valor: "kg", rotulo: "Quilo (kg)" },
            ]}
          />
        </Campo>
        <div className="grid grid-cols-[1fr_96px] gap-3">
          <Campo rotulo="Categoria" htmlFor="p-cat">
            <Input id="p-cat" list="categorias" value={categoria} onChange={(e) => setCategoria(e.target.value)} />
            <datalist id="categorias">
              {listaCategorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Campo>
          <Campo rotulo="Posição" htmlFor="p-ordem">
            <Input id="p-ordem" inputMode="numeric" value={ordem} onChange={(e) => setOrdem(e.target.value.replace(/\D/g, ""))} />
          </Campo>
        </div>
        {produto?.vendido_alguma_vez ? (
          <p className="text-xs text-mudo">Este produto já foi vendido: para tirar do cardápio, desligue &quot;No cardápio&quot;.</p>
        ) : null}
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
