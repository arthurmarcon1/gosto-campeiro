/**
 * Sobe o cardápio real e os nomes de quem usa (db/seed_inicial.sql).
 * Em produção, rodar uma vez só. Se já houver produtos, não faz nada
 * (para não duplicar o cardápio), a não ser com --forcar.
 *
 *   npm run db:seed
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { criarSql, urlDoBanco } from "../lib/db/conexao";

async function main() {
  const forcar = process.argv.includes("--forcar");
  const sql = criarSql(urlDoBanco(), { max: 1 });
  try {
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from produtos`;
    if (n > 0 && !forcar) {
      console.log(`Já existem ${n} produtos. Nada foi feito (use --forcar para rodar mesmo assim).`);
      return;
    }
    const conteudo = await readFile(path.join(process.cwd(), "db", "seed_inicial.sql"), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(conteudo);
    });
    const produtos = await sql<{ nome: string; preco: number; unidade: string }[]>`
      select nome, preco, unidade from produtos order by ordem, nome`;
    const usuarios = await sql<{ nome: string }[]>`select nome from usuarios order by nome`;
    console.log("Cardápio:");
    for (const p of produtos) console.log(`  ${p.nome} · R$ ${p.preco.toFixed(2)}${p.unidade === "kg" ? "/kg" : ""}`);
    console.log("Quem usa:", usuarios.map((u) => u.nome).join(", "));
  } finally {
    await sql.end();
  }
}

main().catch((e: unknown) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
