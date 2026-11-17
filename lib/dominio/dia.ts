/** Fuso do negócio. O "dia de venda" é a data local, nunca UTC. */
export const FUSO = "America/Sao_Paulo";

const partesFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function partes(agora: Date) {
  const p = Object.fromEntries(partesFmt.formatToParts(agora).map((x) => [x.type, x.value]));
  return { ano: p.year, mes: p.month, dia: p.day, hora: p.hour, minuto: p.minute };
}

/** Hoje em America/Sao_Paulo, "YYYY-MM-DD". */
export function hoje(agora: Date = new Date()): string {
  const p = partes(agora);
  return `${p.ano}-${p.mes}-${p.dia}`;
}

/** Hora local "HH:MM" em America/Sao_Paulo. */
export function horaAgora(agora: Date = new Date()): string {
  const p = partes(agora);
  return `${p.hora}:${p.minuto}`;
}

export function diaValido(dia: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return false;
  const [a, m, d] = dia.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Conta de datas sem fuso (usa meio-dia UTC só como apoio). */
function paraData(dia: string): Date {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d, 12));
}

function deData(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function somarDias(dia: string, n: number): string {
  const dt = paraData(dia);
  dt.setUTCDate(dt.getUTCDate() + n);
  return deData(dt);
}

/** 0 = domingo ... 6 = sábado */
export function diaDaSemana(dia: string): number {
  return paraData(dia).getUTCDay();
}

export function ehDomingo(dia: string): boolean {
  return diaDaSemana(dia) === 0;
}

/** Próximo domingo DEPOIS de `dia` (se `dia` é domingo, o da semana seguinte). */
export function proximoDomingo(dia: string = hoje()): string {
  const dow = diaDaSemana(dia);
  return somarDias(dia, dow === 0 ? 7 : 7 - dow);
}

/** Dia de venda padrão: hoje se for domingo; senão, o próximo domingo. */
export function diaDeVendaPadrao(agora: Date = new Date()): string {
  const h = hoje(agora);
  return ehDomingo(h) ? h : proximoDomingo(h);
}

/** Domingo anterior a `dia` (se `dia` é domingo, o da semana passada). */
export function domingoAnterior(dia: string): string {
  const dow = diaDaSemana(dia);
  return somarDias(dia, dow === 0 ? -7 : -dow);
}

const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** "22/11" */
export function formatarDiaCurto(dia: string): string {
  const [, m, d] = dia.split("-");
  return `${d}/${m}`;
}

/** "domingo 22/11" */
export function formatarDia(dia: string): string {
  return `${NOMES_DIA[diaDaSemana(dia)]} ${formatarDiaCurto(dia)}`;
}

/** "domingo, 22/11" (usado na mensagem para o cliente) */
export function formatarDiaComVirgula(dia: string): string {
  return `${NOMES_DIA[diaDaSemana(dia)]}, ${formatarDiaCurto(dia)}`;
}

/** "22/11/2026" */
export function formatarDiaCompleto(dia: string): string {
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}`;
}

/** "2026-11" → "novembro de 2026" */
export function formatarMes(mes: string): string {
  const [a, m] = mes.split("-").map(Number);
  const nome = new Date(Date.UTC(a, m - 1, 1, 12)).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });
  return `${nome} de ${a}`;
}

/** Primeiro e último dia de um mês "YYYY-MM". */
export function limitesDoMes(mes: string): { inicio: string; fim: string } {
  const [a, m] = mes.split("-").map(Number);
  const inicio = `${mes}-01`;
  const fim = deData(new Date(Date.UTC(a, m, 0, 12)));
  return { inicio, fim };
}

/** Os domingos que ainda vêm (incluindo hoje se for domingo). */
export function proximosDomingos(qtd: number, agora: Date = new Date()): string[] {
  const lista: string[] = [];
  let d = diaDeVendaPadrao(agora);
  for (let i = 0; i < qtd; i++) {
    lista.push(d);
    d = somarDias(d, 7);
  }
  return lista;
}
