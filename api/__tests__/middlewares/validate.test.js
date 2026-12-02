import { describe, it, expect, jest } from "@jest/globals";
import {
  validateBody,
  validateParams,
} from "../../src/middlewares/validate.js";
import { createTicketSchema } from "../../src/validations/tickets.js";
import { idParamSchema } from "../../src/validations/common.js";

function mockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

describe("validateBody", () => {
  it("chama next e limpa o body quando válido", () => {
    const middleware = validateBody(createTicketSchema);
    const req = {
      body: {
        title: "  PC lento  ",
        description: "Notebook trava ao abrir o Excel",
        serviceId: "svc_1",
        technicianId: "tec_1",
      },
    };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
    expect(req.body.title).toBe("PC lento");
  });

  it("responde 400 quando o body é inválido", () => {
    const middleware = validateBody(createTicketSchema);
    const req = { body: { title: "x" } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Dados inválidos" })
    );
    expect(next).not.toHaveBeenCalled();
  });
});

describe("validateParams", () => {
  it("aceita id preenchido", () => {
    const middleware = validateParams(idParamSchema);
    const req = { params: { id: "ticket_123" } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("responde 400 quando id está vazio", () => {
    const middleware = validateParams(idParamSchema);
    const req = { params: { id: "" } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Parâmetros inválidos" })
    );
    expect(next).not.toHaveBeenCalled();
  });
});
