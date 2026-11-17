import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export const campoClasses =
  "w-full rounded-lg border border-linha bg-fundo px-3 py-2 min-h-11 text-tinta placeholder:text-mudo/80 " +
  "focus:border-campo focus:outline-none disabled:opacity-60";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(campoClasses, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(campoClasses, "resize-y min-h-16", className)} {...props} />;
}

/** Rótulo em caixa alta acima de um campo. */
export function Campo({
  rotulo,
  children,
  className,
  dica,
  htmlFor,
}: {
  rotulo: ReactNode;
  children: ReactNode;
  className?: string;
  dica?: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold uppercase tracking-wide text-mudo">
        {rotulo}
      </label>
      {children}
      {dica ? <p className="text-xs text-mudo">{dica}</p> : null}
    </div>
  );
}
