import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import prisma from "../lib/prisma.js";
import { signToken } from "../lib/jwt.js";
import { authRequired, requireRole } from "../middlewares/auth.js";
import { validateBody } from "../middlewares/validate.js";
import {
  uploadTechnicianAvatar,
  uploadClientAvatar,
  handleUploadError,
} from "../middlewares/upload.js";
import {
  loginSchema,
  registerSchema,
  changeOwnPasswordSchema,
  updateOwnProfileSchema,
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

router.post(
  "/register",
  validateBody(registerSchema),
  async (req, res) => {
    const { name, email, password } = req.body;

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
  }
);

router.post("/login", validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body;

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
  "/profile",
  authRequired,
  requireRole("TECNICO", "CLIENTE"),
  validateBody(updateOwnProfileSchema),
  async (req, res) => {
    const { name, email } = req.body;

    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
      });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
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

      const updated = await prisma.user.update({
        where: { id: user.id },
        data,
      });

      return res.json({ user: publicUser(updated) });
    } catch (error) {
      console.error("update own profile error:", error);
      return res.status(500).json({ message: "Erro ao atualizar perfil" });
    }
  }
);

router.patch(
  "/avatar",
  authRequired,
  requireRole("TECNICO", "CLIENTE"),
  (req, res, next) => {
    req.params.id = req.user.sub;
    const uploader =
      req.user.role === "TECNICO" ? uploadTechnicianAvatar : uploadClientAvatar;

    uploader(req, res, (error) => {
      if (error) return handleUploadError(error, req, res, next);
      return next();
    });
  },
  async (req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
      });
      if (!user) {
        if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "Envie o arquivo no campo avatar" });
      }

      const folder = user.role === "TECNICO" ? "technicians" : "clients";
      const avatarUrl = `/uploads/${folder}/${req.file.filename}`;
      const previousAvatarUrl = user.avatarUrl;

      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { avatarUrl },
      });

      if (previousAvatarUrl && previousAvatarUrl !== avatarUrl) {
        await removeLocalAvatar(previousAvatarUrl);
      }

      return res.json({ user: publicUser(updated) });
    } catch (error) {
      if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
      console.error("upload own avatar error:", error);
      return res.status(500).json({ message: "Erro ao enviar avatar" });
    }
  }
);

router.delete(
  "/account",
  authRequired,
  requireRole("CLIENTE"),
  async (req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.sub },
      });
      if (!user) {
        return res.status(404).json({ message: "Usuário não encontrado" });
      }

      const deletedTickets = await prisma.$transaction(async (tx) => {
        const { count } = await tx.ticket.deleteMany({
          where: { clientId: user.id },
        });
        await tx.user.delete({ where: { id: user.id } });
        return count;
      });

      if (user.avatarUrl) {
        await removeLocalAvatar(user.avatarUrl);
      }

      return res.json({
        message: "Conta excluída",
        deletedTickets,
      });
    } catch (error) {
      console.error("delete own account error:", error);
      return res.status(500).json({ message: "Erro ao excluir conta" });
    }
  }
);

router.patch(
  "/password",
  authRequired,
  requireRole("TECNICO", "CLIENTE"),
  validateBody(changeOwnPasswordSchema),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body;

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
  }
);

export default router;
