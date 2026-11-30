import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import { authRequired, requireRole } from "./middlewares/auth.js";

const app = express();
const PORT = process.env.PORT || 3333;

app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({ ok: true, message: "API do HelpDesk no ar!" });
});

app.use("/auth", authRoutes);

app.get(
  "/admin/ping",
  authRequired,
  requireRole("ADMIN"),
  (req, res) => {
    res.json({
      ok: true,
      message: "Acesso admin liberado",
      user: {
        id: req.user.sub,
        email: req.user.email,
        role: req.user.role,
      },
    });
  },
);

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
