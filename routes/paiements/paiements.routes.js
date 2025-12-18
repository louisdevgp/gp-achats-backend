import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createPaiement,
  listPaiementsByDemande,
  getPaiementByUuid,
} from "../../controllers/paiements/paiements.controller.js";

const router = Router();

// Créer un paiement pour une demande (rôle COMPTABLE ou DAF par ex.)
router.post(
  "/demande/:demandeUuid",
  authMiddleware,
  requireRole(["COMPTABLE", "DAF", "ADMIN"]),
  createPaiement
);

// Lister paiements d'une demande
router.get(
  "/demande/:demandeUuid",
  authMiddleware,
  listPaiementsByDemande
);

// Détail d'un paiement
router.get(
  "/:uuid",
  authMiddleware,
  getPaiementByUuid
);

export default router;
