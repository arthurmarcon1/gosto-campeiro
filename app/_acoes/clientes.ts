"use server";

import ExcelJS from "exceljs";
import { z } from "zod";
import { exigirAcesso } from "@/lib/acesso/sessao";
import { executar } from "@/lib/acoes-apoio";
import { db } from "@/lib/db";
import { lerCsv } from "@/lib/dominio/importacao";
import { falha, ok, type Resultado } from "@/lib/resultado";

const MAX_LINHAS = 5000;

function textoCelula(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "object") {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if ("text" in v && typeof v.text === "string") return v.text; // hyperlink
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("result" in v) return v.result == null ? "" : String(v.result); // fórmula
    return "";
  }
  return String(v);
}

/** Lê .xlsx ou .csv e devolve as linhas como texto (a 1ª costuma ser o cabeçalho). */
export async function lerPlanilha(form: FormData): Promise<Resultado<{ linhas: string[][] }>> {
  return executar(async () => {
    await exigirAcesso();
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) return falha("Escolha um arquivo .xlsx ou .csv.");
    const nome = arquivo.name.toLowerCase();
    let linhas: string[][];
    if (nome.endsWith(".csv") || nome.endsWith(".txt")) {
      const bytes = new Uint8Array(await arquivo.arrayBuffer());
      let texto = new TextDecoder("utf-8").decode(bytes);
      // CSV antigo do Excel em Windows-1252 vira "�": tenta de novo nessa codificação
      if (texto.includes("�")) texto = new TextDecoder("windows-1252").decode(bytes);
      linhas = lerCsv(texto);
    } else if (nome.endsWith(".xlsx")) {
      const livro = new ExcelJS.Workbook();
      await livro.xlsx.load(await arquivo.arrayBuffer());
      const aba = livro.worksheets[0];
      if (!aba) return falha("A planilha está vazia.");
      linhas = [];
      aba.eachRow({ includeEmpty: false }, (row) => {
        const valores = Array.isArray(row.values) ? row.values.slice(1) : [];
        linhas.push(valores.map((v) => textoCelula(v as ExcelJS.CellValue).trim()));
      });
    } else {
      return falha("Formato não aceito: use .xlsx ou .csv (no Excel: Salvar como → CSV).");
    }
    if (linhas.length === 0) return falha("Não encontrei linhas na planilha.");
    if (linhas.length > MAX_LINHAS) return falha(`A planilha tem mais de ${MAX_LINHAS} linhas. Divida em partes.`);
    return ok({ linhas });
  });
}

const zLote = z
  .array(
    z.object({
      nome: z.string().trim().min(1).max(80),
      telefone: z.string().regex(/^\d{10,11}$/),
      endereco: z.string().max(200).nullable(),
    }),
  )
  .max(500);

/** Grava um lote (upsert por telefone). Nome é atualizado; endereço só se vier preenchido. */
export async function importarClientes(lote: z.input<typeof zLote>): Promise<Resultado<{ importados: number; atualizados: number }>> {
  return executar(async () => {
    await exigirAcesso();
    const l = zLote.parse(lote);
    if (l.length === 0) return ok({ importados: 0, atualizados: 0 });
    const r = await db()<{ inserido: boolean }[]>`
      insert into clientes (telefone, nome, endereco)
      select * from unnest(${l.map((c) => c.telefone)}::text[], ${l.map((c) => c.nome)}::text[], ${l.map((c) => c.endereco)}::text[])
      on conflict (telefone) do update
        set nome = excluded.nome, endereco = coalesce(excluded.endereco, clientes.endereco)
      returning (xmax = 0) as inserido`;
    const importados = r.filter((x) => x.inserido).length;
    return ok({ importados, atualizados: r.length - importados });
  });
}
