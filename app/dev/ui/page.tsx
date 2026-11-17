"use client";

import { useState } from "react";
import {
  Barra,
  Button,
  Campo,
  Drawer,
  Input,
  Modal,
  Pill,
  Segmented,
  Stepper,
  Textarea,
  ToastProvider,
  useToast,
} from "@/components/ui";

/** Vitrine dos componentes (para conferir o visual nos dois temas). */
export default function DevUi() {
  return (
    <ToastProvider>
      <Vitrine />
    </ToastProvider>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-5 rounded-lg border border-linha bg-superficie p-4">
      <h2 className="mb-3 text-[22px] uppercase">{titulo}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

function Vitrine() {
  const toast = useToast();
  const [seg, setSeg] = useState<"retirada" | "entrega">("retirada");
  const [qtd, setQtd] = useState(1);
  const [kg, setKg] = useState(1.5);
  const [modal, setModal] = useState(false);
  const [gaveta, setGaveta] = useState(false);

  return (
    <main className="mx-auto max-w-4xl p-4 sm:p-6">
      <h1 className="mb-4 text-3xl uppercase text-campo">Componentes</h1>

      <Secao titulo="Button">
        <Button variant="primary" size="lg">+ Novo pedido</Button>
        <Button variant="primary">Salvar pedido</Button>
        <Button>Editar</Button>
        <Button variant="danger">Cancelar</Button>
        <Button size="sm">Recebi</Button>
        <Button variant="ghost">Fechar</Button>
        <Button disabled>Salvando…</Button>
      </Secao>

      <Secao titulo="Input e Textarea">
        <Campo rotulo="Cliente: nome ou telefone" className="w-full sm:w-80" htmlFor="c1">
          <Input id="c1" placeholder="Maria ou (55) 99999-0001" />
        </Campo>
        <Campo rotulo="Observações" className="w-full sm:w-80" htmlFor="c2">
          <Textarea id="c2" placeholder="Sem cebola na maionese" />
        </Campo>
      </Secao>

      <Secao titulo="Segmented">
        <Segmented
          rotulo="Retirada ou entrega"
          valor={seg}
          onChange={setSeg}
          opcoes={[
            { valor: "retirada", rotulo: "Retirada" },
            { valor: "entrega", rotulo: "Entrega" },
          ]}
        />
      </Secao>

      <Secao titulo="Stepper">
        <Stepper rotulo="Frango assado" valor={qtd} onChange={setQtd} podeAumentar={qtd < 3} />
        <Stepper rotulo="Costela" valor={kg} onChange={setKg} passo={0.5} />
        <span className="text-sm text-mudo">o primeiro trava em 3 (estoque)</span>
      </Secao>

      <Secao titulo="Pill">
        <Pill>Pago · Pix</Pill>
        <Pill tipo="atencao">A receber · Dinheiro</Pill>
        <Pill tipo="erro">Atrasado</Pill>
        <Pill tipo="brasa">Entrega</Pill>
        <Pill tipo="ok">Fiado</Pill>
        <Pill tipo="mudo">Retirada</Pill>
      </Secao>

      <Secao titulo="Barra">
        <div className="w-40"><Barra fracao={0.7} /></div>
        <div className="w-40"><Barra fracao={0.1} estado="acabando" /></div>
        <div className="w-40"><Barra fracao={0} estado="esgotado" /></div>
      </Secao>

      <Secao titulo="Modal, Drawer, Toast">
        <Button onClick={() => setModal(true)}>Abrir modal</Button>
        <Button onClick={() => setGaveta(true)}>Abrir gaveta</Button>
        <Button onClick={() => toast("Pedido #12 lançado para domingo 22/11")}>Toast</Button>
        <Button
          onClick={() =>
            toast("Pedido #12 lançado", { acao: { rotulo: "Copiar confirmação", onClick: () => toast("Copiado!") } })
          }
        >
          Toast com ação
        </Button>
        <Button variant="danger" onClick={() => toast("Sem conexão", { tipo: "erro" })}>
          Toast de erro
        </Button>
      </Secao>

      <Modal
        aberto={modal}
        onFechar={() => setModal(false)}
        titulo="Cancelar pedido #12?"
        acoes={
          <>
            <Button onClick={() => setModal(false)}>Voltar</Button>
            <Button variant="danger" onClick={() => setModal(false)}>Cancelar pedido</Button>
          </>
        }
      >
        <p>Os itens voltam para o estoque do dia.</p>
      </Modal>

      <Drawer
        aberto={gaveta}
        onFechar={() => setGaveta(false)}
        titulo="Novo pedido"
        rodape={<Button variant="primary" size="lg" onClick={() => setGaveta(false)}>Salvar pedido</Button>}
      >
        <Campo rotulo="Cliente" htmlFor="g1"><Input id="g1" /></Campo>
        <p className="text-mudo">Conteúdo da gaveta…</p>
      </Drawer>
    </main>
  );
}
