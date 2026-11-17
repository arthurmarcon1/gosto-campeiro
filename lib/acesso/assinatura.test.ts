import { describe, expect, it } from "vitest";
import {
  codigoConfere,
  cookieAcessoValido,
  criarCookieAcesso,
  criarCookieUsuario,
  lerCookieUsuario,
  UM_ANO_SEGUNDOS,
} from "./assinatura";

const SEGREDO = "x".repeat(32);
const ID = "3f1c2a8e-1b2c-4d5e-8f90-123456789abc";

describe("código da loja", () => {
  it("confere só o código certo", async () => {
    expect(await codigoConfere("campeiro-4817", "campeiro-4817", SEGREDO)).toBe(true);
    expect(await codigoConfere("campeiro-4818", "campeiro-4817", SEGREDO)).toBe(false);
    expect(await codigoConfere("", "campeiro-4817", SEGREDO)).toBe(false);
  });
});

describe("cookie de acesso", () => {
  it("vale por 1 ano", async () => {
    const agora = Date.UTC(2026, 10, 22);
    const c = await criarCookieAcesso("cod", SEGREDO, agora);
    expect(await cookieAcessoValido(c, "cod", SEGREDO, agora)).toBe(true);
    expect(await cookieAcessoValido(c, "cod", SEGREDO, agora + (UM_ANO_SEGUNDOS - 60) * 1000)).toBe(true);
    expect(await cookieAcessoValido(c, "cod", SEGREDO, agora + (UM_ANO_SEGUNDOS + 60) * 1000)).toBe(false);
  });
  it("trocar o código da loja ou o segredo invalida", async () => {
    const c = await criarCookieAcesso("cod", SEGREDO);
    expect(await cookieAcessoValido(c, "outro", SEGREDO)).toBe(false);
    expect(await cookieAcessoValido(c, "cod", "y".repeat(32))).toBe(false);
  });
  it("não aceita adulteração", async () => {
    const c = await criarCookieAcesso("cod", SEGREDO);
    const [, assinatura] = c.split(".");
    expect(await cookieAcessoValido(`9999999999.${assinatura}`, "cod", SEGREDO)).toBe(false);
    expect(await cookieAcessoValido("lixo", "cod", SEGREDO)).toBe(false);
    expect(await cookieAcessoValido(undefined, "cod", SEGREDO)).toBe(false);
  });
});

describe("cookie de usuário", () => {
  it("devolve o id quando a assinatura confere", async () => {
    const c = await criarCookieUsuario(ID, SEGREDO);
    expect(await lerCookieUsuario(c, SEGREDO)).toBe(ID);
  });
  it("recusa id trocado", async () => {
    const c = await criarCookieUsuario(ID, SEGREDO);
    const outro = c.replace(ID, "00000000-0000-4000-8000-000000000000");
    expect(await lerCookieUsuario(outro, SEGREDO)).toBeNull();
    expect(await lerCookieUsuario("abc.def", SEGREDO)).toBeNull();
  });
});
