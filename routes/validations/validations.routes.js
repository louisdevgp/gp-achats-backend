import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  initValidationWorkflow,
  listValidationStepsForDemande,
  validateStep,
  listMyDoneValidations,
  listMyPendingValidations
} from "../../controllers/validations/validations.controller.js";

const router = Router();

// Générer le workflow de validation pour une demande
router.post(
  "/demande/:demandeUuid/init",
  authMiddleware,
  requireRole(["ADMIN", "DAF", "DG", "DGA"]),
  initValidationWorkflow
);

// Lister les étapes
router.get(
  "/demande/:demandeUuid",
  authMiddleware,
  listValidationStepsForDemande
);

// Valider / rejeter une étape
router.patch(
  "/:uuid",
  authMiddleware,
  validateStep
);

// Lister mes validations effectuées
router.get(
  "/demande/my-done",
  authMiddleware,
  requireRole(["RESPONSABLE", "DIRECTEUR", "DAF", "DG", "DGA"]),
  listMyDoneValidations
);

// Lister mes validations en attente
router.get(
  "/demande/my-pending",
  authMiddleware,
  requireRole(["RESPONSABLE", "DIRECTEUR", "DAF", "DG", "DGA"]),
  listMyPendingValidations
);

export default router;
