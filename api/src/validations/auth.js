import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
});

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
});

export const createUserSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
  role: z.enum(["ADMIN", "TECNICO", "CLIENTE"]).default("CLIENTE"),
});

export const updateUserSchema = z
  .object({
    name: z
      .string()
      .min(3, "Nome deve ter pelo menos 3 caracteres")
      .optional(),
    email: z.string().email("E-mail inválido").optional(),
    password: z.string().min(6, "Mínimo de 6 caracteres").optional(),
    role: z.enum(["ADMIN", "TECNICO", "CLIENTE"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const createTechnicianSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
});

export const updateTechnicianSchema = z
  .object({
    name: z
      .string()
      .min(3, "Nome deve ter pelo menos 3 caracteres")
      .optional(),
    email: z.string().email("E-mail inválido").optional(),
    role: z.enum(["ADMIN", "TECNICO", "CLIENTE"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const changePasswordSchema = z.object({
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
});

export const changeOwnPasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Senha atual é obrigatória")
      .min(6, "Mínimo de 6 caracteres"),
    newPassword: z
      .string()
      .min(1, "Nova senha é obrigatória")
      .min(6, "Mínimo de 6 caracteres"),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "A nova senha deve ser diferente da atual",
    path: ["newPassword"],
  });

export const updateOwnProfileSchema = z
  .object({
    name: z
      .string()
      .min(3, "Nome deve ter pelo menos 3 caracteres")
      .optional(),
    email: z.string().email("E-mail inválido").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });

export const createClientSchema = z.object({
  name: z
    .string()
    .min(1, "Nome é obrigatório")
    .min(3, "Nome deve ter pelo menos 3 caracteres"),
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  password: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Mínimo de 6 caracteres"),
});

export const updateClientSchema = z
  .object({
    name: z
      .string()
      .min(3, "Nome deve ter pelo menos 3 caracteres")
      .optional(),
    email: z.string().email("E-mail inválido").optional(),
    password: z.string().min(6, "Mínimo de 6 caracteres").optional(),
    role: z.enum(["ADMIN", "TECNICO", "CLIENTE"]).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  });


const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const availabilitySlotSchema = z
  .object({
    weekDay: z.enum(["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"]),
    startTime: z
      .string()
      .regex(timeRegex, "Horário inválido (use HH:mm)"),
    endTime: z
      .string()
      .regex(timeRegex, "Horário inválido (use HH:mm)"),
  })
  .refine(
    (slot) => {
      const [startH, startM] = slot.startTime.split(":").map(Number);
      const [endH, endM] = slot.endTime.split(":").map(Number);
      return endH * 60 + endM > startH * 60 + startM;
    },
    { message: "endTime deve ser depois de startTime" }
  );

export const updateAvailabilitySchema = z.object({
  slots: z.array(availabilitySlotSchema),
});
