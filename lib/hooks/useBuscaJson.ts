"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Busca JSON de uma rota /api quando `url` (ou `chave`) muda.
 * Ignora respostas que chegam fora de ordem. `url` null = não busca.
 */
export function useBuscaJson<T>(url: string | null, chave?: unknown) {
  const [estado, setEstado] = useState<{ url: string | null; dados: T | null; erro: boolean }>({
    url: null,
    dados: null,
    erro: false,
  });
  const ultima = useRef(0);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!url) return;
    const pedido = ++ultima.current;
    fetch(url, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .then((dados) => pedido === ultima.current && setEstado({ url, dados, erro: false }))
      .catch(() => pedido === ultima.current && setEstado((e) => ({ ...e, url, erro: true })));
  }, [url, chave, recarga]);

  const recarregar = useCallback(() => setRecarga((n) => n + 1), []);

  // Enquanto a url nova não volta, mantém os dados anteriores (evita piscar), mas avisa que está carregando.
  return { dados: estado.dados, erro: estado.erro, carregando: estado.url !== url, recarregar };
}
