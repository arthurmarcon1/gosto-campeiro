// Confere se a DATABASE_URL conecta: versão do Postgres, hora e fuso da sessão.
import { criarSql, urlDoBanco } from "../lib/db/conexao";

const sql = criarSql(urlDoBanco(), { max: 1 });
try {
  const [r] = await sql`select version() as versao, now()::text as agora, current_setting('TimeZone') as fuso`;
  console.log(r);
} catch (e) {
  console.error("Não conectou:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await sql.end();
}
