import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppProvider } from "@/components/casca/AppProvider";
import { acessoLivre } from "@/lib/acesso/config";
import { usuarioAtual } from "@/lib/acesso/sessao";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<p className="p-5 text-mudo">Carregando…</p>}>
      <Casca>{children}</Casca>
    </Suspense>
  );
}

async function Casca({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/quem-sou");
  return (
    <AppProvider usuario={usuario} acessoLivre={acessoLivre()}>
      {children}
    </AppProvider>
  );
}
