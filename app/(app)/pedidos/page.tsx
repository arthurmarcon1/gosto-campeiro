import type { Metadata } from "next";
import { TelaPedidos } from "@/components/pedidos/TelaPedidos";

export const metadata: Metadata = { title: "Pedidos · Gosto Campeiro" };

export default function Page() {
  return <TelaPedidos />;
}
