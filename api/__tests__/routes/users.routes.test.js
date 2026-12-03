import { beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  authHeader,
  loadAppWithPrismaMock,
} from "../helpers/loadApp.js";

describe("Endpoints de usuários", () => {
  let app;
  let prisma;
  let signToken;

  beforeEach(async () => {
    ({ app, prisma, signToken } = await loadAppWithPrismaMock());
  });

  function tokenFor(role, id = `${role.toLowerCase()}_1`) {
    return signToken({
      sub: id,
      email: `${role.toLowerCase()}@email.com`,
      role,
    });
  }

  describe("Admin", () => {
    it("lista admins", async () => {
      prisma.user.findMany.mockResolvedValue([
        {
          id: "adm_1",
          name: "Admin",
          email: "admin@email.com",
          role: "ADMIN",
          avatarUrl: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app)
        .get("/users/admins")
        .set(authHeader(tokenFor("ADMIN")));

      expect(res.status).toBe(200);
      expect(res.body.admins).toHaveLength(1);
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: "ADMIN" } })
      );
    });

    it("bloqueia técnico em listagem de admins", async () => {
      const res = await request(app)
        .get("/users/admins")
        .set(authHeader(tokenFor("TECNICO")));

      expect(res.status).toBe(403);
    });
  });

  describe("Técnico", () => {
    it("cria técnico como admin", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: "tec_1",
        name: "João Técnico",
        email: "tecnico@email.com",
        role: "TECNICO",
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      prisma.defaultAvailability.findMany.mockResolvedValue([
        { weekDay: "SEG", startTime: "08:00", endTime: "12:00" },
      ]);
      prisma.technicianAvailability.deleteMany.mockResolvedValue({ count: 0 });
      prisma.technicianAvailability.createMany.mockResolvedValue({ count: 1 });
      prisma.technicianAvailability.findMany.mockResolvedValue([
        {
          id: "av_1",
          weekDay: "SEG",
          startTime: "08:00",
          endTime: "12:00",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app)
        .post("/users/technicians")
        .set(authHeader(tokenFor("ADMIN")))
        .send({
          name: "João Técnico",
          email: "tecnico@email.com",
          password: "123456",
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe("TECNICO");
      expect(res.body.availability).toHaveLength(1);
    });

    it("lista técnicos como admin", async () => {
      prisma.user.findMany.mockResolvedValue([]);

      const res = await request(app)
        .get("/users/technicians")
        .set(authHeader(tokenFor("ADMIN")));

      expect(res.status).toBe(200);
      expect(res.body.technicians).toEqual([]);
    });
  });

  describe("Cliente", () => {
    it("lista técnicos para abrir chamado", async () => {
      prisma.user.findMany.mockResolvedValue([
        {
          id: "tec_1",
          name: "Ana Técnica",
          email: "ana.tecnico@email.com",
          role: "TECNICO",
          avatarUrl: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app)
        .get("/users/technicians")
        .set(authHeader(tokenFor("CLIENTE", "cli_1")));

      expect(res.status).toBe(200);
      expect(res.body.technicians).toHaveLength(1);
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: "TECNICO" } })
      );
    });

    it("cria cliente como admin", async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: "cli_1",
        name: "Cliente",
        email: "cliente@email.com",
        role: "CLIENTE",
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app)
        .post("/users/clients")
        .set(authHeader(tokenFor("ADMIN")))
        .send({
          name: "Cliente",
          email: "cliente@email.com",
          password: "123456",
        });

      expect(res.status).toBe(201);
      expect(res.body.user.role).toBe("CLIENTE");
    });

    it("bloqueia técnico de alterar conta de cliente", async () => {
      const res = await request(app)
        .patch("/users/clients/cli_1")
        .set(authHeader(tokenFor("TECNICO")))
        .send({ name: "Hack" });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe(
        "Técnico não pode alterar contas de clientes"
      );
    });

    it("admin atualiza cliente", async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: "cli_1",
        name: "Cliente",
        email: "cliente@email.com",
        role: "CLIENTE",
      });
      prisma.user.update.mockResolvedValue({
        id: "cli_1",
        name: "Cliente Editado",
        email: "cliente@email.com",
        role: "CLIENTE",
        avatarUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app)
        .patch("/users/clients/cli_1")
        .set(authHeader(tokenFor("ADMIN")))
        .send({ name: "Cliente Editado" });

      expect(res.status).toBe(200);
      expect(res.body.user.name).toBe("Cliente Editado");
    });

    it("exclui cliente e seus chamados", async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: "cli_1",
        role: "CLIENTE",
      });
      prisma.ticket.deleteMany.mockResolvedValue({ count: 2 });
      prisma.user.delete.mockResolvedValue({ id: "cli_1" });

      const res = await request(app)
        .delete("/users/clients/cli_1")
        .set(authHeader(tokenFor("ADMIN")));

      expect(res.status).toBe(200);
      expect(res.body.deletedTickets).toBe(2);
    });
  });
});
