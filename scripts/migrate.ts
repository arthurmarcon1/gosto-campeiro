/**
 * Aplica, em ordem, os arquivos de db/migrations que ainda não rodaram.
 * Cada arquivo roda dentro de uma transação e fica registrado em _migracoes.
 *
 *   npm run db:migrate                     (usa DATABASE_URL do .env.local)
 *   DATABASE_URL="postgresql://..." npm run db:migrate
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { criarSql, urlDoBanco } from "../lib/db/conexao";

async function main() {
  const sql = criarSql(urlDoBanco(), { max: 1 });
  const pasta = path.join(process.cwd(), "db", "migrations");
  try {
    await sql`
      create table if not exists _migracoes (
        nome        text primary key,
        aplicada_em timestamptz not null default now()
      )`;
    // No Supabase a API REST não pode ler nem esta tabela.
    await sql`alter table _migracoes enable row level security`;

    const feitas = new Set((await sql<{ nome: string }[]>`select nome from _migracoes`).map((r) => r.nome));
    const arquivos = (await readdir(pasta)).filter((a) => a.endsWith(".sql")).sort();

    let aplicadas = 0;
    for (const arquivo of arquivos) {
      if (feitas.has(arquivo)) continue;
      const conteudo = await readFile(path.join(pasta, arquivo), "utf8");
      process.stdout.write(`Aplicando ${arquivo}... `);
      await sql.begin(async (tx) => {
        await tx.unsafe(conteudo);
        await tx`insert into _migracoes (nome) values (${arquivo})`;
      });
      console.log("ok");
      aplicadas++;
    }
    console.log(aplicadas === 0 ? "Nada a aplicar: o banco já está em dia." : `${aplicadas} migração(ões) aplicada(s).`);
  } finally {
    await sql.end();
  }
}

main().catch((e: unknown) => {
  console.error("\nFalhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
