"use server";

import { z } from "zod";
import { exigirAcesso } from "@/lib/acesso/sessao";
import { executar, zDia, zUuid } from "@/lib/acoes-apoio";
import { db } from "@/lib/db";
import { formatarDia } from "@/lib/dominio/dia";
import { lerValor } from "@/lib/dominio/dinheiro";
import { falha, ok, type Resultado } from "@/lib/resultado";

/** "Preparado no dia": vazio apaga a linha (= sem controle). */
export async function definirEstoque(dia: string, produtoId: string, texto: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const d = zDia.parse(dia);
    const id = zUuid.parse(produtoId);
    const vazio = texto.trim() === "";
    const qtd = vazio ? null : lerValor(texto);
    if (!vazio && (qtd === null || qtd < 0 || qtd > 100000)) return falha("Digite um número (ex.: 40 ou 12,5).");
    const [p] = await db()<{ unidade: string }[]>`select unidade from produtos where id = ${id}`;
    if (!p) return falha("Produto não encontrado.");
    if (qtd !== null && p.unidade === "un" && !Number.isInteger(qtd)) return falha("Esse produto é vendido por unidade.");
    await db()`select definir_estoque(${d}::date, ${id}::uuid, ${qtd}::numeric)`;
    return ok(null);
  }, dia);
}

/**
 * "Usar a base de produção": copia as quantidades do último domingo que tiver estoque
 * (ou, se nunca houve domingo, da última data com estoque) para o dia escolhido.
 */
export async function usarBaseDeProducao(
  dia: string,
): Promise<Resultado<{ origem: string; copiados: number; mantidos: string[] }>> {
  return executar(async () => {
    await exigirAcesso();
    const d = zDia.parse(dia);
    const sql = db();
    const [origem] = await sql<{ dia: string }[]>`
      select dia from estoque_dia
      where dia < ${d}::date
      group by dia
      order by (extract(dow from dia) = 0) desc, dia desc
      limit 1`;
    if (!origem) return falha("Ainda não há estoque definido em nenhum dia anterior.");

    const base = await sql<{ produto_id: string; quantidade: number; nome: string }[]>`
      select e.produto_id, e.quantidade, p.nome
      from estoque_dia e join produtos p on p.id = e.produto_id
      where e.dia = ${origem.dia}::date and p.ativo`;

    let copiados = 0;
    const mantidos: string[] = [];
    for (const b of base) {
      try {
        await sql`select definir_estoque(${d}::date, ${b.produto_id}::uuid, ${b.quantidade}::numeric)`;
        copiados++;
      } catch {
        // já vendeu mais do que a base: mantém o valor atual
        mantidos.push(b.nome);
      }
    }
    return ok({ origem: formatarDia(origem.dia), copiados, mantidos });
  }, dia);
}

const zProduto = z.object({
  id: zUuid.nullable(),
  nome: z.string().trim().min(1, "Digite o nome do produto.").max(60, "Nome muito comprido."),
  preco: z.number({ error: "Preço inválido." }).min(0, "Preço inválido.").max(100000),
  custo: z.number({ error: "Custo inválido." }).min(0, "Custo inválido.").max(100000),
  unidade: z.enum(["un", "kg"]),
  categoria: z
    .string()
    .trim()
    .max(40)
    .transform((s) => s || null),
  ordem: z.number().int().min(0).max(999),
});

export type DadosProduto = z.input<typeof zProduto>;

export async function salvarProduto(dados: DadosProduto): Promise<Resultado<{ id: string }>> {
  return executar(async () => {
    await exigirAcesso();
    const p = zProduto.parse(dados);
    const sql = db();
    if (p.id) {
      const r = await sql`
        update produtos set nome = ${p.nome}, preco = ${p.preco}, custo = ${p.custo}, unidade = ${p.unidade},
               categoria = ${p.categoria}, ordem = ${p.ordem}
        where id = ${p.id}`;
      if (r.count === 0) return falha("Produto não encontrado.");
      return ok({ id: p.id });
    }
    const [novo] = await sql<{ id: string }[]>`
      insert into produtos (nome, preco, custo, unidade, categoria, ordem)
      values (${p.nome}, ${p.preco}, ${p.custo}, ${p.unidade}, ${p.categoria}, ${p.ordem})
      returning id`;
    return ok({ id: novo.id });
  });
}

export async function definirProdutoAtivo(produtoId: string, ativo: boolean): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    await db()`update produtos set ativo = ${z.boolean().parse(ativo)} where id = ${zUuid.parse(produtoId)}`;
    return ok(null);
  });
}

/** Excluir só se nunca foi vendido (o normal é desligar "No cardápio"). */
export async function excluirProduto(produtoId: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    const id = zUuid.parse(produtoId);
    const r = await db()`
      delete from produtos p
      where p.id = ${id} and not exists (select 1 from pedido_itens i where i.produto_id = p.id)`;
    if (r.count === 0) return falha("Esse produto já foi vendido. Desligue \"No cardápio\" em vez de excluir.");
    return ok(null);
  });
}
