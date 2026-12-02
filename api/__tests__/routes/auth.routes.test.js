import { beforeEach, describe, expect, it } from "@jest/globals";
import bcrypt from "bcryptjs";
import request from "supertest";
import {
  authHeader,
  loadAppWithPrismaMock,
} from "../helpers/loadApp.js";

describe("Autenticação", () => {
  let app;
  let prisma;
  let signToken;

  beforeEach(async () => {
    ({ app, prisma, signToken } = await loadAppWithPrismaMock());
  });

  describe("POST /auth/register", () => {
    it("cadastra cliente e devolve token", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: "cli_1",
        name: "Maria Silva",
        email: "maria@email.com",
        role: "CLIENTE",
        avatarUrl: null,
      });

      const res = await request(app).post("/auth/register").send({
        name: "Maria Silva",
        email: "maria@email.com",
        password: "123456",
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toMatchObject({
        id: "cli_1",
        email: "maria@email.com",
        role: "CLIENTE",
      });
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it("retorna 409 quando e-mail já existe", async () => {
      prisma.user.findUnique.mockResolvedValue({ id: "cli_1" });

      const res = await request(app).post("/auth/register").send({
        name: "Maria Silva",
        email: "maria@email.com",
        password: "123456",
      });

      expect(res.status).toBe(409);
      expect(res.body.message).toBe("E-mail já cadastrado");
    });
  });

  describe("POST /auth/login", () => {
    it("autentica com credenciais válidas", async () => {
      const passwordHash = await bcrypt.hash("123456", 10);
      prisma.user.findUnique.mockResolvedValue({
        id: "adm_1",
        name: "Admin",
        email: "admin@email.com",
        role: "ADMIN",
        avatarUrl: null,
        passwordHash,
      });

      const res = await request(app).post("/auth/login").send({
        email: "admin@email.com",
        password: "123456",
      });

      expect(res.status).toBe(200);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user.role).toBe("ADMIN");
    });

    it("retorna 401 com senha errada", async () => {
      const passwordHash = await bcrypt.hash("123456", 10);
      prisma.user.findUnique.mockResolvedValue({
        id: "adm_1",
        email: "admin@email.com",
        role: "ADMIN",
        passwordHash,
      });

      const res = await request(app).post("/auth/login").send({
        email: "admin@email.com",
        password: "errada1",
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Credenciais inválidas");
    });
  });

  describe("GET /auth/me", () => {
    it("retorna o usuário do token", async () => {
      const token = signToken({
        sub: "adm_1",
        email: "admin@email.com",
        role: "ADMIN",
      });

      prisma.user.findUnique.mockResolvedValue({
        id: "adm_1",
        name: "Admin",
        email: "admin@email.com",
        role: "ADMIN",
        avatarUrl: null,
      });

      const res = await request(app)
        .get("/auth/me")
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe("admin@email.com");
    });

    it("retorna 401 sem token", async () => {
      const res = await request(app).get("/auth/me");
      expect(res.status).toBe(401);
    });
  });

  describe("PATCH /auth/profile", () => {
    it("atualiza nome do cliente", async () => {
      const token = signToken({
        sub: "cli_1",
        email: "cliente@email.com",
        role: "CLIENTE",
      });

      prisma.user.findUnique.mockResolvedValue({
        id: "cli_1",
        name: "Cliente",
        email: "cliente@email.com",
        role: "CLIENTE",
        avatarUrl: null,
      });
      prisma.user.update.mockResolvedValue({
        id: "cli_1",
        name: "Cliente Editado",
        email: "cliente@email.com",
        role: "CLIENTE",
        avatarUrl: null,
      });

      const res = await request(app)
        .patch("/auth/profile")
        .set(authHeader(token))
        .send({ name: "Cliente Editado" });

      expect(res.status).toBe(200);
      expect(res.body.user.name).toBe("Cliente Editado");
    });
  });

  describe("DELETE /auth/account", () => {
    it("exclui a própria conta de cliente", async () => {
      const token = signToken({
        sub: "cli_1",
        email: "cliente@email.com",
        role: "CLIENTE",
      });

      prisma.user.findUnique.mockResolvedValue({
        id: "cli_1",
        role: "CLIENTE",
        avatarUrl: null,
      });
      prisma.ticket.deleteMany.mockResolvedValue({ count: 1 });
      prisma.user.delete.mockResolvedValue({ id: "cli_1" });

      const res = await request(app)
        .delete("/auth/account")
        .set(authHeader(token));

      expect(res.status).toBe(200);
      expect(res.body.deletedTickets).toBe(1);
    });
  });
});
