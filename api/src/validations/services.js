import { z } from "zod";

export const createServiceSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .min(3, "Nome deve ter pelo menos 3 caracteres"),
  price: z.coerce
    .number({ message: "Preço inválido" })
    .finite("Preço inválido")
    .nonnegative("Preço não pode ser negativo"),
  active: z.boolean().optional().default(true),
});

export const updateServiceSchema = z
  .object({
    name: z
      .string()
      .min(3, "Nome deve ter pelo menos 3 caracteres")
      .optional(),
    price: z.coerce
      .number({ message: "Preço inválido" })
      .finite("Preço inválido")
      .nonnegative("Preço não pode ser negativo")
      .optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });
