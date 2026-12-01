import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import { createUserSchema } from "../validations/auth.js";

const router = Router();

const userPublicSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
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
      },
    });
  } catch (error) {
    console.error("create user error:", error);
    return res.status(500).json({ message: "Erro ao criar usuário" });
  }
});

export default router;
