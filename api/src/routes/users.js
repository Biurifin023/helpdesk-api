import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import {
  availabilitySelect,
  sortAvailability,
  applyDefaultsToTechnician,
} from "../lib/availability.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import {
  uploadTechnicianAvatar,
  uploadClientAvatar,
  handleUploadError,
} from "../middlewares/upload.js";
import {
  createUserSchema,
  updateUserSchema,
  createTechnicianSchema,
  updateTechnicianSchema,
  changePasswordSchema,
  updateAvailabilitySchema,
  createClientSchema,
  updateClientSchema,
} from "../validations/auth.js";

const router = Router();

const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
};

function rejectTechnicianClientChange(req, res, next) {
  if (req.user.role === "TECNICO") {
    return res.status(403).json({
      message: "Técnico não pode alterar contas de clientes",
    });
  }
  return next();
}

async function removeLocalAvatar(avatarUrl) {
  const match = avatarUrl?.match(/^\/uploads\/(technicians|clients)\/([^/]+)$/);
  if (!match) return;

  const absolutePath = path.resolve("uploads", match[1], match[2]);

  try {
    await fs.unlink(absolutePath);
  } catch {
    // Arquivo antigo pode já ter sido removido
  }
}

router.get("/admins", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN" },
      select: userPublicSelect,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ admins });
  } catch (error) {
    console.error("list admins error:", error);
    return res.status(500).json({ message: "Erro ao listar admins" });
  }
});

router.get("/technicians", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const technicians = await prisma.user.findMany({
      where: { role: "TECNICO" },
      select: userPublicSelect,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ technicians });
  } catch (error) {
    console.error("list technicians error:", error);
    return res.status(500).json({ message: "Erro ao listar técnicos" });
  }
});

router.post("/technicians", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = createTechnicianSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "E-mail já cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const { user, availability } = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { name, email, passwordHash, role: "TECNICO" },
        select: userPublicSelect,
      });

      const slots = await applyDefaultsToTechnician(created.id, tx);
      return { user: created, availability: slots };
    });

    return res.status(201).json({ user, availability });
  } catch (error) {
    console.error("create technician error:", error);
    return res.status(500).json({ message: "Erro ao criar técnico" });
  }
});

router.patch(
  "/technicians/:id/password",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const { id } = req.params;
    const { password } = parsed.data;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        return res.status(400).json({
          message: "Este endpoint altera senha apenas de técnicos",
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      await prisma.user.update({
        where: { id },
        data: { passwordHash },
      });

      return res.json({ message: "Senha do técnico atualizada" });
    } catch (error) {
      console.error("change technician password error:", error);
      return res.status(500).json({ message: "Erro ao alterar senha do técnico" });
    }
  }
);

router.patch(
  "/technicians/:id/avatar",
  authRequired,
  requireRole("ADMIN"),
  (req, res, next) => {
    uploadTechnicianAvatar(req, res, (error) => {
      if (error) return handleUploadError(error, req, res, next);
      return next();
    });
  },
  async (req, res) => {
    const { id } = req.params;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        if (req.file?.path) {
          await fs.unlink(req.file.path).catch(() => {});
        }
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        if (req.file?.path) {
          await fs.unlink(req.file.path).catch(() => {});
        }
        return res.status(400).json({
          message: "Este endpoint atualiza avatar apenas de técnicos",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Envie o arquivo no campo avatar",
        });
      }

      const avatarUrl = `/uploads/technicians/${req.file.filename}`;
      const previousAvatarUrl = user.avatarUrl;

      const updated = await prisma.user.update({
        where: { id },
        data: { avatarUrl },
        select: userPublicSelect,
      });

      if (previousAvatarUrl && previousAvatarUrl !== avatarUrl) {
        await removeLocalAvatar(previousAvatarUrl);
      }

      return res.json({ user: updated });
    } catch (error) {
      if (req.file?.path) {
        await fs.unlink(req.file.path).catch(() => {});
      }
      console.error("upload technician avatar error:", error);
      return res.status(500).json({ message: "Erro ao enviar avatar do técnico" });
    }
  }
);

router.get(
  "/technicians/:id/availability",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const { id } = req.params;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        return res.status(400).json({
          message: "Disponibilidade existe apenas para técnicos",
        });
      }

      const slots = await prisma.technicianAvailability.findMany({
        where: { userId: id },
        select: availabilitySelect,
      });

      return res.json({ availability: sortAvailability(slots) });
    } catch (error) {
      console.error("get technician availability error:", error);
      return res.status(500).json({ message: "Erro ao buscar disponibilidade" });
    }
  }
);

