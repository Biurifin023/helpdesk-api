import { z } from "zod";

export const createTicketSchema = z.object({
  title: z
    .string()
    .min(1, "Título é obrigatório")
    .min(3, "Título deve ter pelo menos 3 caracteres"),
  description: z
    .string()
    .min(1, "Descrição é obrigatória")
    .min(10, "Descrição deve ter pelo menos 10 caracteres"),
  serviceId: z.string().min(1, "Serviço é obrigatório"),
  technicianId: z.string().min(1, "Técnico é obrigatório"),
});

export const addTicketAdditionalServiceSchema = z.object({
  serviceId: z.string().min(1, "Serviço é obrigatório"),
});
