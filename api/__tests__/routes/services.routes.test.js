import { beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  authHeader,
  loadAppWithPrismaMock,
} from "../helpers/loadApp.js";

describe("Endpoints de Serviços", () => {
  let app;
  let prisma;
  let signToken;

  beforeEach(async () => {
    ({ app, prisma, signToken } = await loadAppWithPrismaMock());
  });

  function adminToken() {
    return signToken({
      sub: "adm_1",
      email: "admin@email.com",
      role: "ADMIN",
    });
  }

  it("lista serviços como admin", async () => {
    prisma.service.findMany.mockResolvedValue([
      {
        id: "svc_1",
        name: "Instalação",
        price: 180,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const res = await request(app)
      .get("/services")
      .set(authHeader(adminToken()));

    expect(res.status).toBe(200);
    expect(res.body.services[0]).toMatchObject({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: true,
    });
  });

  it("lista só serviços ativos para o cliente", async () => {
    prisma.service.findMany.mockResolvedValue([
      {
        id: "svc_1",
        name: "Instalação",
        price: 180,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    const token = signToken({
      sub: "cli_1",
      email: "cliente@email.com",
      role: "CLIENTE",
    });

    const res = await request(app)
      .get("/services")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(prisma.service.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { active: true } })
    );
  });

  it("cria serviço", async () => {
    prisma.service.create.mockResolvedValue({
      id: "svc_2",
      name: "Backup",
      price: 90,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .post("/services")
      .set(authHeader(adminToken()))
      .send({ name: "Backup", price: 90 });

    expect(res.status).toBe(201);
    expect(res.body.service.name).toBe("Backup");
  });

  it("desativa serviço", async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: true,
    });
    prisma.service.update.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .patch("/services/svc_1/deactivate")
      .set(authHeader(adminToken()));

    expect(res.status).toBe(200);
    expect(res.body.service.active).toBe(false);
  });

  it("reativa serviço", async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: false,
    });
    prisma.service.update.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .patch("/services/svc_1/activate")
      .set(authHeader(adminToken()));

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Serviço reativado");
    expect(res.body.service.active).toBe(true);
  });

  it("atualiza serviço", async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: true,
    });
    prisma.service.update.mockResolvedValue({
      id: "svc_1",
      name: "Instalação Pro",
      price: 200,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app)
      .patch("/services/svc_1")
      .set(authHeader(adminToken()))
      .send({ name: "Instalação Pro", price: 200 });

    expect(res.status).toBe(200);
    expect(res.body.service).toMatchObject({
      name: "Instalação Pro",
      price: 200,
    });
  });
});
