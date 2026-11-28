import postgres from "postgres";

/**
 * Cria o cliente Postgres com as conversões do projeto, num lugar só:
 * - date      → texto "YYYY-MM-DD" (sem virar Date; senão o fuso joga o domingo para sábado)
 * - time      → texto "HH:MM"
 * - numeric   → number (o Postgres manda como texto)
 * - int8      → number (count(*) etc.; os valores aqui são pequenos)
 *
 * Usado pelo app (lib/db/index.ts) e pelos scripts (migrate, seed, testes de carga).
 */
export function criarSql(url: string, opcoes: { max?: number } = {}) {
  const u = new URL(url);
  const local = ["localhost", "127.0.0.1", "::1", "db"].includes(u.hostname);
  // Poolers em modo transação não aceitam prepared statements:
  // Supabase (porta 6543) e Neon (host com "-pooler").
  const transactionPooler = u.port === "6543" || u.hostname.includes("-pooler");

  return postgres(url, {
    prepare: !transactionPooler,
    ssl: local ? false : "require",
    max: opcoes.max ?? (process.env.VERCEL ? 2 : 10),
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {},
    connection: { TimeZone: "America/Sao_Paulo" },
    types: {
      data: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
      hora: { to: 1083, from: [1083], serialize: (x: string) => x, parse: (x: string) => x.slice(0, 5) },
      numero: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      inteiro8: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
    },
  });
}

export type Sql = ReturnType<typeof criarSql>;

export function urlDoBanco(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não está definida (veja .env.example).");
  return url;
}
