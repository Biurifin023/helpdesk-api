import { describe, it, expect } from "@jest/globals";
import { loginSchema, registerSchema } from "../../src/validations/auth.js";

describe("loginSchema", () => {
  it("aceita e-mail e senha válidos", () => {
    const result = loginSchema.safeParse({
      email: "admin@email.com",
      password: "123456",
    });

    expect(result.success).toBe(true);
  });

  it("rejeita e-mail inválido", () => {
    const result = loginSchema.safeParse({
      email: "nao-e-email",
      password: "123456",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita senha curta", () => {
    const result = loginSchema.safeParse({
      email: "admin@email.com",
      password: "123",
    });

    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("aceita cadastro válido", () => {
    const result = registerSchema.safeParse({
      name: "Maria Silva",
      email: "maria@email.com",
      password: "123456",
    });

    expect(result.success).toBe(true);
  });

  it("rejeita nome curto", () => {
    const result = registerSchema.safeParse({
      name: "Ma",
      email: "maria@email.com",
      password: "123456",
    });

    expect(result.success).toBe(false);
  });
});
