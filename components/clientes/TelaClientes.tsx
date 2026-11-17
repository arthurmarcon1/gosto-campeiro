"use client";

import { useEffect, useState } from "react";
import { marcarRecebido } from "@/app/_acoes/pedidos";
import { useApp } from "@/components/casca/AppProvider";
import { Button, Input, Pill, Segmented, useToast } from "@/components/ui";
import type { ClienteComUltimo } from "@/lib/db/tipos";
import { formatarDia, formatarDiaCurto } from "@/lib/dominio/dia";
import { formatarBRL } from "@/lib/dominio/dinheiro";
import { linhaItem } from "@/lib/dominio/itens";
import { formatarTelefone } from "@/lib/dominio/telefone";
import { useBuscaJson } from "@/lib/hooks/useBuscaJson";
import { ImportarModal } from "./ImportarModal";

const POR_PAGINA = 50;

export function TelaClientes() {
  const { abrirPedido, dados, recarregar: recarregarDia } = useApp();
  const toast = useToast();
  const [texto, setTexto] = useState("");
  const [termo, setTermo] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "fiado">("todos");
  const [pagina, setPagina] = useState(0);
  const [importando, setImportando] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);

  // Espera 250 ms entre teclas antes de buscar no servidor.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setTermo(texto);
      setPagina(0);
    }, 250);
    return () => window.clearTimeout(t);
  }, [texto]);

  const url = `/api/clientes?q=${encodeURIComponent(termo)}&fiado=${filtro === "fiado" ? 1 : 0}&limite=${POR_PAGINA}&pagina=${pagina}`;
  const { dados: r, erro, carregando, recarregar } = useBuscaJson<{ clientes: ClienteComUltimo[]; total: number }>(url, dados);
  const paginas = r ? Math.max(1, Math.ceil(r.total / POR_PAGINA)) : 1;

  const repetir = (c: ClienteComUltimo) => {
    const u = c.ultimo_pedido;
    abrirPedido({
      modo: "novo",
      inicial: {
        nome: c.nome,
        telefone: c.telefone ?? "",
        endereco: u?.tipo === "entrega" ? (u.endereco ?? c.endereco ?? undefined) : undefined,
        itens: u?.itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade })),
      },
    });
  };

  const recebi = async (pedidoId: string, numero: number, total: number) => {
    setOcupado(pedidoId);
    const res = await marcarRecebido(pedidoId);
    if (!res.ok) toast(res.erro, { tipo: "erro" });
    else toast(`Pedido #${numero}: recebido ${formatarBRL(total)}`);
    recarregar();
    await recarregarDia();
    setOcupado(null);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar por nome, telefone ou endereço"
          aria-label="Buscar cliente"
          className="max-w-sm flex-[1_1_220px] bg-superficie"
        />
        <Segmented
          rotulo="Filtro"
          valor={filtro}
          onChange={(v) => {
            setFiltro(v);
            setPagina(0);
          }}
          opcoes={[
            { valor: "todos", rotulo: "Todos" },
            { valor: "fiado", rotulo: "Fiado em aberto" },
          ]}
        />
        <Button className="ml-auto" onClick={() => setImportando(true)}>
          Importar planilha
        </Button>
      </div>

      {!r ? (
        <p className="text-mudo">{erro ? "Não foi possível carregar os clientes." : "Carregando…"}</p>
      ) : r.clientes.length === 0 ? (
        <p className="rounded-lg border border-dashed border-linha p-6 text-center text-mudo">
          {termo || filtro === "fiado"
            ? "Nenhum cliente encontrado."
            : "Nenhum cliente ainda. Eles entram sozinhos a cada pedido com telefone, ou pela importação da planilha."}
        </p>
      ) : (
        <>
          <p className="text-[13px] text-mudo">
            {r.total} {r.total === 1 ? "cliente" : "clientes"}
            {carregando ? " · atualizando…" : ""}
          </p>
          <ul className="flex flex-col gap-2">
            {r.clientes.map((c) => (
              <li key={c.id} className="rounded-lg border border-linha bg-superficie px-3 py-2.5">
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-[1_1_240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="font-semibold">{c.nome}</b>
                      {c.telefone ? <span className="text-sm text-mudo tabular">{formatarTelefone(c.telefone)}</span> : null}
                      {c.fiado_aberto > 0 ? <Pill tipo="atencao">Fiado {formatarBRL(c.fiado_aberto)}</Pill> : null}
                    </div>
                    {c.endereco ? <p className="text-[13px] text-mudo">{c.endereco}</p> : null}
                    <p className="text-[13px]">
                      {c.ultimo_pedido ? (
                        <>
                          <span className="text-mudo">Último pedido {formatarDiaCurto(c.ultimo_pedido.dia)}:</span>{" "}
                          {c.ultimo_pedido.itens.map((i) => linhaItem(i)).join(", ")}
                        </>
                      ) : (
                        <span className="text-mudo">Ainda sem pedido.</span>
                      )}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {c.ultimo_pedido ? (
                      <Button size="sm" onClick={() => repetir(c)}>
                        Repetir pedido
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => abrirPedido({ modo: "novo", inicial: { nome: c.nome, telefone: c.telefone ?? "" } })}
                    >
                      Novo
                    </Button>
                  </div>
                </div>
                {c.fiado_pedidos.length > 0 ? (
                  <ul className="mt-2 flex flex-col gap-1 border-t border-dashed border-linha pt-2 text-sm">
                    {c.fiado_pedidos.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center gap-2">
                        <span className="mr-auto">
                          Fiado #{p.numero} · {formatarDia(p.dia)}
                        </span>
                        <b className="tabular">{formatarBRL(p.total)}</b>
                        <Button size="sm" disabled={ocupado === p.id} onClick={() => recebi(p.id, p.numero, p.total)}>
                          Recebi
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
          {paginas > 1 ? (
            <div className="flex items-center justify-center gap-3">
              <Button size="sm" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>
                Anterior
              </Button>
              <span className="text-sm text-mudo">
                Página {pagina + 1} de {paginas}
              </span>
              <Button size="sm" disabled={pagina + 1 >= paginas} onClick={() => setPagina((p) => p + 1)}>
                Próxima
              </Button>
            </div>
          ) : null}
        </>
      )}

      {importando ? <ImportarModal onFechar={() => setImportando(false)} onImportou={recarregar} /> : null}
    </div>
  );
}
