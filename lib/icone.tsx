import { ImageResponse } from "next/og";

/**
 * Ícone provisório "GC" (verde campo). Para usar os ícones reais:
 * coloque os PNGs em public/icones/ e troque os caminhos em app/manifest.ts
 * (e apague app/icon.tsx, app/apple-icon.tsx e app/icones/).
 */
export function desenharIcone(tamanho: number, margem = 0) {
  const lado = tamanho - margem * 2;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#2F5D3A" }}>
        <div
          style={{
            width: lado,
            height: lado,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFFFFF",
            fontSize: lado * 0.5,
            fontWeight: 700,
            letterSpacing: -lado * 0.02,
            borderBottom: `${Math.max(2, Math.round(lado * 0.06))}px solid #B45309`,
          }}
        >
          GC
        </div>
      </div>
    ),
    { width: tamanho, height: tamanho },
  );
}
