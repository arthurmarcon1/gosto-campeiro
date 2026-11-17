import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConsultaPeriodica, deveConsultar, INATIVO_MS, INTERVALO_MS } from "./consultaPeriodica";

describe("deveConsultar", () => {
  it("só com a aba visível e alguém mexendo nos últimos 10 min", () => {
    expect(deveConsultar({ visivel: true, agora: 1000, ultimaInteracao: 0 })).toBe(true);
    expect(deveConsultar({ visivel: false, agora: 1000, ultimaInteracao: 0 })).toBe(false);
    expect(deveConsultar({ visivel: true, agora: INATIVO_MS, ultimaInteracao: 0 })).toBe(false);
  });
});

describe("ConsultaPeriodica", () => {
  let visivel = true;
  let verificar: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let c: ConsultaPeriodica;

  beforeEach(() => {
    vi.useFakeTimers();
    visivel = true;
    verificar = vi.fn(async () => {});
    c = new ConsultaPeriodica({ verificar, visivel: () => visivel, agora: () => Date.now() });
  });
  afterEach(() => {
    c.parar();
    vi.useRealTimers();
  });

  it("confere a cada 4 s", async () => {
    c.iniciar();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS * 3);
    expect(verificar).toHaveBeenCalledTimes(3);
  });

  it("para com a aba escondida e volta na hora quando aparece", async () => {
    c.iniciar();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS);
    expect(verificar).toHaveBeenCalledTimes(1);

    visivel = false;
    c.visibilidadeMudou();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS * 10);
    expect(verificar).toHaveBeenCalledTimes(1); // nada enquanto escondida
    expect(c.pausada).toBe(true);

    visivel = true;
    c.visibilidadeMudou();
    await vi.advanceTimersByTimeAsync(0);
    expect(verificar).toHaveBeenCalledTimes(2); // conferiu na hora
    expect(c.pausada).toBe(false);
    await vi.advanceTimersByTimeAsync(INTERVALO_MS);
    expect(verificar).toHaveBeenCalledTimes(3);
  });

  it("para depois de 10 min sem ninguém mexer e volta ao tocar na tela", async () => {
    c.iniciar();
    await vi.advanceTimersByTimeAsync(INATIVO_MS + INTERVALO_MS * 5);
    const ate10min = verificar.mock.calls.length;
    // na checagem dos 10 min exatos já pausa: 149 consultas
    expect(ate10min).toBe(INATIVO_MS / INTERVALO_MS - 1);
    expect(c.pausada).toBe(true);

    await vi.advanceTimersByTimeAsync(INTERVALO_MS * 50);
    expect(verificar).toHaveBeenCalledTimes(ate10min); // parada de verdade

    c.interagiu();
    await vi.advanceTimersByTimeAsync(0);
    expect(verificar).toHaveBeenCalledTimes(ate10min + 1);
    await vi.advanceTimersByTimeAsync(INTERVALO_MS);
    expect(verificar).toHaveBeenCalledTimes(ate10min + 2);
  });

  it("interagir enquanto ativa não dispara consulta extra", async () => {
    c.iniciar();
    c.interagiu();
    c.interagiu();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS);
    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it("erro na consulta não interrompe as próximas", async () => {
    verificar.mockRejectedValueOnce(new Error("rede"));
    c.iniciar();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS * 2);
    expect(verificar).toHaveBeenCalledTimes(2);
  });

  it("parar() encerra de vez", async () => {
    c.iniciar();
    c.parar();
    c.interagiu();
    await vi.advanceTimersByTimeAsync(INTERVALO_MS * 5);
    expect(verificar).not.toHaveBeenCalled();
  });
});
