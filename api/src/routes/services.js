import { Router } from "express";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import {
  createServiceSchema,
  updateServiceSchema,
} from "../validations/services.js";

const router = Router();

function publicService(service) {
  return {
    id: service.id,
    name: service.name,
    price: Number(service.price),
    active: service.active,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
  };
}

router.get("/", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const services = await prisma.service.findMany({
      orderBy: { createdAt: "desc" },
    });

    return res.json({ services: services.map(publicService) });
  } catch (error) {
    console.error("list services error:", error);
    return res.status(500).json({ message: "Erro ao listar serviços" });
  }
});

router.post("/", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = createServiceSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, price, active } = parsed.data;

  try {
    const service = await prisma.service.create({
      data: { name, price, active },
    });

    return res.status(201).json({ service: publicService(service) });
  } catch (error) {
    console.error("create service error:", error);
    return res.status(500).json({ message: "Erro ao criar serviço" });
  }
});

router.patch(
  "/:id/deactivate",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const { id } = req.params;

    try {
      const existing = await prisma.service.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ message: "Serviço não encontrado" });
      }

      if (!existing.active) {
        return res.status(400).json({ message: "Serviço já está desativado" });
      }

      const service = await prisma.service.update({
        where: { id },
        data: { active: false },
      });

      return res.json({
        message: "Serviço desativado",
        service: publicService(service),
      });
    } catch (error) {
      console.error("deactivate service error:", error);
      return res.status(500).json({ message: "Erro ao desativar serviço" });
    }
  }
);

router.patch("/:id", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = updateServiceSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
      formErrors: parsed.error.flatten().formErrors,
    });
  }

  const { id } = req.params;
  const { name, price, active } = parsed.data;

  try {
    const existing = await prisma.service.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: "Serviço não encontrado" });
    }

    const data = {};
    if (name !== undefined) data.name = name;
    if (price !== undefined) data.price = price;
    if (active !== undefined) data.active = active;

    const service = await prisma.service.update({
      where: { id },
      data,
    });

    return res.json({ service: publicService(service) });
  } catch (error) {
    console.error("update service error:", error);
    return res.status(500).json({ message: "Erro ao atualizar serviço" });
  }
});

export default router;
