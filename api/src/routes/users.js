import { Router } from "express";
import prisma from "../lib/prisma.js";
import { authRequired, requireRole } from "../middlewares/auth.js";

const router = Router();

router.get("/", authRequired, requireRole("ADMIN"), async (_req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ users });
  } catch (error) {
    console.error("list users error:", error);
    return res.status(500).json({ message: "Erro ao listar usuários" });
  }
});

export default router;
