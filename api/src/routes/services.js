import { Router } from "express";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import { validateBody, validateParams } from "../middlewares/validate.js";
import { idParamSchema } from "../validations/common.js";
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

router.get(
  "/",
  authRequired,
  requireRole("ADMIN", "TECNICO", "CLIENTE"),
  async (req, res) => {
    try {
      const services = await prisma.service.findMany({
        where: req.user.role === "ADMIN" ? undefined : { active: true },
        orderBy: { createdAt: "desc" },
      });

      return res.json({ services: services.map(publicService) });
    } catch (error) {
      console.error("list services error:", error);
      return res.status(500).json({ message: "Erro ao listar serviços" });
    }
  }
);

router.post(
  "/",
  authRequired,
  requireRole("ADMIN"),
  validateBody(createServiceSchema),
  async (req, res) => {
    const { name, price, active } = req.body;

    try {
      const service = await prisma.service.create({
        data: { name, price, active },
      });

      return res.status(201).json({ service: publicService(service) });
    } catch (error) {
      console.error("create service error:", error);
      return res.status(500).json({ message: "Erro ao criar serviço" });
    }
  }
);

router.patch(
  "/:id/deactivate",
  authRequired,
  requireRole("ADMIN"),
  validateParams(idParamSchema),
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

router.patch(
  "/:id/activate",
  authRequired,
  requireRole("ADMIN"),
  validateParams(idParamSchema),
  async (req, res) => {
    const { id } = req.params;

    try {
      const existing = await prisma.service.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ message: "Serviço não encontrado" });
      }

      if (existing.active) {
        return res.status(400).json({ message: "Serviço já está ativo" });
      }

      const service = await prisma.service.update({
        where: { id },
        data: { active: true },
      });

      return res.json({
        message: "Serviço reativado",
        service: publicService(service),
      });
    } catch (error) {
      console.error("activate service error:", error);
      return res.status(500).json({ message: "Erro ao reativar serviço" });
    }
  }
);

router.patch(
  "/:id",
  authRequired,
  requireRole("ADMIN"),
  validateParams(idParamSchema),
  validateBody(updateServiceSchema),
  async (req, res) => {
    const { id } = req.params;
    const { name, price, active } = req.body;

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
  }
);

export default router;
