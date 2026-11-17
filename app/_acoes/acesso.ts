"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { codigoConfere } from "@/lib/acesso/assinatura";
import { acessoLivre, codigoLoja, segredoSessao } from "@/lib/acesso/config";
import { exigirAcesso, gravarAcesso, gravarUsuario } from "@/lib/acesso/sessao";
import { executar, zUuid } from "@/lib/acoes-apoio";
import { db } from "@/lib/db";
import { falha, ok, type Resultado } from "@/lib/resultado";

export type EstadoEntrar = { erro: string | null };

/** /entrar: confere o código da loja. Errou: espera 1 s antes de responder. */
export async function entrar(_anterior: EstadoEntrar, form: FormData): Promise<EstadoEntrar> {
  const digitado = String(form.get("codigo") ?? "").trim();
  const certo = acessoLivre() || (await codigoConfere(digitado, codigoLoja(), segredoSessao()));
  if (!certo) {
    await new Promise((r) => setTimeout(r, 1000));
    return { erro: "Código errado" };
  }
  await gravarAcesso();
  redirect("/quem-sou");
}

/** /quem-sou: grava o nome escolhido e vai para o quadro. */
export async function escolherUsuario(usuarioId: string): Promise<Resultado> {
  const r = await executar(async () => {
    await exigirAcesso({ usuario: false });
    const id = zUuid.parse(usuarioId);
    const [u] = await db()`select id from usuarios where id = ${id} and ativo`;
    if (!u) return falha("Esse nome não está mais na lista.");
    await gravarUsuario(id);
    return ok(null);
  });
  if (r.ok) redirect("/pedidos");
  return r;
}

const zNome = z
  .string()
  .trim()
  .min(1, "Digite o nome.")
  .max(40, "Nome muito comprido.");

/** "Adicionar meu nome": cria e já escolhe. */
export async function adicionarUsuario(nome: string): Promise<Resultado> {
  const r = await executar(async () => {
    await exigirAcesso({ usuario: false });
    const n = zNome.parse(nome);
    const [existe] = await db()<{ id: string; ativo: boolean }[]>`
      select id, ativo from usuarios where lower(nome) = lower(${n})`;
    let id = existe?.id;
    if (existe && !existe.ativo) await db()`update usuarios set ativo = true where id = ${existe.id}`;
    if (!id) {
      const [novo] = await db()<{ id: string }[]>`insert into usuarios (nome) values (${n}) returning id`;
      id = novo.id;
    }
    await gravarUsuario(id);
    return ok(null);
  });
  if (r.ok) redirect("/pedidos");
  return r;
}

export async function renomearUsuario(usuarioId: string, nome: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso({ usuario: false });
    const id = zUuid.parse(usuarioId);
    const n = zNome.parse(nome);
    const [outro] = await db()`select 1 from usuarios where lower(nome) = lower(${n}) and id <> ${id}`;
    if (outro) return falha("Já existe alguém com esse nome.");
    await db()`update usuarios set nome = ${n} where id = ${id}`;
    refresh();
    return ok(null);
  });
}

export async function definirUsuarioAtivo(usuarioId: string, ativo: boolean): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso({ usuario: false });
    const id = zUuid.parse(usuarioId);
    await db()`update usuarios set ativo = ${z.boolean().parse(ativo)} where id = ${id}`;
    refresh();
    return ok(null);
  });
}
