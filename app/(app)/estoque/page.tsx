import type { Metadata } from "next";
import { TelaEstoque } from "@/components/estoque/TelaEstoque";

export const metadata: Metadata = { title: "Estoque · Gosto Campeiro" };

export default function Page() {
  return <TelaEstoque />;
}
