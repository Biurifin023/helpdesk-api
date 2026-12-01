import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { signToken } from "../lib/jwt.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import {
  loginSchema,
  registerSchema,
  changeOwnPasswordSchema,
} from "../validations/auth.js";

const router = Router();

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    avatarUrl: user.avatarUrl ?? null,
  };
}

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);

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
    });


    const token = signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return res.status(201).json({
      token,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("register error:", error);
    return res.status(500).json({ message: "Erro ao cadastrar usuário" });
  }
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Dados inválidos",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ message: "Credenciais inválidas" });
    }

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) {
      return res.status(401).json({ message: "Credenciais inválidas" });
    }

    const token = signToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return res.json({
      token,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("login error:", error);
    return res.status(500).json({ message: "Erro ao autenticar" });
  }
});

router.get("/me", authRequired, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.sub },
    });

    if (!user) {
      return res.status(404).json({ message: "Usuário não encontrado" });
    }

    return res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("me error:", error);
    return res.status(500).json({ message: "Erro ao buscar usuário" });
  }
});

router.patch(
  "/password",
  authRequired,
  requireRole("TECNICO"),
  async (req, res) => {
    const parsed = changeOwnPasswordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Dados inválidos",
        errors: parsed.error.flatten().fieldErrors,
        formErrors: parsed.error.flatten().formErrors,
      });
    }

    const { currentPassword, newPassword } = parsed.data;

    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
      });

      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      const currentOk = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!currentOk) {
        return res.status(401).json({ message: "Senha atual incorreta" });
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      return res.json({ message: "Senha alterada com sucesso" });
    } catch (error) {
      console.error("change own password error:", error);
      return res.status(500).json({ message: "Erro ao alterar senha" });
    }
  },
);

export default router;
