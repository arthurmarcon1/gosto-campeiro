import type { Metadata } from "next";
import { TelaClientes } from "@/components/clientes/TelaClientes";

export const metadata: Metadata = { title: "Clientes · Gosto Campeiro" };

export default function Page() {
  return <TelaClientes />;
}
