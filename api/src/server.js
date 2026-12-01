import "dotenv/config";
import path from "node:path";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import availabilityRoutes from "./routes/availability.js";
import servicesRoutes from "./routes/services.js";
import ticketsRoutes from "./routes/tickets.js";
import { authRequired, requireRole } from "./middlewares/auth.js";

const app = express();
const PORT = process.env.PORT || 3333;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use("/uploads", express.static(path.resolve("uploads")));

app.get("/health", (req, res) => {
  res.json({ ok: true, message: "API do HelpDesk no ar!" });
});

app.use("/auth", authRoutes);
app.use("/users", usersRoutes);
app.use("/availability", availabilityRoutes);
app.use("/services", servicesRoutes);
app.use("/tickets", ticketsRoutes);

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

app.get(
  "/tecnico/ping",
  authRequired,
  requireRole("TECNICO", "ADMIN"),
  (req, res) => {
    res.json({
      ok: true,
      message: "Acesso técnico liberado",
      user: {
        id: req.user.sub,
        email: req.user.email,
        role: req.user.role,
      },
    });
  },
);

app.get(
  "/cliente/ping",
  authRequired,
  requireRole("CLIENTE"),
  (req, res) => {
    res.json({
      ok: true,
      message: "Acesso cliente liberado",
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
