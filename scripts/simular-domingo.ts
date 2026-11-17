/**
 * Simula um domingo cheio: 3 pessoas lançando N pedidos variados ao longo de M minutos,
 * pelas mesmas funções do banco que o app usa. Só no banco local.
 *
 *   npm run simular:domingo -- --dia=2026-11-29 --pedidos=80 --minutos=5
 *   (--status mexe nos status no fim: parte em preparo, pronta e finalizada)
 */
import { criarSql, urlDoBanco } from "../lib/db/conexao";
import { diaDeVendaPadrao } from "../lib/dominio/dia";

function arg(nome: string, padrao: string): string {
  const a = process.argv.find((x) => x.startsWith(`--${nome}=`));
  return a ? a.slice(nome.length + 3) : padrao;
}

const NOMES = [
  "Maria", "João", "Ana Paula", "Carlos", "Dona Teresa", "Seu Pedro", "Luiza", "Fernando", "Juliana", "Roberto",
  "Patrícia", "Marcos", "Cláudia", "Tiago", "Beatriz", "Eduardo", "Rosa", "Gabriel", "Helena", "Vitor",
  "Sandra", "Paulo", "Aline", "Renato", "Camila", "Diego", "Lúcia", "André", "Simone", "Rafael",
];
const RUAS = ["Rua Pinheiro Machado", "Av. Getúlio Vargas", "Rua Tiradentes", "Rua Sete de Setembro", "Rua Benjamin Constant"];

const sorteio = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const url = urlDoBanco();
  if (!/localhost|127\.0\.0\.1/.test(url) && !process.argv.includes("--forcar")) {
    throw new Error("A simulação grava pedidos de mentira: rode só no banco local.");
  }
  const dia = arg("dia", diaDeVendaPadrao());
  const total = Number(arg("pedidos", "80"));
  const minutos = Number(arg("minutos", "5"));
  const mexerStatus = process.argv.includes("--status");

  const sql = criarSql(url, { max: 4 });
  try {
    const produtos = await sql<{ id: string; nome: string; unidade: string }[]>`
      select id, nome, unidade from produtos where ativo order by ordem`;
    const usuarios = await sql<{ id: string; nome: string }[]>`select id, nome from usuarios where ativo`;
    const porNome = (n: string) => produtos.find((p) => p.nome.startsWith(n));

    // Base de produção, se o dia ainda não tiver estoque
    const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from estoque_dia where dia = ${dia}`;
    if (n === 0) {
      const base: Array<[string, number]> = [["Frango assado", 60], ["Risoto", 140], ["Costela desossada", 25], ["Maionese", 60], ["Pudim", 12]];
      for (const [nome, qtd] of base) {
        const p = porNome(nome);
        if (p) await sql`insert into estoque_dia (dia, produto_id, quantidade) values (${dia}, ${p.id}, ${qtd})`;
      }
      console.log(`Base de produção criada para ${dia}.`);
    }

    const intervalo = (minutos * 60_000) / total;
    let ok = 0;
    let semEstoque = 0;
    const inicio = Date.now();

    const lancar = async (i: number) => {
      const itens: Array<{ produto_id: string; quantidade: number }> = [];
      const add = (nome: string, q: number) => {
        const p = porNome(nome);
        if (p) itens.push({ produto_id: p.id, quantidade: q });
      };
      if (Math.random() < 0.8) add("Risoto", 1 + Math.floor(Math.random() * 3));
      if (Math.random() < 0.55) add("Frango assado", 1);
      if (Math.random() < 0.25) add("Costela desossada", sorteio([0.5, 1, 1.5, 2]));
      if (Math.random() < 0.35) add("Maionese", 1);
      if (Math.random() < 0.15) add("Pudim", 1);
      if (Math.random() < 0.15) add("Coxa e sobrecoxa", 2);
      if (itens.length === 0) add("Risoto", 1);

      const entrega = Math.random() < 0.3;
      const comTelefone = Math.random() < 0.5;
      const pagamento = Math.random() < 0.04 ? "fiado" : sorteio(["pix", "pix", "pix", "dinheiro", "cartao"]);
      const pedido = {
        dia,
        usuario_id: usuarios[i % usuarios.length]?.id,
        cliente_nome: `${sorteio(NOMES)} ${i}`,
        cliente_telefone: comTelefone ? `55999${String(10000 + i).padStart(6, "0")}` : "",
        canal: sorteio(["whatsapp", "whatsapp", "whatsapp", "whatsapp", "ligacao", "instagram"]),
        tipo: entrega ? "entrega" : "retirada",
        endereco: entrega ? `${sorteio(RUAS)}, ${100 + i}` : "",
        horario: Math.random() < 0.6 ? `${sorteio(["11", "11", "12", "12", "13"])}:${sorteio(["00", "15", "30", "45"])}` : "",
        taxa_entrega: entrega ? 10 : 0,
        pagamento,
        pago: pagamento !== "fiado" && Math.random() < 0.5,
        observacoes: Math.random() < 0.1 ? "Sem cebola na maionese" : "",
        itens,
      };
      try {
        await sql`select numero from criar_pedido(${sql.json(pedido)}::jsonb)`;
        ok++;
      } catch (e) {
        if (String((e as Error).message).startsWith("ESTOQUE_INSUFICIENTE")) semEstoque++;
        else throw e;
      }
    };

    // 3 pessoas lançando ao mesmo tempo
    const filas = [0, 1, 2].map(async (pessoa) => {
      for (let i = pessoa; i < total; i += 3) {
        await espera(intervalo * 3 * (0.5 + Math.random()));
        await lancar(i);
      }
    });
    await Promise.all(filas);

    if (mexerStatus) {
      await sql`update pedidos set status = 'finalizado', pago = (pagamento <> 'fiado') where dia = ${dia} and status = 'novo' and numero % 3 = 0`;
      await sql`update pedidos set status = 'pronto' where dia = ${dia} and status = 'novo' and numero % 5 = 1`;
      await sql`update pedidos set status = 'preparo' where dia = ${dia} and status = 'novo' and numero % 4 = 2`;
    }

    const s = ((Date.now() - inicio) / 1000).toFixed(0);
    console.log(`${ok} pedidos lançados em ${s} s para ${dia}; ${semEstoque} recusados por falta de estoque.`);
  } finally {
    await sql.end();
  }
}

main().catch((e: unknown) => {
  console.error("Falhou:", e instanceof Error ? e.message : e);
  process.exit(1);
});
