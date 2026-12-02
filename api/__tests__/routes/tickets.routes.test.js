import { beforeEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import {
  authHeader,
  loadAppWithPrismaMock,
} from "../helpers/loadApp.js";

const baseTicket = {
  id: "tkt_1",
  title: "PC lento",
  description: "Notebook trava ao abrir o Excel",
  status: "OPEN",
  price: 180,
  serviceId: "svc_1",
  clientId: "cli_1",
  technicianId: "tec_1",
  createdAt: new Date(),
  updatedAt: new Date(),
  service: {
    id: "svc_1",
    name: "Instalação",
    price: 180,
    active: true,
  },
  client: {
    id: "cli_1",
    name: "Cliente",
    email: "cliente@email.com",
    role: "CLIENTE",
    avatarUrl: null,
  },
  technician: {
    id: "tec_1",
    name: "Técnico",
    email: "tecnico@email.com",
    role: "TECNICO",
    avatarUrl: null,
  },
  additionalServices: [],
};

describe("Endpoints de Chamados", () => {
  let app;
  let prisma;
  let signToken;

  beforeEach(async () => {
    ({ app, prisma, signToken } = await loadAppWithPrismaMock());
  });

  function tokenFor(role, id) {
    return signToken({
      sub: id,
      email: `${role.toLowerCase()}@email.com`,
      role,
    });
  }

  it("cliente cria chamado", async () => {
    prisma.service.findUnique.mockResolvedValue({
      id: "svc_1",
      name: "Instalação",
      price: 180,
      active: true,
    });
    prisma.user.findUnique.mockResolvedValue({
      id: "tec_1",
      role: "TECNICO",
    });
    prisma.ticket.create.mockResolvedValue(baseTicket);

    const res = await request(app)
      .post("/tickets")
      .set(authHeader(tokenFor("CLIENTE", "cli_1")))
      .send({
        title: "PC lento",
        description: "Notebook trava ao abrir o Excel",
        serviceId: "svc_1",
        technicianId: "tec_1",
      });

    expect(res.status).toBe(201);
    expect(res.body.ticket.id).toBe("tkt_1");
    expect(res.body.ticket.status).toBe("OPEN");
  });

  it("bloqueia técnico de criar chamado", async () => {
    const res = await request(app)
      .post("/tickets")
      .set(authHeader(tokenFor("TECNICO", "tec_1")))
      .send({
        title: "PC lento",
        description: "Notebook trava ao abrir o Excel",
        serviceId: "svc_1",
        technicianId: "tec_1",
      });

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Técnico não pode criar chamados");
  });

  it("admin lista todos os chamados", async () => {
    prisma.ticket.findMany.mockResolvedValue([baseTicket]);

    const res = await request(app)
      .get("/tickets/all")
      .set(authHeader(tokenFor("ADMIN", "adm_1")));

    expect(res.status).toBe(200);
    expect(res.body.tickets).toHaveLength(1);
  });

  it("técnico lista apenas chamados atribuídos", async () => {
    prisma.ticket.findMany.mockResolvedValue([baseTicket]);

    const res = await request(app)
      .get("/tickets/assigned")
      .set(authHeader(tokenFor("TECNICO", "tec_1")));

    expect(res.status).toBe(200);
    expect(prisma.ticket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { technicianId: "tec_1" },
      })
    );
  });

  it("cliente lista apenas os próprios chamados", async () => {
    prisma.ticket.findMany.mockResolvedValue([baseTicket]);

    const res = await request(app)
      .get("/tickets")
      .set(authHeader(tokenFor("CLIENTE", "cli_1")));

    expect(res.status).toBe(200);
    expect(prisma.ticket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clientId: "cli_1" },
      })
    );
  });

  it("técnico atribuído altera status", async () => {
    prisma.ticket.findUnique.mockResolvedValue({
      ...baseTicket,
      status: "OPEN",
    });
    prisma.ticket.update.mockResolvedValue({
      ...baseTicket,
      status: "IN_PROGRESS",
    });

    const res = await request(app)
      .patch("/tickets/tkt_1/status")
      .set(authHeader(tokenFor("TECNICO", "tec_1")))
      .send({ status: "IN_PROGRESS" });

    expect(res.status).toBe(200);
    expect(res.body.ticket.status).toBe("IN_PROGRESS");
  });

  it("técnico não atribuído não altera status", async () => {
    prisma.ticket.findUnique.mockResolvedValue({
      ...baseTicket,
      technicianId: "tec_outro",
    });

    const res = await request(app)
      .patch("/tickets/tkt_1/status")
      .set(authHeader(tokenFor("TECNICO", "tec_1")))
      .send({ status: "DONE" });

    expect(res.status).toBe(403);
  });

  it("cliente não edita chamado após criação", async () => {
    const res = await request(app)
      .patch("/tickets/tkt_1")
      .set(authHeader(tokenFor("CLIENTE", "cli_1")))
      .send({ title: "Novo título" });

    expect(res.status).toBe(403);
    expect(res.body.message).toBe(
      "Cliente não pode editar um chamado após a criação"
    );
  });
});