router.post(
  "/technicians/:id/availability/apply-defaults",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const { id } = req.params;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        return res.status(400).json({
          message: "Este endpoint aplica padrão apenas em técnicos",
        });
      }

      const availability = await prisma.$transaction(async (tx) => {
        return applyDefaultsToTechnician(id, tx);
      });

      return res.json({
        message: "Horários padrão aplicados ao técnico",
        availability,
      });
    } catch (error) {
      console.error("apply default availability error:", error);
      return res.status(500).json({ message: "Erro ao aplicar horários padrão" });
    }
  }
);

router.put(
  "/technicians/:id/availability",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const parsed = updateAvailabilitySchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
        formErrors: parsed.error.flatten().formErrors,
      });
    }

    const { id } = req.params;
    const { slots } = parsed.data;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        return res.status(400).json({
          message: "Este endpoint define disponibilidade apenas de técnicos",
        });
      }

      const availability = await prisma.$transaction(async (tx) => {
        await tx.technicianAvailability.deleteMany({ where: { userId: id } });

        if (slots.length === 0) {
          return [];
        }

        await tx.technicianAvailability.createMany({
          data: slots.map((slot) => ({
            userId: id,
            weekDay: slot.weekDay,
            startTime: slot.startTime,
            endTime: slot.endTime,
          })),
        });

        return tx.technicianAvailability.findMany({
          where: { userId: id },
          select: availabilitySelect,
        });
      });

      return res.json({ availability: sortAvailability(availability) });
    } catch (error) {
      console.error("update technician availability error:", error);
      return res.status(500).json({ message: "Erro ao atualizar disponibilidade" });
    }
  }
);

router.patch(
  "/technicians/:id",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const parsed = updateTechnicianSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
        formErrors: parsed.error.flatten().formErrors,
      });
    }

    const { id } = req.params;
    const { name, email, role } = parsed.data;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "TECNICO") {
        return res.status(400).json({ message: "Este endpoint edita apenas técnicos" });
      }

      if (email && email !== user.email) {
        const emailTaken = await prisma.user.findUnique({ where: { email } });
        if (emailTaken) {
          return res.status(409).json({ message: "E-mail já cadastrado" });
        }
      }

      const data = {};
      if (name !== undefined) data.name = name;
      if (email !== undefined) data.email = email;
      if (role !== undefined) data.role = role;

      const updated = await prisma.user.update({
        where: { id },
        data,
        select: userPublicSelect,
      });

      return res.json({ user: updated });
    } catch (error) {
      console.error("update technician error:", error);
      return res.status(500).json({ message: "Erro ao atualizar técnico" });
    }
  }
);

router.get("/clients", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const clients = await prisma.user.findMany({
      where: { role: "CLIENTE" },
      select: userPublicSelect,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ clients });
  } catch (error) {
    console.error("list clients error:", error);
    return res.status(500).json({ message: "Erro ao listar clientes" });
  }
});

router.post("/clients", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = createClientSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "E-mail já cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: "CLIENTE" },
      select: userPublicSelect,
    });

    return res.status(201).json({ user });
  } catch (error) {
    console.error("create client error:", error);
    return res.status(500).json({ message: "Erro ao criar cliente" });
  }
});

router.patch(
  "/clients/:id/avatar",
  authRequired,
  rejectTechnicianClientChange,
  requireRole("ADMIN"),
  (req, res, next) => {
    uploadClientAvatar(req, res, (error) => {
      if (error) return handleUploadError(error, req, res, next);
      return next();
    });
  },
  async (req, res) => {
    const { id } = req.params;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        if (req.file?.path) {
          await fs.unlink(req.file.path).catch(() => {});
        }
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "CLIENTE") {
        if (req.file?.path) {
          await fs.unlink(req.file.path).catch(() => {});
        }
        return res.status(400).json({
          message: "Este endpoint atualiza avatar apenas de clientes",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Envie o arquivo no campo avatar",
        });
      }

      const avatarUrl = `/uploads/clients/${req.file.filename}`;
      const previousAvatarUrl = user.avatarUrl;

      const updated = await prisma.user.update({
        where: { id },
        data: { avatarUrl },
        select: userPublicSelect,
      });

      if (previousAvatarUrl && previousAvatarUrl !== avatarUrl) {
        await removeLocalAvatar(previousAvatarUrl);
      }

      return res.json({ user: updated });
    } catch (error) {
      if (req.file?.path) {
        await fs.unlink(req.file.path).catch(() => {});
      }
      console.error("upload client avatar error:", error);
      return res.status(500).json({ message: "Erro ao enviar avatar do cliente" });
    }
  }
);

