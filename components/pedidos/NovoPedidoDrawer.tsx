"use client";

import { useEffect, useMemo, useState } from "react";
import { salvarPedido } from "@/app/_acoes/pedidos";
import { Button, Campo, Drawer, Input, Modal, Segmented, Textarea, useToast } from "@/components/ui";
import type { Canal, ClienteComUltimo, DadosDia, Pagamento, PedidoCompleto, Tipo } from "@/lib/db/tipos";
import { cx } from "@/lib/cx";
import { copiarTexto } from "@/lib/copiar";
import { formatarDia, formatarDiaCurto, hoje, proximoDomingo } from "@/lib/dominio/dia";
import { centavos, formatarBRL, lerValor, valorParaCampo } from "@/lib/dominio/dinheiro";
import { linhaItem } from "@/lib/dominio/itens";
import { mensagemConfirmacao } from "@/lib/dominio/mensagens";
import { possiveisDuplicados, restanteDoProduto } from "@/lib/dominio/pedidos";
import { formatarTelefone, pareceTelefone } from "@/lib/dominio/telefone";
import { BuscaCliente } from "./BuscaCliente";
import { GradeItens, type Quantidades } from "./GradeItens";

export const TELE_PADRAO = 10;

export type ItemInicial = { produto_id: string | null; quantidade: number };

export type AberturaPedido =
  | {
      modo: "novo";
      inicial?: { nome?: string; telefone?: string; endereco?: string; itens?: ItemInicial[]; dia?: string };
    }
  | { modo: "editar"; pedido: PedidoCompleto };

type Props = {
  abertura: AberturaPedido | null;
  onFechar: () => void;
  diaCabecalho: string;
  dadosCabecalho: DadosDia | null;
  onSalvou: () => Promise<void>;
};

/** Gaveta de novo pedido e de editar pedido (seção 5.2). */
export function NovoPedidoDrawer(props: Props) {
  if (!props.abertura) return null;
  return <Formulario {...props} abertura={props.abertura} />;
}

const CANAIS = [
  { valor: "whatsapp", rotulo: "WhatsApp" },
  { valor: "ligacao", rotulo: "Ligação" },
  { valor: "instagram", rotulo: "Instagram" },
  { valor: "balcao", rotulo: "Balcão" },
] as const;

const PAGAMENTOS = [
  { valor: "pix", rotulo: "Pix" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "cartao", rotulo: "Cartão" },
  { valor: "fiado", rotulo: "Fiado" },
] as const;

function quantidadesIniciais(itens: ReadonlyArray<ItemInicial> | undefined): Quantidades {
  const q: Quantidades = {};
  for (const i of itens ?? []) if (i.produto_id) q[i.produto_id] = (q[i.produto_id] ?? 0) + i.quantidade;
  return q;
}

