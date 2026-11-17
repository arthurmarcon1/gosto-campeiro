import type { MetadataRoute } from "next";

/** Instalar na tela inicial (PWA). Sem cache offline por enquanto. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gosto Campeiro",
    short_name: "Gosto Campeiro",
    description: "Central de pedidos do Gosto Campeiro",
    start_url: "/pedidos",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#EDF0EA",
    theme_color: "#2F5D3A",
    lang: "pt-BR",
    icons: [
      { src: "/icones/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
