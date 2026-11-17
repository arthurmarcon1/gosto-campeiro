"use server";

import { z } from "zod";
import { exigirAcesso } from "@/lib/acesso/sessao";
import { executar, zDia, zUuid } from "@/lib/acoes-apoio";
import { db } from "@/lib/db";
import { falha, ok, type Resultado } from "@/lib/resultado";

const zDespesa = z.object({
  id: zUuid.nullable(),
  dia: zDia,
  descricao: z.string().trim().min(1, "Descreva a despesa (ex.: gás).").max(80, "Descrição muito comprida."),
  categoria: z
    .string()
    .trim()
    .max(40)
    .transform((s) => s || null),
  valor: z.number({ error: "Valor inválido." }).positive("O valor precisa ser maior que zero.").max(1_000_000),
});

export type EntradaDespesa = z.input<typeof zDespesa>;

export async function salvarDespesa(entrada: EntradaDespesa): Promise<Resultado> {
  return executar(async () => {
    const { usuarioId } = await exigirAcesso();
    const d = zDespesa.parse(entrada);
    if (d.id) {
      const r = await db()`
        update despesas set descricao = ${d.descricao}, categoria = ${d.categoria}, valor = ${d.valor}
        where id = ${d.id}`;
      if (r.count === 0) return falha("Essa despesa não existe mais.");
    } else {
      await db()`
        insert into despesas (dia, descricao, categoria, valor, criado_por)
        values (${d.dia}::date, ${d.descricao}, ${d.categoria}, ${d.valor}, ${usuarioId})`;
    }
    return ok(null);
  });
}

export async function apagarDespesa(id: string): Promise<Resultado> {
  return executar(async () => {
    await exigirAcesso();
    await db()`delete from despesas where id = ${zUuid.parse(id)}`;
    return ok(null);
  });
}
