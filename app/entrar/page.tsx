import type { Metadata } from "next";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar · Gosto Campeiro" };

export default function Entrar() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-linha bg-superficie p-6">
        <h1 className="text-4xl uppercase leading-none text-campo">Gosto Campeiro</h1>
        <p className="mb-5 mt-1 text-sm text-mudo">Central de pedidos</p>
        <FormEntrar />
      </div>
    </main>
  );
}
