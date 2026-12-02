import { Router } from "express";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import {
  createTicketSchema,
  addTicketAdditionalServiceSchema,
  updateTicketStatusSchema,
} from "../validations/tickets.js";

const router = Router();

const ticketInclude = {
  service: {
    select: {
      id: true,
      name: true,
      price: true,
      active: true,
    },
  },
  client: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
    },
  },
  technician: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
    },
  },
  additionalServices: {
    select: {
      id: true,
      price: true,
      createdAt: true,
      service: {
        select: {
          id: true,
          name: true,
          price: true,
          active: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  },
};

function rejectClientTicketChange(message) {
  return (req, res, next) => {
    if (req.user.role === "CLIENTE") {
      return res.status(403).json({ message });
    }
    return next();
  };
}

function rejectTechnicianTicketCreate(req, res, next) {
  if (req.user.role === "TECNICO") {
    return res.status(403).json({ message: "Técnico não pode criar chamados" });
  }
  return next();
}

function ticketVisibilityWhere(user) {
  if (user.role === "ADMIN") return {};
  if (user.role === "TECNICO") return { technicianId: user.sub };
  if (user.role === "CLIENTE") return { clientId: user.sub };
  return null;
}

function publicTicket(ticket) {
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    price: Number(ticket.price),
    service: ticket.service
      ? {
          ...ticket.service,
          price: Number(ticket.service.price),
        }
      : null,
    client: ticket.client,
    technician: ticket.technician,
    additionalServices: (ticket.additionalServices ?? []).map((item) => ({
      id: item.id,
      price: Number(item.price),
      createdAt: item.createdAt,
      service: item.service
        ? {
            ...item.service,
            price: Number(item.service.price),
          }
        : null,
    })),
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

router.get(
  "/assigned",
  authRequired,
  requireRole("TECNICO"),
  async (req, res) => {
    try {
      const tickets = await prisma.ticket.findMany({
        where: ticketVisibilityWhere(req.user),
        include: ticketInclude,
        orderBy: { createdAt: "desc" },
      });

      return res.json({ tickets: tickets.map(publicTicket) });
    } catch (error) {
      console.error("list technician tickets error:", error);
      return res.status(500).json({ message: "Erro ao listar chamados do técnico" });
    }
  }
);

router.get("/all", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const tickets = await prisma.ticket.findMany({
      where: ticketVisibilityWhere(_req.user),
      include: ticketInclude,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ tickets: tickets.map(publicTicket) });
  } catch (error) {
    console.error("list all tickets error:", error);
    return res.status(500).json({ message: "Erro ao listar todos os chamados" });
  }
});

router.get(
  "/",
  authRequired,
  requireRole("ADMIN", "TECNICO", "CLIENTE"),
  async (req, res) => {
    const where = ticketVisibilityWhere(req.user);
    if (!where) {
      return res.status(403).json({ message: "Sem permissão" });
    }

    try {
      const tickets = await prisma.ticket.findMany({
        where,
        include: ticketInclude,
        orderBy: { createdAt: "desc" },
      });

      return res.json({ tickets: tickets.map(publicTicket) });
    } catch (error) {
      console.error("list tickets error:", error);
      return res.status(500).json({ message: "Erro ao listar chamados" });
    }
  }
);

router.get(
  "/:id",
  authRequired,
  requireRole("ADMIN", "TECNICO", "CLIENTE"),
  async (req, res) => {
    const where = ticketVisibilityWhere(req.user);
    if (!where) {
      return res.status(403).json({ message: "Sem permissão" });
    }

    try {
      const ticket = await prisma.ticket.findFirst({
        where: { id: req.params.id, ...where },
        include: ticketInclude,
      });

      if (!ticket) {
        return res.status(404).json({ message: "Chamado não encontrado" });
      }

      return res.json({ ticket: publicTicket(ticket) });
    } catch (error) {
      console.error("get ticket error:", error);
      return res.status(500).json({ message: "Erro ao buscar chamado" });
    }
  }
);

router.post(
  "/",
  authRequired,
  rejectTechnicianTicketCreate,
  requireRole("CLIENTE"),
  async (req, res) => {
    const parsed = createTicketSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { title, description, serviceId, technicianId } = parsed.data;
    const clientId = req.user.sub;

    try {
      const service = await prisma.service.findUnique({ where: { id: serviceId } });
      if (!service) {
        return res.status(404).json({ message: "Serviço não encontrado" });
      }
      if (!service.active) {
        return res.status(400).json({ message: "Serviço está desativado" });
      }

      const technician = await prisma.user.findUnique({
        where: { id: technicianId },
      });
      if (!technician || technician.role !== "TECNICO") {
        return res.status(400).json({ message: "Técnico inválido" });
      }

      const ticket = await prisma.ticket.create({
        data: {
          title,
          description,
          status: "OPEN",
          price: service.price,
          serviceId,
          clientId,
          technicianId,
        },
        include: ticketInclude,
      });

      return res.status(201).json({ ticket: publicTicket(ticket) });
    } catch (error) {
      console.error("create ticket error:", error);
      return res.status(500).json({ message: "Erro ao criar chamado" });
    }
  }
);

router.post(
  "/:id/additional-services",
  authRequired,
  requireRole("TECNICO"),
  async (req, res) => {
    const parsed = addTicketAdditionalServiceSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { id } = req.params;
    const { serviceId } = parsed.data;

    try {
      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) {
        return res.status(404).json({ message: "Chamado não encontrado" });
      }

      if (ticket.technicianId !== req.user.sub) {
        return res.status(403).json({
          message: "Só o técnico atribuído pode adicionar serviços",
        });
      }

      if (ticket.status === "DONE") {
        return res.status(400).json({
          message: "Não é possível adicionar serviços a um chamado encerrado",
        });
      }

      const service = await prisma.service.findUnique({ where: { id: serviceId } });
      if (!service) {
        return res.status(404).json({ message: "Serviço não encontrado" });
      }
      if (!service.active) {
        return res.status(400).json({ message: "Serviço está desativado" });
      }

      const updatedTicket = await prisma.$transaction(async (tx) => {
        await tx.ticketAdditionalService.create({
          data: {
            ticketId: id,
            serviceId,
            price: service.price,
          },
        });

        return tx.ticket.update({
          where: { id },
          data: {
            price: Number(ticket.price) + Number(service.price),
          },
          include: ticketInclude,
        });
      });

      return res.status(201).json({ ticket: publicTicket(updatedTicket) });
    } catch (error) {
      console.error("add ticket additional service error:", error);
      return res.status(500).json({ message: "Erro ao adicionar serviço ao chamado" });
    }
  }
);

