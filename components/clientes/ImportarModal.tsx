"use client";

import { useMemo, useState } from "react";
import { importarClientes, lerPlanilha } from "@/app/_acoes/clientes";
import { Button, Campo, Modal } from "@/components/ui";
import { adivinharColunas, prepararClientes, type Mapeamento } from "@/lib/dominio/importacao";
import { formatarTelefone } from "@/lib/dominio/telefone";

const LOTE = 200;

/** Importar clientes de .xlsx/.csv: escolher colunas, prévia de 10 linhas, gravar em lotes, relatório. */
export function ImportarModal({ onFechar, onImportou }: { onFechar: () => void; onImportou: () => void }) {
  const [linhas, setLinhas] = useState<string[][] | null>(null);
  const [temCabecalho, setTemCabecalho] = useState(true);
  const [mapa, setMapa] = useState<Mapeamento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [relatorio, setRelatorio] = useState<string | null>(null);

  const cabecalho = useMemo(() => {
    if (!linhas) return [];
    const largura = Math.max(...linhas.slice(0, 50).map((l) => l.length));
    return Array.from({ length: largura }, (_, i) => (temCabecalho ? linhas[0][i] : "") || `Coluna ${i + 1}`);
  }, [linhas, temCabecalho]);

  const dados = linhas ? (temCabecalho ? linhas.slice(1) : linhas) : [];
  const preparado = mapa ? prepararClientes(dados, mapa) : null;

  const ler = async (arquivo: File) => {
    setErro(null);
    setRelatorio(null);
    setLendo(true);
    const fd = new FormData();
    fd.set("arquivo", arquivo);
    const r = await lerPlanilha(fd);
    setLendo(false);
    if (!r.ok) return setErro(r.erro);
    setLinhas(r.dados.linhas);
    setMapa(adivinharColunas(r.dados.linhas[0] ?? []));
  };

  const importar = async () => {
    if (!preparado) return;
    setErro(null);
    let importados = 0;
    let atualizados = 0;
    const total = preparado.clientes.length;
    for (let i = 0; i < total; i += LOTE) {
      setProgresso(`Gravando ${Math.min(i + LOTE, total)} de ${total}…`);
      const r = await importarClientes(preparado.clientes.slice(i, i + LOTE));
      if (!r.ok) {
        setProgresso(null);
        return setErro(`Parou no lote ${i / LOTE + 1}: ${r.erro} (${importados + atualizados} já gravados)`);
      }
      importados += r.dados.importados;
      atualizados += r.dados.atualizados;
    }
    setProgresso(null);
    setRelatorio(`${importados} importados, ${atualizados} atualizados, ${preparado.ignorados} ignorados`);
    onImportou();
  };

  const seletor = (rotulo: string, campo: keyof Mapeamento, opcional = false) => (
    <Campo rotulo={rotulo} htmlFor={`imp-${campo}`}>
      <select
        id={`imp-${campo}`}
        value={mapa?.[campo] ?? ""}
        onChange={(e) =>
          setMapa((m) => (m ? { ...m, [campo]: e.target.value === "" ? null : Number(e.target.value) } : m))
        }
        className="min-h-11 rounded-lg border border-linha bg-fundo px-2"
      >
        {opcional ? <option value="">(não importar)</option> : null}
        {cabecalho.map((c, i) => (
          <option key={i} value={i}>
            {c}
          </option>
        ))}
      </select>
    </Campo>
  );

  return (
    <Modal
      aberto
      onFechar={onFechar}
      titulo="Importar clientes"
      acoes={
        relatorio ? (
          <Button variant="primary" onClick={onFechar}>
            Fechar
          </Button>
        ) : (
          <>
            <Button onClick={onFechar}>Voltar</Button>
            <Button
              variant="primary"
              disabled={!preparado || preparado.clientes.length === 0 || progresso !== null}
              onClick={importar}
            >
              {progresso ?? `Importar ${preparado?.clientes.length ?? 0}`}
            </Button>
          </>
        )
      }
    >
      {relatorio ? (
        <p className="rounded-lg bg-ok-suave px-3 py-2 font-semibold text-ok">{relatorio}</p>
      ) : (
        <>
          <Campo rotulo="Arquivo (.xlsx ou .csv)" htmlFor="imp-arquivo">
            <input
              id="imp-arquivo"
              type="file"
              accept=".xlsx,.csv,.txt"
              disabled={lendo}
              onChange={(e) => e.target.files?.[0] && void ler(e.target.files[0])}
              className="min-h-11 text-sm"
            />
          </Campo>
          {lendo ? <p className="text-sm text-mudo">Lendo a planilha…</p> : null}
          {linhas && mapa ? (
            <>
              <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={temCabecalho}
                  onChange={(e) => setTemCabecalho(e.target.checked)}
                  className="size-5 accent-campo"
                />
                A primeira linha é o cabeçalho
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {seletor("Nome", "nome")}
                {seletor("Telefone", "telefone")}
                {seletor("Endereço", "endereco", true)}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <caption className="mb-1 text-left text-mudo">Prévia (10 primeiras linhas)</caption>
                  <thead>
                    <tr className="text-left text-mudo">
                      <th className="px-1">Nome</th>
                      <th className="px-1">Telefone</th>
                      <th className="px-1">Endereço</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prepararClientes(dados.slice(0, 10), mapa).clientes.map((c) => (
                      <tr key={c.telefone} className="border-t border-linha">
                        <td className="px-1 py-1">{c.nome}</td>
                        <td className="px-1 py-1 tabular">{formatarTelefone(c.telefone)}</td>
                        <td className="px-1 py-1">{c.endereco ?? ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {preparado ? (
                <p className="text-sm text-mudo">
                  {preparado.clientes.length} clientes prontos; {preparado.ignorados} linhas serão ignoradas (sem nome,
                  telefone incompleto ou repetido). Telefones repetidos no sistema são atualizados.
                </p>
              ) : null}
            </>
          ) : null}
        </>
      )}
      {erro ? (
        <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}
    </Modal>
  );
}