router.patch(
  "/clients/:id",
  authRequired,
  rejectTechnicianClientChange,
  requireRole("ADMIN"),
  async (req, res) => {
    const parsed = updateClientSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
        formErrors: parsed.error.flatten().formErrors,
      });
    }

    const { id } = req.params;
    const { name, email, password, role } = parsed.data;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "CLIENTE") {
        return res.status(400).json({ message: "Este endpoint edita apenas clientes" });
      }

      if (email && email !== user.email) {
        const emailTaken = await prisma.user.findUnique({ where: { email } });
        if (emailTaken) {
          return res.status(409).json({ message: "E-mail já cadastrado" });
        }
      }

      const data = {};
      if (name !== undefined) data.name = name;
      if (email !== undefined) data.email = email;
      if (role !== undefined) data.role = role;
      if (password !== undefined) {
        data.passwordHash = await bcrypt.hash(password, 10);
      }

      const updated = await prisma.user.update({
        where: { id },
        data,
        select: userPublicSelect,
      });

      return res.json({ user: updated });
    } catch (error) {
      console.error("update client error:", error);
      return res.status(500).json({ message: "Erro ao atualizar cliente" });
    }
  }
);

router.delete(
  "/clients/:id",
  authRequired,
  requireRole("ADMIN"),
  async (req, res) => {
    const { id } = req.params;

    try {
      const user = await prisma.user.findUnique({ where: { id } });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (user.role !== "CLIENTE") {
        return res.status(400).json({ message: "Este endpoint remove apenas clientes" });
      }

      const deletedTickets = await prisma.$transaction(async (tx) => {
        const { count } = await tx.ticket.deleteMany({ where: { clientId: id } });
        await tx.user.delete({ where: { id } });
        return count;
      });

      return res.status(200).json({
        message: "Cliente removido",
        deletedTickets,
      });
    } catch (error) {
      console.error("delete client error:", error);
      return res.status(500).json({ message: "Erro ao remover cliente" });
    }
  }
);

router.get("/", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: userPublicSelect,
      orderBy: { createdAt: "desc" },
    });

    return res.json({ users });
  } catch (error) {
    console.error("list users error:", error);
    return res.status(500).json({ message: "Erro ao listar usuários" });
  }
});

router.post("/", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = createUserSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { name, email, password, role } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ message: "E-mail já cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role },
    });

    return res.status(201).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    console.error("create user error:", error);
    return res.status(500).json({ message: "Erro ao criar usuário" });
  }
});

router.patch("/:id", authRequired, requireRole("ADMIN"), async (req, res) => {
  const parsed = updateUserSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
      formErrors: parsed.error.flatten().formErrors,
    });
  }

  const { id } = req.params;
  const { name, email, password, role } = parsed.data;

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ message: "Usuário não encontrado" });
    }

    if (user.role !== "ADMIN") {
      return res.status(400).json({ message: "Este endpoint edita apenas admins" });
    }

    if (email && email !== user.email) {
      const emailTaken = await prisma.user.findUnique({ where: { email } });
      if (emailTaken) {
        return res.status(409).json({ message: "E-mail já cadastrado" });
      }
    }

    // Impede rebaixar o próprio admin logado (evita se auto-bloquear)
    if (role && role !== "ADMIN" && req.user.sub === id) {
      return res.status(400).json({
        message: "Você não pode remover o próprio perfil ADMIN",
      });
    }

    const data = {};
    if (name !== undefined) data.name = name;
    if (email !== undefined) data.email = email;
    if (role !== undefined) data.role = role;
    if (password !== undefined) {
      data.passwordHash = await bcrypt.hash(password, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: userPublicSelect,
    });

    return res.json({ user: updated });
  } catch (error) {
    console.error("update admin error:", error);
    return res.status(500).json({ message: "Erro ao atualizar admin" });
  }
});

router.delete("/:id", authRequired, requireRole("ADMIN"), async (req, res) => {
  const { id } = req.params;

  try {
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ message: "Usuário não encontrado" });
    }

    if (user.role !== "ADMIN") {
      return res.status(400).json({ message: "Este endpoint remove apenas admins" });
    }

    if (req.user.sub === id) {
      return res.status(400).json({ message: "Você não pode remover a própria conta" });
    }

    await prisma.user.delete({ where: { id } });

    return res.status(200).json({ message: "Admin removido" });
  } catch (error) {
    console.error("delete admin error:", error);
    return res.status(500).json({ message: "Erro ao remover admin" });
  }
});

export default router;
