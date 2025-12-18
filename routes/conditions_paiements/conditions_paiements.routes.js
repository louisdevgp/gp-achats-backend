import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createConditionsForDemande,
  listConditionsForDemande,
  updateCondition,
  deleteCondition,
} from "../../controllers/conditions_paiement/conditions_paiement.controller.js";

const router = Router();

// Créer plusieurs conditions pour une demande
router.post(
  "/demande/:demandeUuid",
  authMiddleware,
  requireRole(["DEMANDEUR", "ADMIN", "DAF"]),
  createConditionsForDemande
);

// Lister les conditions d'une demande
router.get(
  "/demande/:demandeUuid",
  authMiddleware,
  listConditionsForDemande
);

// Modifier une condition
router.put(
  "/:uuid",
  authMiddleware,
  requireRole(["DEMANDEUR", "ADMIN", "DAF"]),
  updateCondition
);

// Supprimer une condition
router.delete(
  "/:uuid",
  authMiddleware,
  requireRole(["DEMANDEUR", "ADMIN", "DAF"]),
  deleteCondition
);

export default router;
