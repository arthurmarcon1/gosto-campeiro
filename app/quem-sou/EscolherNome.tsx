"use client";

import { useState, useTransition } from "react";
import { adicionarUsuario, definirUsuarioAtivo, escolherUsuario, renomearUsuario } from "@/app/_acoes/acesso";
import { Button, Campo, Input, Modal } from "@/components/ui";
import type { Usuario } from "@/lib/db/tipos";
import { cx } from "@/lib/cx";

export function EscolherNome({ usuarios, atualId }: { usuarios: Usuario[]; atualId: string | null }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [gerenciar, setGerenciar] = useState(false);

  const ativos = usuarios.filter((u) => u.ativo);

  const escolher = (id: string) =>
    iniciar(async () => {
      setErro(null);
      const r = await escolherUsuario(id);
      if (r && !r.ok) setErro(r.erro);
    });

  const adicionar = () =>
    iniciar(async () => {
      setErro(null);
      const r = await adicionarUsuario(novoNome);
      if (r && !r.ok) setErro(r.erro);
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {ativos.map((u) => (
          <button
            key={u.id}
            type="button"
            disabled={pendente}
            onClick={() => escolher(u.id)}
            className={cx(
              "min-h-16 rounded-lg border bg-superficie px-4 text-left font-display text-2xl font-semibold cursor-pointer",
              "hover:border-campo disabled:opacity-60",
              u.id === atualId ? "border-campo" : "border-linha",
            )}
          >
            {u.nome}
            {u.id === atualId ? <span className="ml-2 font-sans text-xs font-semibold text-campo">(atual)</span> : null}
          </button>
        ))}
      </div>

      {adicionando ? (
        <form
          className="flex flex-col gap-2 rounded-lg border border-linha bg-superficie p-3"
          onSubmit={(e) => {
            e.preventDefault();
            adicionar();
          }}
        >
          <Campo rotulo="Seu nome" htmlFor="novo-nome">
            <Input id="novo-nome" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} autoFocus maxLength={40} />
          </Campo>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={pendente || !novoNome.trim()}>
              Salvar e entrar
            </Button>
            <Button onClick={() => setAdicionando(false)}>Voltar</Button>
          </div>
        </form>
      ) : (
        <Button size="lg" onClick={() => setAdicionando(true)}>
          + Adicionar meu nome
        </Button>
      )}

      {erro ? (
        <p role="alert" className="rounded-lg bg-erro-suave px-3 py-2 text-sm font-semibold text-erro">
          {erro}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => setGerenciar(true)}
        className="mt-4 min-h-11 self-end text-sm text-mudo underline-offset-2 hover:underline cursor-pointer"
      >
        Gerenciar nomes
      </button>

      <GerenciarNomes aberto={gerenciar} onFechar={() => setGerenciar(false)} usuarios={usuarios} />
    </div>
  );
}

function GerenciarNomes({ aberto, onFechar, usuarios }: { aberto: boolean; onFechar: () => void; usuarios: Usuario[] }) {
  const [pendente, iniciar] = useTransition();
  const [editando, setEditando] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const rodar = (fn: () => Promise<{ ok: boolean; erro?: string }>) =>
    iniciar(async () => {
      setErro(null);
      const r = await fn();
      if (!r.ok) setErro(r.erro ?? "Não deu certo.");
      else setEditando(null);
    });

  return (
    <Modal aberto={aberto} onFechar={onFechar} titulo="Gerenciar nomes" acoes={<Button onClick={onFechar}>Fechar</Button>}>
      <ul className="flex flex-col divide-y divide-linha">
        {usuarios.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-2 py-2">
            {editando === u.id ? (
              <form
                className="flex w-full gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  rodar(() => renomearUsuario(u.id, nome));
                }}
              >
                <Input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus aria-label="Novo nome" maxLength={40} />
                <Button type="submit" variant="primary" disabled={pendente}>
                  Salvar
                </Button>
              </form>
            ) : (
              <>
                <span className={cx("mr-auto font-semibold", !u.ativo && "text-mudo line-through")}>{u.nome}</span>
                <Button
                  size="sm"
                  onClick={() => {
                    setEditando(u.id);
                    setNome(u.nome);
                  }}
                >
                  Renomear
                </Button>
                <Button
                  size="sm"
                  variant={u.ativo ? "danger" : "default"}
                  disabled={pendente}
                  onClick={() => rodar(() => definirUsuarioAtivo(u.id, !u.ativo))}
                >
                  {u.ativo ? "Desativar" : "Reativar"}
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>
      {erro ? <p className="text-sm font-semibold text-erro">{erro}</p> : null}
    </Modal>
  );
}
