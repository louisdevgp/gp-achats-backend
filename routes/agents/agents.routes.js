// src/routes/agents.routes.js
import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createAgent,
  getAgents,
  getAgentByUuid,
  updateAgent,
  softDeleteAgent,
} from "../../controllers/agents/agents.controller.js";

const router = Router();

// 🔒 Toutes les routes agents sont protégées
// Tu peux ajuster les rôles selon ton besoin (ADMIN seulement, ou aussi DAF, etc.)

// Créer un agent
router.post("/", authMiddleware, requireRole(["ADMIN"]), createAgent);

// Lister les agents
router.get("/", authMiddleware, requireRole(["ADMIN"]), getAgents);

// Détail d'un agent par uuid
router.get("/:uuid", authMiddleware, requireRole(["ADMIN"]), getAgentByUuid);

// Modifier un agent
router.put("/:uuid", authMiddleware, requireRole(["ADMIN"]), updateAgent);

// Soft delete d'un agent
router.delete(
  "/:uuid",
  authMiddleware,
  requireRole(["ADMIN"]),
  softDeleteAgent
);

export default router;
