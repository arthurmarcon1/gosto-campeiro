import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "default" | "danger" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const variantes: Record<ButtonVariant, string> = {
  primary: "bg-campo border-campo text-campo-tinta hover:brightness-110",
  default: "bg-superficie border-linha text-tinta hover:border-mudo",
  danger: "bg-superficie border-linha text-erro hover:border-erro",
  ghost: "bg-transparent border-transparent text-mudo hover:text-tinta",
};

// Alvos de toque de no mínimo 44px no celular; no computador, "sm" fica mais compacto.
const tamanhos: Record<ButtonSize, string> = {
  sm: "min-h-11 sm:min-h-8 px-2.5 text-[13px]",
  md: "min-h-11 sm:min-h-9 px-3 text-sm",
  lg: "min-h-12 px-4.5 text-base",
};

export function buttonClasses(variant: ButtonVariant = "default", size: ButtonSize = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-1.5 rounded-lg border font-semibold whitespace-nowrap select-none",
    "cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 transition-[filter,border-color]",
    variantes[variant],
    tamanhos[size],
    extra,
  );
}

export function Button({ variant = "default", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}
