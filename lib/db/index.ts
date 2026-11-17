import "server-only";
import { criarSql, urlDoBanco, type Sql } from "./conexao";

// Um único cliente reaproveitado entre requisições (e entre recargas do `next dev`).
const global = globalThis as unknown as { __gostoSql?: Sql };

export function db(): Sql {
  if (!global.__gostoSql) global.__gostoSql = criarSql(urlDoBanco());
  return global.__gostoSql;
}

export type { Sql };
