import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Figtree } from "next/font/google";
import "./globals.css";

const display = Barlow_Condensed({
  variable: "--fonte-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const texto = Figtree({
  variable: "--fonte-texto",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Gosto Campeiro",
  description: "Central de pedidos do Gosto Campeiro",
  applicationName: "Gosto Campeiro",
  appleWebApp: { capable: true, title: "Gosto Campeiro", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Com o teclado aberto, a tela encolhe e o botão "Salvar pedido" continua visível.
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#2F5D3A" },
    { media: "(prefers-color-scheme: dark)", color: "#111512" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${texto.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
