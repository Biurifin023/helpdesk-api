import { Router } from "express";
import prisma from "../lib/prisma.js";
import {
  availabilitySelect,
  sortAvailability,
} from "../lib/availability.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import { updateAvailabilitySchema } from "../validations/auth.js";

const router = Router();

router.get("/defaults", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const slots = await prisma.defaultAvailability.findMany({
      select: availabilitySelect,
    });

    return res.json({ availability: sortAvailability(slots) });
  } catch (error) {
    console.error("list default availability error:", error);
    return res.status(500).json({ message: "Erro ao listar horários padrão" });
  }
});

router.put("/defaults", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = updateAvailabilitySchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
      formErrors: parsed.error.flatten().formErrors,
    });
  }

  const { slots } = parsed.data;

  try {
    const availability = await prisma.$transaction(async (tx) => {
      await tx.defaultAvailability.deleteMany();

      if (slots.length === 0) {
        return [];
      }

      await tx.defaultAvailability.createMany({
        data: slots.map((slot) => ({
          weekDay: slot.weekDay,
          startTime: slot.startTime,
          endTime: slot.endTime,
        })),
      });

      return tx.defaultAvailability.findMany({
        select: availabilitySelect,
      });
    });

    return res.json({ availability: sortAvailability(availability) });
  } catch (error) {
    console.error("update default availability error:", error);
    return res.status(500).json({ message: "Erro ao atualizar horários padrão" });
  }
});

export default router;
