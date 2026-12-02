import { describe, it, expect } from "@jest/globals";
import {
  createTicketSchema,
  updateTicketStatusSchema,
} from "../../src/validations/tickets.js";

describe("createTicketSchema", () => {
  const validBody = {
    title: "PC lento",
    description: "Notebook trava ao abrir o Excel",
    serviceId: "svc_1",
    technicianId: "tec_1",
  };

  it("aceita um body válido", () => {
    const result = createTicketSchema.safeParse(validBody);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("PC lento");
    }
  });

  it("remove espaços extras com trim", () => {
    const result = createTicketSchema.safeParse({
      ...validBody,
      title: "  PC lento  ",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("PC lento");
    }
  });

  it("rejeita título com menos de 3 caracteres", () => {
    const result = createTicketSchema.safeParse({
      ...validBody,
      title: "PC",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita descrição curta", () => {
    const result = createTicketSchema.safeParse({
      ...validBody,
      description: "curta",
    });

    expect(result.success).toBe(false);
  });

  it("rejeita body sem serviceId", () => {
    const { serviceId, ...body } = validBody;
    const result = createTicketSchema.safeParse(body);

    expect(result.success).toBe(false);
  });
});

describe("updateTicketStatusSchema", () => {
  it.each(["OPEN", "IN_PROGRESS", "DONE"])(
    "aceita status %s",
    (status) => {
      const result = updateTicketStatusSchema.safeParse({ status });
      expect(result.success).toBe(true);
    }
  );

  it("rejeita status inválido", () => {
    const result = updateTicketStatusSchema.safeParse({ status: "CANCELLED" });
    expect(result.success).toBe(false);
  });
});
