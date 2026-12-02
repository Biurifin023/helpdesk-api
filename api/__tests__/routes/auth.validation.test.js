import { describe, it, expect } from "@jest/globals";
import request from "supertest";
import app from "../../src/app.js";

describe("POST /auth/login — validação", () => {
  it("retorna 400 com e-mail inválido", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "nao-e-email", password: "123456" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Dados inválidos");
    expect(res.body.errors).toBeDefined();
  });

  it("retorna 400 com senha curta", async () => {
    const res = await request(app)
      .post("/auth/login")
      .send({ email: "admin@email.com", password: "123" });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Dados inválidos");
  });
});

describe("POST /auth/register — validação", () => {
  it("retorna 400 com body incompleto", async () => {
    const res = await request(app).post("/auth/register").send({
      name: "Ab",
      email: "invalido",
      password: "1",
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Dados inválidos");
  });
});

describe("GET /tickets — autenticação", () => {
  it("retorna 401 sem token", async () => {
    const res = await request(app).get("/tickets");

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Não autenticado");
  });
});
