"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DadosDia } from "@/lib/db/tipos";
import { ConsultaPeriodica } from "./consultaPeriodica";

export type EstadoDados = {
  dados: DadosDia | null;
  /** A última consulta falhou: "Sem conexão, os dados podem estar desatualizados". */
  semConexao: boolean;
  /** Quando os dados foram conferidos com o servidor pela última vez (ms). */
  atualizadoEm: number | null;
  carregando: boolean;
  /** Busca de novo agora (usar depois de gravar). */
  recarregar: () => Promise<void>;
};

class SemAcesso extends Error {}

async function buscarJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
  if (r.status === 401) throw new SemAcesso();
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
}

/**
 * Dados de um dia de venda, atualizados entre aparelhos:
 * confere /api/versao a cada 4 s e só baixa /api/dia quando a versão muda.
 * Para com a aba escondida ou após 10 min parada (ConsultaPeriodica).
 */
export function useDadosDoDia(dia: string): EstadoDados {
  const [dados, setDados] = useState<DadosDia | null>(null);
  const [semConexao, setSemConexao] = useState(false);
  const [atualizadoEm, setAtualizadoEm] = useState<number | null>(null);
  const router = useRouter();
  const versao = useRef<string | null>(null);
  const diaAtual = useRef(dia);

  const carregar = useCallback(async (d: string) => {
    try {
      const novo = await buscarJson<DadosDia>(`/api/dia/${d}`);
      if (diaAtual.current !== d) return; // trocaram de dia no meio
      versao.current = novo.versao;
      setDados(novo);
      setSemConexao(false);
      setAtualizadoEm(Date.now());
    } catch (e) {
      // Sessão caiu (código da loja trocado ou nome desativado): volta para o começo.
      if (e instanceof SemAcesso) router.replace("/entrar");
      else if (diaAtual.current === d) setSemConexao(true);
      throw e;
    }
  }, [router]);

  const verificar = useCallback(async () => {
    const d = diaAtual.current;
    try {
      const { versao: v } = await buscarJson<{ versao: string }>(`/api/versao/${d}`);
      if (diaAtual.current !== d) return;
      if (v !== versao.current) await carregar(d);
      else {
        setSemConexao(false);
        setAtualizadoEm(Date.now());
      }
    } catch (e) {
      if (e instanceof SemAcesso) router.replace("/entrar");
      else if (diaAtual.current === d) setSemConexao(true);
      throw e;
    }
  }, [carregar, router]);

  // Troca de dia: busca o novo (enquanto isso, os dados do dia anterior não aparecem).
  useEffect(() => {
    diaAtual.current = dia;
    versao.current = null;
    carregar(dia).catch(() => {});
  }, [dia, carregar]);

  // Consulta periódica com pausa (aba escondida / 10 min parada).
  useEffect(() => {
    const consulta = new ConsultaPeriodica({
      verificar,
      visivel: () => document.visibilityState === "visible",
    });
    consulta.iniciar();
    const interagiu = () => consulta.interagiu();
    const visibilidade = () => consulta.visibilidadeMudou();
    const eventos = ["pointerdown", "keydown", "touchstart", "wheel", "scroll"] as const;
    eventos.forEach((ev) => window.addEventListener(ev, interagiu, { passive: true }));
    document.addEventListener("visibilitychange", visibilidade);
    return () => {
      consulta.parar();
      eventos.forEach((ev) => window.removeEventListener(ev, interagiu));
      document.removeEventListener("visibilitychange", visibilidade);
    };
  }, [verificar]);

  const recarregar = useCallback(() => carregar(diaAtual.current).catch(() => {}), [carregar]);

  const doDia = dados && dados.dia === dia ? dados : null;
  return { dados: doDia, semConexao, atualizadoEm, carregando: !doDia && !semConexao, recarregar };
}
