import { Router } from "express";
import { authMiddleware, requireRole } from "../../middlwares/auth/auth.js";
import {
  createDemandePaiement,
  listDemandesPaiement,
  getDemandePaiementByUuid,
  updateDemandePaiement,
  softDeleteDemandePaiement,
  ajournerDemandePaiement,
  updateDemandeStatut,
} from "../../controllers/demandes_paiement/demandes_paiement.controller.js";

const router = Router();

// 👉 Création d'une demande (tout agent avec rôle DEMANDEUR ou équivalent)
router.post(
  "/",
  authMiddleware,
  requireRole(["DEMANDEUR", "ADMIN", "DAF", "DG", "DGA", "DIRECTEUR"]),
  createDemandePaiement
);

// 👉 Liste (filtrable) des demandes
router.get(
  "/",
  authMiddleware,
  listDemandesPaiement
);

// 👉 Détail par uuid
router.get(
  "/:uuid",
  authMiddleware,
  getDemandePaiementByUuid
);

// 👉 Modification d'une demande
router.put(
  "/:uuid",
  authMiddleware,
  updateDemandePaiement
);

// 👉 Soft delete
router.delete(
  "/:uuid",
  authMiddleware,
  softDeleteDemandePaiement
);

// 👉 Ajourner une demande (pas de budget mais nécessaire)
router.patch(
  "/:uuid/ajourner",
  authMiddleware,
  ajournerDemandePaiement
);

// 👉 Changer le statut (simple pour l’instant)
router.patch(
  "/:uuid/statut",
  authMiddleware,
  updateDemandeStatut
);

export default router;
