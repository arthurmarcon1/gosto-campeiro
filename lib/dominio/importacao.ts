import { normalizarTelefone } from "./telefone";

/**
 * Lê CSV (separador ; ou , detectado pela 1ª linha), com aspas e quebra de linha dentro de aspas.
 * O Excel brasileiro salva CSV com ";".
 */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, "");
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (aspas) {
      if (c === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && limpo[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }
  return linhas.filter((l) => l.some((c) => c.trim() !== ""));
}

export type Mapeamento = { nome: number; telefone: number; endereco: number | null };
export type ClienteImportado = { nome: string; telefone: string; endereco: string | null };

/** Adivinha as colunas pelo cabeçalho ("Nome", "Telefone"/"Celular"/"WhatsApp", "Endereço"). */
export function adivinharColunas(cabecalho: readonly string[]): Mapeamento {
  const norm = cabecalho.map((c) =>
    c
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .trim(),
  );
  const achar = (...chaves: string[]) => norm.findIndex((c) => chaves.some((k) => c.includes(k)));
  const nome = achar("nome", "cliente");
  const telefone = achar("telefone", "celular", "whats", "fone", "tel");
  const endereco = achar("endereco", "rua", "end");
  return { nome: Math.max(0, nome), telefone: telefone >= 0 ? telefone : Math.min(1, cabecalho.length - 1), endereco: endereco >= 0 ? endereco : null };
}

/**
 * Normaliza as linhas para importar: telefone só com dígitos (10 ou 11), nome obrigatório.
 * Telefone repetido na planilha: fica a última linha. Devolve também quantas foram ignoradas.
 */
export function prepararClientes(
  linhas: readonly (readonly string[])[],
  m: Mapeamento,
): { clientes: ClienteImportado[]; ignorados: number } {
  const porTelefone = new Map<string, ClienteImportado>();
  let ignorados = 0;
  for (const l of linhas) {
    const nome = (l[m.nome] ?? "").trim().replace(/\s+/g, " ");
    const telefone = normalizarTelefone(l[m.telefone] ?? "");
    const endereco = m.endereco === null ? null : (l[m.endereco] ?? "").trim() || null;
    if (!nome || (telefone.length !== 10 && telefone.length !== 11)) {
      ignorados++;
      continue;
    }
    if (porTelefone.has(telefone)) ignorados++;
    porTelefone.set(telefone, { nome: nome.slice(0, 80), telefone, endereco: endereco?.slice(0, 200) ?? null });
  }
  return { clientes: [...porTelefone.values()], ignorados };
}
