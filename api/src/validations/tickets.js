import { z } from "zod";

export const createTicketSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Título é obrigatório")
    .min(3, "Título deve ter pelo menos 3 caracteres"),
  description: z
    .string()
    .trim()
    .min(1, "Descrição é obrigatória")
    .min(10, "Descrição deve ter pelo menos 10 caracteres"),
  serviceId: z.string().trim().min(1, "Serviço é obrigatório"),
  technicianId: z.string().trim().min(1, "Técnico é obrigatório"),
});

export const addTicketAdditionalServiceSchema = z.object({
  serviceId: z.string().trim().min(1, "Serviço é obrigatório"),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "DONE"], {
    error:
      "Status deve ser OPEN (Aberto), IN_PROGRESS (Em atendimento) ou DONE (Encerrado)",
  }),
});
