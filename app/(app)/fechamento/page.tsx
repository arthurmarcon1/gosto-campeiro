import type { Metadata } from "next";
import { TelaFechamento } from "@/components/fechamento/TelaFechamento";

export const metadata: Metadata = { title: "Fechamento · Gosto Campeiro" };

export default function Page() {
  return <TelaFechamento />;
}
