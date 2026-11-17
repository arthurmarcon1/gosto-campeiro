import { Suspense } from "react";
import { CascaDemo } from "@/components/casca/CascaDemo";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<p className="p-5 text-mudo">Carregando…</p>}>
      <CascaDemo>{children}</CascaDemo>
    </Suspense>
  );
}