/** Dados de um dia que não é o do cabeçalho (encomenda para outro domingo). */
function useDadosDoDiaEscolhido(dia: string, diaCabecalho: string, dadosCabecalho: DadosDia | null) {
  const [outro, setOutro] = useState<{ dia: string; dados: DadosDia | null; erro: boolean } | null>(null);
  const usarCabecalho = dia === diaCabecalho;

  useEffect(() => {
    if (usarCabecalho) return;
    let vivo = true;
    fetch(`/api/dia/${dia}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<DadosDia>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => vivo && setOutro({ dia, dados: d, erro: false }))
      .catch(() => vivo && setOutro({ dia, dados: null, erro: true }));
    return () => {
      vivo = false;
    };
  }, [dia, usarCabecalho]);

  if (usarCabecalho) return { dados: dadosCabecalho, erro: false };
  if (outro?.dia === dia) return { dados: outro.dados, erro: outro.erro };
  return { dados: null, erro: false };
}

function Formulario({ abertura, onFechar, diaCabecalho, dadosCabecalho, onSalvou }: Props & { abertura: AberturaPedido }) {
  const toast = useToast();
  const editando = abertura.modo === "editar" ? abertura.pedido : null;
  const inicial = abertura.modo === "novo" ? abertura.inicial : undefined;

  // ---- estado do formulário ----
  const [principal, setPrincipal] = useState(editando?.cliente_nome ?? inicial?.nome ?? "");
  const [outro, setOutro] = useState(
    editando?.cliente_telefone ? formatarTelefone(editando.cliente_telefone) : inicial?.telefone ? formatarTelefone(inicial.telefone) : "",
  );
  const [clienteEscolhido, setClienteEscolhido] = useState<ClienteComUltimo | null>(null);
  const [dia, setDia] = useState(editando?.dia ?? inicial?.dia ?? diaCabecalho);
  const [canal, setCanal] = useState<Canal>(editando?.canal ?? "whatsapp");
  const [quantidades, setQuantidades] = useState<Quantidades>(() =>
    quantidadesIniciais(editando?.itens ?? inicial?.itens),
  );
  const [tipo, setTipo] = useState<Tipo>(editando?.tipo ?? (inicial?.endereco ? "entrega" : "retirada"));
  const [horario, setHorario] = useState(editando?.horario ?? "");
  const [endereco, setEndereco] = useState(editando?.endereco ?? inicial?.endereco ?? "");
  const [tele, setTele] = useState(
    editando ? valorParaCampo(editando.taxa_entrega) : inicial?.endereco ? valorParaCampo(TELE_PADRAO) : "",
  );
  const [pagamento, setPagamento] = useState<Pagamento>(editando?.pagamento ?? "pix");
  const [pago, setPago] = useState(editando?.pago ?? false);
  const [troco, setTroco] = useState(editando?.troco_para ? valorParaCampo(editando.troco_para) : "");
  const [observacoes, setObservacoes] = useState(editando?.observacoes ?? "");
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroServidor, setErroServidor] = useState<string | null>(null);
  const [confirmarSaida, setConfirmarSaida] = useState(false);
  // Fechado por padrão (lançar = nome + itens). Abre sozinho se o pedido já tem algo fora do padrão.
  const [detalhesAbertos, setDetalhesAbertos] = useState(
    !!editando && (!!editando.horario || !!editando.observacoes || editando.canal !== "whatsapp"),
  );

  const nome = pareceTelefone(principal) ? outro : principal;
  const telefone = pareceTelefone(principal) ? principal : outro;

  // ---- dados do dia escolhido (estoque e pedidos) ----
  const { dados, erro: erroDados } = useDadosDoDiaEscolhido(dia, diaCabecalho, dadosCabecalho);
  const ignorar = editando && editando.dia === dia ? editando.id : null;

  const produtosVisiveis = useMemo(
    () => (dados?.produtos ?? []).filter((p) => p.ativo || (quantidades[p.id] ?? 0) > 0),
    [dados, quantidades],
  );
  const restante = (produtoId: string) =>
    dados ? restanteDoProduto({ produtoId, estoque: dados.estoque, pedidos: dados.pedidos, ignorarPedidoId: ignorar }) : null;

  const itensEscolhidos = useMemo(() => {
    const porId = new Map((dados?.produtos ?? []).map((p) => [p.id, p]));
    return Object.entries(quantidades)
      .filter(([, q]) => q > 0)
      .map(([id, q]) => ({ produto: porId.get(id), produto_id: id, quantidade: q }))
      .filter((i): i is typeof i & { produto: NonNullable<typeof i.produto> } => !!i.produto)
      .sort((a, b) => a.produto.ordem - b.produto.ordem);
  }, [quantidades, dados]);

  const valorTele = tipo === "entrega" ? (lerValor(tele) ?? 0) : 0;
  const subtotal = centavos(itensEscolhidos.reduce((s, i) => s + i.produto.preco * i.quantidade, 0));
  const total = centavos(subtotal + valorTele);

  const duplicados = dados ? possiveisDuplicados(dados.pedidos, { nome, telefone }, editando?.id) : [];

  // ---- validação (mostra depois da primeira tentativa) ----
  const erros: string[] = [];
  if (!nome.trim()) erros.push("Coloque o nome do cliente");
  if (itensEscolhidos.length === 0) erros.push("Adicione pelo menos um item");
  if (tipo === "entrega" && !endereco.trim()) erros.push("Pedido de entrega precisa de endereço");
  if (tipo === "entrega" && tele.trim() && lerValor(tele) === null) erros.push("Tele inválida");

  const sujo =
    !editando && (principal.trim() !== "" || itensEscolhidos.length > 0 || endereco.trim() !== "" || observacoes.trim() !== "");

  const fechar = () => (sujo && !salvando ? setConfirmarSaida(true) : onFechar());

  const escolherCliente = (c: ClienteComUltimo) => {
    setClienteEscolhido(c);
    setPrincipal(c.nome);
    setOutro(c.telefone ? formatarTelefone(c.telefone) : "");
    if (c.endereco) setEndereco(c.endereco);
  };

  const repetirUltimo = () => {
    const u = clienteEscolhido?.ultimo_pedido;
    if (!u) return;
    const ativos = new Set((dados?.produtos ?? []).filter((p) => p.ativo).map((p) => p.id));
    setQuantidades(quantidadesIniciais(u.itens.filter((i) => i.produto_id && ativos.has(i.produto_id))));
    if (u.tipo === "entrega") {
      setTipo("entrega");
      if (u.endereco) setEndereco(u.endereco);
      if (!tele.trim()) setTele(valorParaCampo(TELE_PADRAO));
    }
    if (u.pagamento) setPagamento(u.pagamento);
  };

  const mudarTipo = (t: Tipo) => {
    setTipo(t);
    if (t === "entrega" && !tele.trim()) setTele(valorParaCampo(TELE_PADRAO));
  };

  const mudarPagamento = (p: Pagamento) => {
    setPagamento(p);
    if (p === "fiado" && !editando?.pago) setPago(false);
  };

  const salvar = async () => {
    setTentou(true);
    setErroServidor(null);
    if (erros.length > 0 || salvando) return;
    setSalvando(true);
    const r = await salvarPedido({
      id: editando?.id ?? null,
      dia,
      cliente_nome: nome,
      cliente_telefone: telefone,
      canal,
      tipo,
      endereco,
      horario,
      taxa_entrega: valorTele,
      pagamento,
      pago: pagamento === "fiado" ? (editando?.pago ?? false) : pago,
      troco_para: pagamento === "dinheiro" && !pago ? lerValor(troco) : null,
      observacoes,
      itens: itensEscolhidos.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
    });
    if (!r.ok) {
      setSalvando(false);
      setErroServidor(r.erro);
      return;
    }
    await onSalvou();
    onFechar();
    const p = r.dados.pedido;
    const texto = editando
      ? r.dados.remarcado
        ? `Pedido remarcado para ${formatarDia(p.dia)} como #${p.numero}`
        : `Pedido #${p.numero} atualizado`
      : `Pedido #${p.numero} lançado para ${formatarDia(p.dia)}`;
    toast(texto, {
      acao: {
        rotulo: "Copiar confirmação",
        onClick: async () => {
          const ok = await copiarTexto(mensagemConfirmacao(p));
          toast(ok ? "Confirmação copiada" : "Não deu para copiar neste aparelho", ok ? undefined : { tipo: "erro" });
        },
      },
    });
  };

  const h = hoje();
  const prox = proximoDomingo(h);
  const atalho = (ativo: boolean) =>
    cx(
      "min-h-11 sm:min-h-9 rounded-lg border px-3 text-sm font-semibold cursor-pointer",
      ativo ? "border-campo bg-campo text-campo-tinta" : "border-linha bg-fundo hover:border-mudo",
    );

  const resumoItens = itensEscolhidos.map((i) => linhaItem({ nome: i.produto.nome, quantidade: i.quantidade, unidade: i.produto.unidade }));
  const listaErros = tentou ? [...erros, ...(erroServidor ? [erroServidor] : [])] : erroServidor ? [erroServidor] : [];

  return (
    <>
      <Drawer
        aberto
        onFechar={fechar}
        titulo={
          <>
            {editando ? `Editar pedido #${editando.numero}` : "Novo pedido"}
            <span className="block pt-1 font-sans text-sm font-semibold normal-case text-campo">Para {formatarDia(dia)}</span>
          </>
        }
        rodape={
          <>
            {resumoItens.length > 0 ? <p className="line-clamp-2 text-[13px] text-mudo">{resumoItens.join(", ")}</p> : null}
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-mudo">
                Total{valorTele > 0 ? ` (com tele de ${formatarBRL(valorTele)})` : ""}
              </span>
              <span className="font-display text-[30px] leading-none tabular">{formatarBRL(total)}</span>
            </div>
            {listaErros.length > 0 ? (
              <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro">
                {listaErros.join(". ")}.
              </p>
            ) : null}
            <Button variant="primary" size="lg" onClick={salvar} disabled={salvando}>
              {salvando ? "Salvando…" : editando ? "Salvar alterações" : "Salvar pedido"}
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar();
          }}
        >
          {/* 1. Cliente */}
          <BuscaCliente
            principal={principal}
            outro={outro}
            onPrincipal={(v) => {
              setPrincipal(v);
              setClienteEscolhido(null);
            }}
            onOutro={setOutro}
            onEscolher={escolherCliente}
            autoFocus={!editando}
          />

          {clienteEscolhido?.ultimo_pedido ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-campo-suave px-3 py-2 text-sm">
              <span className="flex-[1_1_200px]">
                Último pedido em {formatarDiaCurto(clienteEscolhido.ultimo_pedido.dia)}:{" "}
                {clienteEscolhido.ultimo_pedido.itens.map((i) => linhaItem(i)).join(", ")}
              </span>
              <Button size="sm" onClick={repetirUltimo}>
                Repetir último pedido
              </Button>
            </div>
          ) : null}
          {clienteEscolhido && clienteEscolhido.fiado_aberto > 0 ? (
            <p className="rounded-lg bg-atencao-suave px-3 py-2 text-sm text-atencao">
              {clienteEscolhido.nome} tem {formatarBRL(clienteEscolhido.fiado_aberto)} de fiado em aberto.
            </p>
          ) : null}

          {/* 2. Aviso de duplicado */}
          {duplicados.length > 0 ? (
            <div role="status" className="rounded-lg bg-atencao-suave px-3 py-2 text-sm">
              {duplicados.slice(0, 3).map((d) => (
                <p key={d.id}>
                  Já tem pedido de <b>{d.cliente_nome}</b> nesse dia (#{d.numero}
                  {d.criado_por_nome ? ` por ${d.criado_por_nome}` : ""}:{" "}
                  {d.itens.map((i) => linhaItem(i)).join(", ")}).
                </p>
              ))}
              <p className="mt-1 text-atencao">Confira se não é o mesmo pedido anotado duas vezes.</p>
            </div>
          ) : null}

          {/* 5. Itens */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-mudo">Itens</span>
            {dados ? (
              <GradeItens
                produtos={produtosVisiveis}
                quantidades={quantidades}
                restante={restante}
                onMudar={(id, q) => setQuantidades((atual) => ({ ...atual, [id]: q }))}
              />
            ) : (
              <p className="text-sm text-mudo">{erroDados ? "Sem conexão para carregar o cardápio." : "Carregando cardápio…"}</p>
            )}
          </div>

          {/* 6. Retirada ou entrega */}
          <Campo rotulo="Retirada ou entrega">
            <Segmented
              rotulo="Retirada ou entrega"
              opcoes={[
                { valor: "retirada", rotulo: "Retirada" },
                { valor: "entrega", rotulo: "Entrega" },
              ]}
              valor={tipo}
              onChange={mudarTipo}
            />
          </Campo>

          {/* 7. Endereço e tele */}
          {tipo === "entrega" ? (
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-[1fr_120px]">
              <Campo rotulo="Endereço" htmlFor="pedido-end">
                <Input
                  id="pedido-end"
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  aria-invalid={tentou && !endereco.trim() ? true : undefined}
                  autoComplete="off"
                />
              </Campo>
              <Campo rotulo="Tele" htmlFor="pedido-tele">
                <Input id="pedido-tele" inputMode="decimal" value={tele} onChange={(e) => setTele(e.target.value)} placeholder="0,00" />
              </Campo>
            </div>
          ) : null}

          {/* 8. Pagamento */}
          <Campo rotulo="Pagamento">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Segmented rotulo="Pagamento" opcoes={PAGAMENTOS} valor={pagamento} onChange={mudarPagamento} />
              {pagamento !== "fiado" ? (
                <label className="flex min-h-11 items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} className="size-5 accent-campo" />
                  Já está pago
                </label>
              ) : (
                <span className="text-sm text-mudo">Fica &quot;a receber&quot; até tocar em Recebi.</span>
              )}
            </div>
          </Campo>
          {pagamento === "dinheiro" && !pago ? (
            <Campo rotulo="Troco para" htmlFor="pedido-troco" className="max-w-48">
              <Input id="pedido-troco" inputMode="decimal" value={troco} onChange={(e) => setTroco(e.target.value)} placeholder="0,00" />
            </Campo>
          ) : null}

          {/* 9. Mais detalhes: tudo que é opcional e já vem com padrão */}
          <details
            open={detalhesAbertos}
            onToggle={(e) => setDetalhesAbertos(e.currentTarget.open)}
            className="rounded-lg border border-linha"
          >
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 font-semibold">
              <span>Mais detalhes</span>
              <span className="text-sm font-normal text-mudo">
                {[formatarDia(dia), horario ? `às ${horario}` : null, CANAIS.find((c) => c.valor === canal)?.rotulo, observacoes.trim() ? "com observação" : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </summary>
            <div className="flex flex-col gap-4 border-t border-linha px-3 pb-3 pt-3">
          {/* Para o dia */}
          <Campo rotulo="Para o dia" htmlFor="pedido-dia" dica={editando && dia !== editando.dia ? "Mudar a data remarca a encomenda (ganha número novo no outro dia)." : undefined}>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" className={atalho(dia === h)} onClick={() => setDia(h)}>
                Hoje
              </button>
              <button type="button" className={atalho(dia === prox)} onClick={() => setDia(prox)}>
                Próximo domingo
              </button>
              <input
                id="pedido-dia"
                type="date"
                value={dia}
                onChange={(e) => e.target.value && setDia(e.target.value)}
                className="min-h-11 sm:min-h-9 rounded-lg border border-linha bg-fundo px-2"
              />
              <span className="text-sm font-semibold text-campo">{formatarDia(dia)}</span>
            </div>
          </Campo>

          {/* Canal */}
          <Campo rotulo="Pedido veio por">
            <Segmented rotulo="Pedido veio por" opcoes={CANAIS} valor={canal} onChange={setCanal} />
          </Campo>

          <Campo rotulo="Horário combinado" htmlFor="pedido-hora">
            <div className="flex items-center gap-2">
              <Input id="pedido-hora" type="time" value={horario} onChange={(e) => setHorario(e.target.value)} />
              {horario ? (
                <Button size="sm" variant="ghost" onClick={() => setHorario("")}>
                  Limpar
                </Button>
              ) : null}
            </div>
          </Campo>

          {/* Observações */}
          <Campo rotulo="Observações" htmlFor="pedido-obs">
            <Textarea id="pedido-obs" rows={2} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} maxLength={500} />
          </Campo>
            </div>
          </details>
          <button type="submit" hidden />
        </form>
      </Drawer>

      <Modal
        aberto={confirmarSaida}
        onFechar={() => setConfirmarSaida(false)}
        titulo="Descartar pedido?"
        acoes={
          <>
            <Button onClick={() => setConfirmarSaida(false)}>Continuar lançando</Button>
            <Button variant="danger" onClick={onFechar}>
              Descartar
            </Button>
          </>
        }
      >
        <p>O pedido ainda não foi salvo.</p>
      </Modal>
    </>
  );
}