router.patch(
  "/:id/status",
  authRequired,
  requireRole("TECNICO", "ADMIN"),
  async (req, res) => {
    const parsed = updateTicketStatusSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { id } = req.params;
    const { status } = parsed.data;

    try {
      const ticket = await prisma.ticket.findUnique({ where: { id } });
      if (!ticket) {
        return res.status(404).json({ message: "Chamado não encontrado" });
      }

      if (req.user.role === "TECNICO" && ticket.technicianId !== req.user.sub) {
        return res.status(403).json({
          message: "Só o técnico atribuído pode alterar o status",
        });
      }

      if (ticket.status === status) {
        return res.status(400).json({ message: "Chamado já está com este status" });
      }

      const updatedTicket = await prisma.ticket.update({
        where: { id },
        data: { status },
        include: ticketInclude,
      });

      return res.json({ ticket: publicTicket(updatedTicket) });
    } catch (error) {
      console.error("update ticket status error:", error);
      return res.status(500).json({ message: "Erro ao alterar status do chamado" });
    }
  }
);

router.put(
  "/:id",
  authRequired,
  rejectClientTicketChange("Cliente não pode editar um chamado após a criação")
);

router.patch(
  "/:id",
  authRequired,
  rejectClientTicketChange("Cliente não pode editar um chamado após a criação")
);

router.delete(
  "/:id",
  authRequired,
  rejectClientTicketChange("Cliente não pode excluir um chamado após a criação")
);

export default router;
