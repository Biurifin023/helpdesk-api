import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import {
  createUserSchema,
  updateUserSchema,
  createTechnicianSchema,
  updateTechnicianSchema,
  changePasswordSchema,
} from "../validations/auth.js";

const router = Router();

const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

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
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: "TECNICO" },
      select: userPublicSelect,
    });

    return res.status(201).json({ user });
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
