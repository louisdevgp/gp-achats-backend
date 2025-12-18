import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createReception,
  listReceptionsByDemande,
  validerReceptionVisa,
} from "../../controllers/receptions/receptions.controller.js";

const router = Router();

// Créer une réception pour une demande
router.post(
  "/demande/:demandeUuid",
  authMiddleware,
  requireRole(["DEMANDEUR", "ADMIN"]),
  createReception
);

// Lister les réceptions d'une demande
router.get(
  "/demande/:demandeUuid",
  authMiddleware,
  listReceptionsByDemande
);

// Valider visa directeur / DAF
router.patch(
  "/:uuid/visa",
  authMiddleware,
  requireRole(["DIRECTEUR", "DAF", "ADMIN"]), 
  validerReceptionVisa
);

export default router;
