import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { temAcesso, usuarioIdDoCookie } from "@/lib/acesso/sessao";
import { db } from "@/lib/db";
import type { Usuario } from "@/lib/db/tipos";
import { EscolherNome } from "./EscolherNome";

export const metadata: Metadata = { title: "Quem é você? · Gosto Campeiro" };

export default function QuemSou() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center p-4">
      <h1 className="text-4xl uppercase leading-none text-campo">Quem é você?</h1>
      <p className="mb-5 mt-1 text-sm text-mudo">Seu nome aparece nos pedidos que você lançar.</p>
      <Suspense fallback={<p className="text-mudo">Carregando nomes…</p>}>
        <ListaNomes />
      </Suspense>
    </main>
  );
}

async function ListaNomes() {
  if (!(await temAcesso())) redirect("/entrar");
  const [usuarios, atual] = await Promise.all([
    db()<Usuario[]>`select id, nome, ativo from usuarios order by ativo desc, nome`,
    usuarioIdDoCookie(),
  ]);
  return <EscolherNome usuarios={usuarios} atualId={atual} />;
}
