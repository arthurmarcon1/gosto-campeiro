import type { Metadata } from "next";
import { TelaEncomendas } from "@/components/encomendas/TelaEncomendas";

export const metadata: Metadata = { title: "Encomendas · Gosto Campeiro" };

export default function Page() {
  return <TelaEncomendas />;
}
