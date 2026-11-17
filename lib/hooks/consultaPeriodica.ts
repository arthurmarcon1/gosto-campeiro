/**
 * Consulta periódica que economiza a cota do plano gratuito:
 * - confere a cada `intervaloMs` (4 s);
 * - PARA quando a aba está escondida ou quando ninguém mexe na tela há `inativoMs` (10 min);
 * - VOLTA na hora quando a pessoa toca na tela ou a aba volta a aparecer.
 * Sem React aqui, para dar para testar com relógio falso.
 */

export const INTERVALO_MS = 4_000;
export const INATIVO_MS = 10 * 60_000;

export function deveConsultar(p: { visivel: boolean; agora: number; ultimaInteracao: number; inativoMs?: number }): boolean {
  return p.visivel && p.agora - p.ultimaInteracao < (p.inativoMs ?? INATIVO_MS);
}

export type OpcoesConsulta = {
  verificar: () => Promise<void>;
  visivel: () => boolean;
  agora?: () => number;
  intervaloMs?: number;
  inativoMs?: number;
};

export class ConsultaPeriodica {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ultimaInteracao: number;
  private rodando = false;
  private emAndamento = false;
  private _pausada = false;
  private readonly agora: () => number;

  constructor(private readonly o: OpcoesConsulta) {
    this.agora = o.agora ?? Date.now;
    this.ultimaInteracao = this.agora();
  }

  get pausada(): boolean {
    return this._pausada;
  }

  iniciar() {
    if (this.rodando) return;
    this.rodando = true;
    this._pausada = false;
    this.ultimaInteracao = this.agora();
    this.agendar();
  }

  parar() {
    this.rodando = false;
    this.limpar();
  }

  /** Toque, tecla, rolagem: conta como "alguém está olhando". */
  interagiu() {
    this.ultimaInteracao = this.agora();
    if (this.rodando && this._pausada && this.o.visivel()) this.retomar();
  }

  /** Chamar no evento visibilitychange. */
  visibilidadeMudou() {
    if (!this.rodando) return;
    if (this.o.visivel()) {
      this.ultimaInteracao = this.agora();
      if (this._pausada) this.retomar();
    }
  }

  private retomar() {
    this._pausada = false;
    this.limpar();
    void this.passo(); // confere já, sem esperar os 4 s
  }

  private agendar() {
    this.limpar();
    if (!this.rodando) return;
    this.timer = setTimeout(() => void this.passo(), this.o.intervaloMs ?? INTERVALO_MS);
  }

  private async passo() {
    this.timer = null;
    if (!this.rodando) return;
    const pode = deveConsultar({
      visivel: this.o.visivel(),
      agora: this.agora(),
      ultimaInteracao: this.ultimaInteracao,
      inativoMs: this.o.inativoMs,
    });
    if (!pode) {
      this._pausada = true; // não agenda de novo: só volta com interagiu()/visibilidadeMudou()
      return;
    }
    if (!this.emAndamento) {
      this.emAndamento = true;
      try {
        await this.o.verificar();
      } catch {
        // quem chama trata o erro (mostra "Sem conexão"); a consulta continua
      } finally {
        this.emAndamento = false;
      }
    }
    this.agendar();
  }

  private limpar() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
