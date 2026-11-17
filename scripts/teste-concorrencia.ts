/**
 * Teste de concorrência (critério de aceite 2):
 *  A) estoque 1 de um produto e 10 criar_pedido simultâneos, cada um na sua conexão:
 *     deve sair exatamente 1 pedido e 9 ESTOQUE_INSUFICIENTE.
 *  B) 20 pedidos simultâneos sem limite de estoque: números 1..20 sem repetir.
 *  C) 10 edições simultâneas aumentando o mesmo produto até o limite: estoque nunca negativo.
 * Usa um dia de teste (2099-01-04) e um produto temporário, e apaga tudo no fim.
 *
 *   npm run teste:concorrencia
 */
import { criarSql, urlDoBanco, type Sql } from "../lib/db/conexao";

const DIA = "2099-01-04";

function conferir(condicao: boolean, texto: string) {
  console.log(`${condicao ? "  ok " : "FALHOU"} ${texto}`);
  if (!condicao) process.exitCode = 1;
}

async function main() {
  const url = urlDoBanco();
  if (!/localhost|127\.0\.0\.1/.test(url) && !process.argv.includes("--forcar")) {
    throw new Error("Este teste grava dados: rode só no banco local (ou use --forcar).");
  }
  const admin = criarSql(url, { max: 1 });
  const conexoes: Sql[] = Array.from({ length: 20 }, () => criarSql(url, { max: 1 }));
  let produtoId = "";

  try {
    await limpar(admin);
    const [p] = await admin<{ id: string }[]>`
      insert into produtos (nome, preco, unidade, ativo) values ('TESTE concorrência', 10, 'un', false) returning id`;
    produtoId = p.id;
    const pedido = (n: number, qtd = 1) => ({
      dia: DIA,
      cliente_nome: `Teste ${n}`,
      itens: [{ produto_id: produtoId, quantidade: qtd }],
    });

    // ---------- A ----------
    console.log("A) Estoque 1, 10 pedidos ao mesmo tempo (conexões separadas)");
    await admin`insert into estoque_dia (dia, produto_id, quantidade) values (${DIA}, ${produtoId}, 1)`;
    // garante as 10 conexões abertas antes do disparo
    await Promise.all(conexoes.slice(0, 10).map((c) => c`select 1`));
    const resultadosA = await Promise.allSettled(
      conexoes.slice(0, 10).map((c, i) => c`select numero from criar_pedido(${c.json(pedido(i))}::jsonb)`),
    );
    const okA = resultadosA.filter((r) => r.status === "fulfilled");
    const erroEstoque = resultadosA.filter(
      (r) => r.status === "rejected" && String((r.reason as Error).message).startsWith("ESTOQUE_INSUFICIENTE"),
    );
    conferir(okA.length === 1, `pedidos salvos: ${okA.length} (esperado 1)`);
    conferir(erroEstoque.length === 9, `recusados por estoque: ${erroEstoque.length} (esperado 9)`);
    const [{ restante }] = await admin<{ restante: number }[]>`
      select restante from estoque_restante where dia = ${DIA} and produto_id = ${produtoId}`;
    conferir(restante === 0, `restante no banco: ${restante} (esperado 0)`);

    // ---------- B ----------
    console.log("B) 20 pedidos ao mesmo tempo sem limite de estoque");
    await admin`delete from estoque_dia where dia = ${DIA}`;
    await Promise.all(conexoes.map((c) => c`select 1`));
    const resultadosB = await Promise.allSettled(
      conexoes.map((c, i) => c<{ numero: number }[]>`select numero from criar_pedido(${c.json(pedido(100 + i))}::jsonb)`),
    );
    const numeros = resultadosB.flatMap((r) => (r.status === "fulfilled" ? [r.value[0].numero] : []));
    const todos = (await admin<{ numero: number }[]>`select numero from pedidos where dia = ${DIA} order by numero`).map(
      (r) => r.numero,
    );
    conferir(numeros.length === 20, `pedidos salvos: ${numeros.length} (esperado 20)`);
    conferir(new Set(todos).size === todos.length, `números sem repetir: ${todos.join(", ")}`);
    conferir(todos.join(",") === Array.from({ length: 21 }, (_, i) => i + 1).join(","), "sequência 1..21 sem buracos");

    // ---------- C ----------
    console.log("C) 10 edições ao mesmo tempo disputando 5 unidades");
    const ids = (await admin<{ id: string }[]>`select id from pedidos where dia = ${DIA} order by numero limit 10`).map(
      (r) => r.id,
    );
    // estoque = o que já foi vendido + 5 de folga
    const [{ vendido }] = await admin<{ vendido: number }[]>`
      select coalesce(sum(i.quantidade), 0) as vendido from pedido_itens i join pedidos p on p.id = i.pedido_id
      where p.dia = ${DIA} and p.status <> 'cancelado'`;
    await admin`insert into estoque_dia (dia, produto_id, quantidade) values (${DIA}, ${produtoId}, ${vendido + 5})`;
    const resultadosC = await Promise.allSettled(
      ids.map((id, i) =>
        conexoes[i]`select numero from editar_pedido(${id}::uuid, ${conexoes[i].json(pedido(200 + i, 2))}::jsonb)`,
      ),
    );
    const okC = resultadosC.filter((r) => r.status === "fulfilled").length;
    const [{ restante: restC }] = await admin<{ restante: number }[]>`
      select restante from estoque_restante where dia = ${DIA} and produto_id = ${produtoId}`;
    conferir(okC === 5, `edições aceitas: ${okC} (esperado 5: cada uma soma +1)`);
    conferir(restC === 0, `restante: ${restC} (esperado 0, nunca negativo)`);
  } finally {
    await limpar(admin, produtoId);
    await Promise.all(conexoes.map((c) => c.end()));
    await admin.end();
  }
  console.log(process.exitCode ? "\nAlgum teste falhou." : "\nTudo certo.");
}

async function limpar(sql: Sql, produtoId?: string) {
  await sql`delete from pedidos where dia = ${DIA}`;
  await sql`delete from estoque_dia where dia = ${DIA}`;
  await sql`delete from contador_dia where dia = ${DIA}`;
  if (produtoId) await sql`delete from produtos where id = ${produtoId}`;
  await sql`delete from produtos where nome = 'TESTE concorrência'`;
}

main().catch((e: unknown) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
